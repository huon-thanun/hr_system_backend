<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\LeaveBalance;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\User;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class LeaveController extends Controller
{
    private const TZ = 'Asia/Phnom_Penh';
    private const OPEN = ['pending', 'manager_approved', 'approved'];
    private const WITH = ['employee:id,code,name_km,name_en,manager_id', 'type:id,name,is_paid'];

    public function balance(Request $request)
    {
        $employeeId = $request->user()->employee_id;
        if (! $employeeId) {
            return $this->error(403, 'Your account is not linked to an employee.');
        }

        $year = $request->integer('year', now(self::TZ)->year);
        $rows = LeaveBalance::where('employee_id', $employeeId)->where('year', $year)
            ->get()->keyBy('leave_type_id');

        $data = LeaveType::orderBy('name')->get()->map(function ($t) use ($rows, $year) {
            $b = $rows->get($t->id);
            $entitled = (float) ($b->entitled ?? $t->days_per_year);
            $used = (float) ($b->used ?? 0);
            $pending = (float) ($b->pending ?? 0);

            return [
                'leave_type_id' => $t->id,
                'name' => $t->name,
                'is_paid' => $t->is_paid,
                'year' => $year,
                'entitled' => $entitled,
                'used' => $used,
                'pending' => $pending,
                'remaining' => $t->is_paid ? $entitled - $used - $pending : null,
            ];
        });

        return $this->success('Leave balance retrieved.', $data);
    }

    public function index(Request $request)
    {
        $user = $request->user();
        $limit = max(1, min($request->integer('limit', 10), 100));

        $request->validate([
            'status' => ['nullable', Rule::in(['pending', 'manager_approved', 'approved', 'rejected', 'cancelled'])],
            'date_from' => 'nullable|date',
            'date_to' => 'nullable|date|after_or_equal:date_from',
            'employee_id' => 'nullable|integer',
        ]);

        $query = LeaveRequest::query();

        if (! $user->hasPermission('leave.view_all')) {
            if (! $user->employee_id) {
                $query->whereRaw('0 = 1');
            } elseif ($user->hasPermission('leave.approve_team')) {
                $ids = Employee::where('manager_id', $user->employee_id)->pluck('id')->push($user->employee_id);
                $query->whereIn('employee_id', $ids);
            } else {
                $query->where('employee_id', $user->employee_id);
            }
        }

        $page = $query->with(self::WITH)
            ->when($request->filled('search'), function ($q) use ($request) {
                $s = addcslashes($request->string('search')->toString(), '%_\\');
                $q->whereIn('employee_id', \App\Models\Employee::withTrashed()
                    ->where(fn ($w) => $w->where('code', 'like', "%{$s}%")
                        ->orWhere('name_km', 'like', "%{$s}%")->orWhere('name_en', 'like', "%{$s}%"))
                    ->select('id'));
            })
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->status))
            ->when($request->filled('employee_id'), fn ($q) => $q->where('employee_id', $request->integer('employee_id')))
            ->when($request->filled('date_from'), fn ($q) => $q->where('end_date', '>=', $request->date_from))
            ->when($request->filled('date_to'), fn ($q) => $q->where('start_date', '<=', $request->date_to))
            ->orderByDesc('id')
            ->paginate($limit);

        $roles = DB::table('users')->join('roles', 'roles.id', '=', 'users.role_id')
            ->whereIn('users.employee_id', collect($page->items())->pluck('employee_id'))
            ->pluck('roles.name', 'users.employee_id')->all();

        $page->getCollection()->each(fn ($r) => $r->setAttribute('pending_with', $this->pendingWith($r, $roles)));

        return response()->json([
            'status' => 200,
            'message' => 'Leave requests retrieved.',
            'data' => $page->items(),
            'meta' => ['page' => $page->currentPage(), 'limit' => $limit, 'total' => $page->total()],
        ]);
    }

    public function store(Request $request)
    {
        $user = $request->user();
        $employee = $user->employee_id ? Employee::with('shift')->find($user->employee_id) : null;

        if (! $employee || ! in_array($employee->status, ['active', 'probation'])) {
            return $this->error(403, 'Your account cannot submit leave requests.');
        }

        $data = $request->validate([
            'leave_type_id' => 'required|integer|exists:leave_types,id',
            'start_date' => 'required|date_format:Y-m-d',
            'end_date' => 'required|date_format:Y-m-d|after_or_equal:start_date',
            'day_part' => ['sometimes', Rule::in(['full', 'am', 'pm'])],
            'reason' => 'nullable|string|max:1000',
            'file_id' => 'nullable|integer|exists:files,id',
        ]);

        $part = $data['day_part'] ?? 'full';
        $start = Carbon::createFromFormat('Y-m-d', $data['start_date'], self::TZ)->startOfDay();
        $end = Carbon::createFromFormat('Y-m-d', $data['end_date'], self::TZ)->startOfDay();

        if ($start->year !== $end->year) {
            return $this->error(422, 'A request cannot span two calendar years. Please split it.');
        }
        if ($part !== 'full' && ! $start->isSameDay($end)) {
            return $this->error(422, 'Half-day leave must be a single day.');
        }
        if ($data['start_date'] < $employee->join_date->toDateString()) {
            return $this->error(422, 'Leave cannot start before your join date.');
        }

        $type = LeaveType::findOrFail($data['leave_type_id']);

        $holidays = DB::table('holidays')
            ->whereBetween('holiday_date', [$data['start_date'], $data['end_date']])
            ->pluck('holiday_date')
            ->map(fn ($d) => substr((string) $d, 0, 10))
            ->all();

        $days = $this->countDays($employee, $start, $end, $part, $holidays);

        if ($days <= 0) {
            return $this->error(422, 'The selected dates contain no working days.');
        }

        if ($type->attachment_after_days !== null
            && $days > (float) $type->attachment_after_days
            && empty($data['file_id'])) {
            return $this->error(422, "An attachment is required for more than {$type->attachment_after_days} day(s) of this leave type.");
        }

        if (! empty($data['file_id'])) {
            $owned = DB::table('files')->where('id', $data['file_id'])
                ->where(fn ($q) => $q->where('uploaded_by', $user->id)->orWhere('employee_id', $employee->id))
                ->exists();
            if (! $owned) {
                return $this->error(422, 'The attachment is not yours.');
            }
        }

        $result = DB::transaction(function () use ($employee, $type, $data, $part, $days, $start) {
            $balance = LeaveBalance::firstOrCreate(
                ['employee_id' => $employee->id, 'leave_type_id' => $type->id, 'year' => $start->year],
                ['entitled' => $type->days_per_year]
            );
            $balance = LeaveBalance::lockForUpdate()->find($balance->id);

            $overlap = LeaveRequest::where('employee_id', $employee->id)
                ->whereIn('status', ['pending', 'manager_approved', 'approved'])
                ->where('start_date', '<=', $data['end_date'])
                ->where('end_date', '>=', $data['start_date'])
                ->exists();

            if ($overlap) {
                return $this->error(422, 'These dates overlap with another leave request.');
            }

            $remaining = (float) $balance->entitled - (float) $balance->used - (float) $balance->pending;

            if ($type->is_paid && $days > $remaining) {
                return $this->error(422, "Insufficient leave balance. Remaining: {$remaining} day(s), requested: {$days}.");
            }

            $leave = LeaveRequest::create([
                'employee_id' => $employee->id,
                'leave_type_id' => $type->id,
                'start_date' => $data['start_date'],
                'end_date' => $data['end_date'],
                'day_part' => $part,
                'days' => $days,
                'reason' => $data['reason'] ?? null,
                'file_id' => $data['file_id'] ?? null,
                'status' => 'pending',
            ]);

            $balance->increment('pending', $days);

            return $leave;
        });

        if ($result instanceof JsonResponse) {
            return $result;
        }

        $result->load(self::WITH);
        $result->setAttribute('pending_with', $this->pendingWith($result));

        return $this->success('Leave request submitted.', $result, 201);
    }

    public function act(Request $request, int $id)
    {
        $user = $request->user();

        $data = $request->validate([
            'action' => ['required', Rule::in(['approve', 'reject', 'cancel'])],
            'comment' => ['nullable', 'string', 'max:255'],
        ]);

        if ($data['action'] === 'reject' && blank($data['comment'] ?? null)) {
            return $this->error(422, 'A comment is required when rejecting.');
        }

        $result = DB::transaction(function () use ($user, $data, $id) {
            $req = LeaveRequest::with('employee')->lockForUpdate()->findOrFail($id);

            if ($data['action'] === 'cancel') {
                if ($req->employee_id !== $user->employee_id) {
                    return $this->error(403, 'Only the requester can cancel this request.');
                }
                if ($req->status !== 'pending') {
                    return $this->error(409, 'Only pending requests can be cancelled.');
                }
                $this->releasePending($req);
                $req->update(['status' => 'cancelled']);

                return [$req, 'Leave request cancelled.'];
            }

            $step = $this->pendingWith($req);

            if (! $step) {
                return $this->error(409, 'This request is already finalized.');
            }
            if ($req->employee_id === $user->employee_id) {
                return $this->error(403, 'You cannot approve or reject your own request.');
            }
            if (! $this->canAct($user, $req, $step)) {
                return $this->error(403, 'You are not allowed to act on this request at its current step.');
            }

            $prefix = $step === 'manager' ? 'manager' : 'hr';
            $audit = [
                "{$prefix}_by" => $user->id,
                "{$prefix}_at" => now(),
                "{$prefix}_comment" => $data['comment'] ?? null,
            ];

            if ($data['action'] === 'reject') {
                $this->releasePending($req);
                $req->update($audit + ['status' => 'rejected']);

                return [$req, 'Leave request rejected.'];
            }

            if ($step === 'manager') {
                $req->update($audit + ['status' => 'manager_approved']);

                return [$req, 'Approved by manager. Waiting for HR.'];
            }

            // អនុម័តចុងក្រោយ
            $balance = LeaveBalance::where('employee_id', $req->employee_id)
                ->where('leave_type_id', $req->leave_type_id)
                ->where('year', $req->start_date->year)
                ->lockForUpdate()->first();

            if ($balance) {
                $balance->decrement('pending', $req->days);
                $balance->increment('used', $req->days);
            }

            $req->update($audit + ['status' => 'approved']);

            // ថ្ងៃដែលបានកត់ absent រួច ប្តូរទៅ on_leave
            DB::table('attendances')
                ->where('employee_id', $req->employee_id)
                ->whereBetween('work_date', [$req->start_date->toDateString(), $req->end_date->toDateString()])
                ->where('status', 'absent')
                ->update(['status' => 'on_leave', 'updated_at' => now()]);

            return [$req, 'Leave request approved.'];
        });

        if ($result instanceof JsonResponse) {
            return $result;
        }

        [$req, $message] = $result;
        $req->setAttribute('pending_with', $this->pendingWith($req));

        return $this->success($message, $req->load(self::WITH));
    }

    // ---------- helpers ----------

    /** តើសំណើនេះកំពុងរង់ចាំនរណា: manager | hr | super_admin | null (បានបញ្ចប់) */
    private function pendingWith(LeaveRequest $r, ?array $roles = null): ?string
    {
        if (! in_array($r->status, ['pending', 'manager_approved'])) {
            return null;
        }

        $role = $roles !== null
            ? ($roles[$r->employee_id] ?? null)
            : DB::table('users')
                ->join('roles', 'roles.id', '=', 'users.role_id')
                ->where('users.employee_id', $r->employee_id)
                ->value('roles.name');

        if (in_array($role, ['hr', 'super_admin'])) {
            return 'super_admin';
        }
        if ($role === 'manager') {
            return 'hr';
        }
        if ($r->status === 'pending' && $r->employee?->manager_id) {
            return 'manager';
        }

        return 'hr';
    }

    private function canAct(User $user, LeaveRequest $r, string $step): bool
    {
        if ($user->hasPermission('leave.approve_hr')) {
            return true; // Super Admin អាចជំនួសជំហានណាក៏បាន
        }

        return match ($step) {
            'manager' => $user->hasPermission('leave.approve_team')
                && $user->employee_id !== null
                && $user->employee_id === $r->employee?->manager_id,
            'hr' => $user->hasPermission('leave.approve_all'),
            default => false,
        };
    }

    private function releasePending(LeaveRequest $r): void
    {
        LeaveBalance::where('employee_id', $r->employee_id)
            ->where('leave_type_id', $r->leave_type_id)
            ->where('year', $r->start_date->year)
            ->lockForUpdate()->first()?->decrement('pending', $r->days);
    }

    /** ថ្ងៃធ្វើការតាម shift: ថ្ងៃដែលមាន day_overrides (ឧ. សៅរ៍) គិត ០.៥ */
    private function countDays(Employee $e, Carbon $start, Carbon $end, string $part, array $holidays): float
    {
        $total = 0.0;

        foreach (CarbonPeriod::create($start, $end) as $d) {
            if (in_array($d->toDateString(), $holidays)) {
                continue;
            }
            $day = $d->dayOfWeekIso;
            if (! in_array($day, $e->shift->work_days ?? [])) {
                continue;
            }
            $total += isset($e->shift->day_overrides[$day]) ? 0.5 : 1.0;
        }

        if ($part === 'full') {
            return $total;
        }

        return $total > 0 ? 0.5 : 0.0;
    }
}