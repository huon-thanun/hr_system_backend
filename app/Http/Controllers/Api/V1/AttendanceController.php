<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Employee;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AttendanceController extends Controller
{
    private const TZ = 'Asia/Phnom_Penh';
    private const WORKING = ['active', 'probation'];

    public function checkIn(Request $request)
    {
        $employee = $this->employeeFor($request);
        if ($employee instanceof JsonResponse) {
            return $employee;
        }

        $data = $this->validateLocation($request);
        $now = now();
        $local = $now->copy()->setTimezone(self::TZ);
        $date = $local->toDateString();

        if (DB::table('holidays')->where('holiday_date', $date)->exists()) {
            return $this->error(422, 'Today is a public holiday.');
        }

        $hours = $employee->shift->hoursFor($local);
        if (! $hours) {
            return $this->error(422, 'Today is not a working day.');
        }

        if ($err = $this->checkLocation($employee, $data)) {
            return $err;
        }

        $status = $local->format('H:i') > $hours['late_after'] ? 'late' : 'normal';

        try {
            $row = Attendance::create([
                'employee_id' => $employee->id,
                'shift_id' => $employee->shift_id,
                'work_date' => $date,
                'check_in_at' => $now,
                'in_lat' => $data['latitude'],
                'in_lng' => $data['longitude'],
                'status' => $status,
            ]);
        } catch (UniqueConstraintViolationException) {
            return $this->error(409, 'Attendance is already recorded for today.');
        }

        return $this->success('Check-in successful.', $row->refresh(), 201);
    }

    public function checkOut(Request $request)
    {
        $employee = $this->employeeFor($request);
        if ($employee instanceof JsonResponse) {
            return $employee;
        }

        $data = $this->validateLocation($request);
        $now = now();
        $date = $now->copy()->setTimezone(self::TZ)->toDateString();

        $row = Attendance::where('employee_id', $employee->id)->where('work_date', $date)->first();

        if (! $row || ! $row->check_in_at) {
            return $this->error(422, 'No check-in found for today.');
        }
        if ($row->check_out_at) {
            return $this->error(409, 'You have already checked out today.');
        }
        if ($err = $this->checkLocation($employee, $data)) {
            return $err;
        }

        $row->update([
            'check_out_at' => $now,
            'out_lat' => $data['latitude'],
            'out_lng' => $data['longitude'],
        ]);

        return $this->success('Check-out successful.', $row);
    }

    public function today(Request $request)
    {
        $employee = $this->employeeFor($request);
        if ($employee instanceof JsonResponse) {
            return $employee;
        }

        $date = now()->setTimezone(self::TZ)->toDateString();
        $row = Attendance::where('employee_id', $employee->id)->where('work_date', $date)->first();

        return $this->success('Today attendance retrieved.', $row);
    }

    public function index(Request $request)
    {
        $user = $request->user();
        $limit = max(1, min($request->integer('limit', 10), 100));

        $request->validate([
            'date_from' => 'nullable|date',
            'date_to' => 'nullable|date|after_or_equal:date_from',
            'status' => ['nullable', Rule::in(['normal', 'late', 'absent', 'on_leave'])],
            'employee_id' => 'nullable|integer',
        ]);

        $page = $this->visible(Attendance::query(), $user)
            ->with('employee:id,code,name_km,name_en')
            ->when($request->filled('date_from'), fn ($q) => $q->where('work_date', '>=', $request->date_from))
            ->when($request->filled('date_to'), fn ($q) => $q->where('work_date', '<=', $request->date_to))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->status))
            ->when($request->filled('employee_id'), fn ($q) => $q->where('employee_id', $request->integer('employee_id')))
            ->orderByDesc('work_date')
            ->orderByDesc('id')
            ->paginate($limit);

        return response()->json([
            'status' => 200,
            'message' => 'Attendance retrieved.',
            'data' => $page->items(),
            'meta' => ['page' => $page->currentPage(), 'limit' => $limit, 'total' => $page->total()],
        ]);
    }

    public function adjust(Request $request, int $id)
    {
        $row = Attendance::findOrFail($id);

        $data = $request->validate([
            'check_in_at' => 'sometimes|nullable|date',
            'check_out_at' => 'sometimes|nullable|date',
            'status' => ['sometimes', Rule::in(['normal', 'late', 'absent', 'on_leave'])],
            'reason' => 'required|string|max:255',
        ]);

        if (! $request->hasAny(['check_in_at', 'check_out_at', 'status'])) {
            return $this->error(422, 'Nothing to adjust.');
        }

        $in = $request->has('check_in_at')
            ? ($data['check_in_at'] ? Carbon::parse($data['check_in_at'])->utc() : null)
            : $row->check_in_at;
        $out = $request->has('check_out_at')
            ? ($data['check_out_at'] ? Carbon::parse($data['check_out_at'])->utc() : null)
            : $row->check_out_at;

        if ($out && ! $in) {
            return $this->error(422, 'Cannot set check_out_at without check_in_at.');
        }
        if ($in && $out && $out->lessThanOrEqualTo($in)) {
            return $this->error(422, 'check_out_at must be after check_in_at.');
        }

        $row->update([
            'check_in_at' => $in,
            'check_out_at' => $out,
            'status' => $data['status'] ?? $row->status,
            'adjusted_by' => $request->user()->id,
            'adjust_reason' => $data['reason'],
        ]);

        return $this->success('Attendance adjusted.', $row->load('employee:id,code,name_km,name_en'));
    }

    // ---------- helpers ----------

    private function employeeFor(Request $request): Employee|JsonResponse
    {
        $id = $request->user()->employee_id;
        $employee = $id ? Employee::with(['branch', 'shift'])->find($id) : null;

        if (! $employee) {
            return $this->error(403, 'Your account is not linked to an employee.');
        }
        if (! in_array($employee->status, self::WORKING)) {
            return $this->error(403, 'Your employee status does not allow attendance.');
        }

        return $employee;
    }

    private function validateLocation(Request $request): array
    {
        return $request->validate([
            'latitude' => 'required|numeric|between:-90,90',
            'longitude' => 'required|numeric|between:-180,180',
        ]);
    }

    private function checkLocation(Employee $employee, array $data): ?JsonResponse
    {
        $b = $employee->branch;

        if ($b->latitude === null || $b->longitude === null) {
            return $this->error(422, 'Branch location is not configured.');
        }

        $d = $this->distance((float) $data['latitude'], (float) $data['longitude'],
            (float) $b->latitude, (float) $b->longitude);

        if ($d > $b->radius_m) {
            return $this->error(422, 'You are '.round($d).' m from the branch. The maximum allowed is '.$b->radius_m.' m.');
        }

        return null;
    }

    private function distance(float $lat1, float $lon1, float $lat2, float $lon2): float
    {
        $p1 = deg2rad($lat1);
        $p2 = deg2rad($lat2);
        $a = sin(deg2rad($lat2 - $lat1) / 2) ** 2
            + cos($p1) * cos($p2) * sin(deg2rad($lon2 - $lon1) / 2) ** 2;

        return 2 * 6371000 * asin(min(1, sqrt($a)));
    }

    private function visible($query, User $user)
    {
        if ($user->hasPermission('attendance.view_all')) {
            return $query;
        }
        if (! $user->employee_id) {
            return $query->whereRaw('0 = 1');
        }
        if ($user->hasPermission('attendance.view_team')) {
            $ids = Employee::where('manager_id', $user->employee_id)->pluck('id')->push($user->employee_id);
            return $query->whereIn('employee_id', $ids);
        }

        return $query->where('employee_id', $user->employee_id);
    }
}