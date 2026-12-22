<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Concerns\ScopesEmployees;
use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Department;
use App\Models\Employee;
use App\Models\LeaveRequest;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    use ScopesEmployees;

    private const TZ = 'Asia/Phnom_Penh';

    public function summary(Request $request)
    {
        $user = $request->user();
        $today = now(self::TZ)->startOfDay();

        if ($user->hasPermission('dashboard.view_all')) {
            return $this->team('all', null, $today);
        }
        if ($user->hasPermission('dashboard.view_team')) {
            return $this->team('team', $this->scopeIds($user, 'dashboard.view_all', 'dashboard.view_team'), $today);
        }

        return $this->self($user, $today);
    }

    private function team(string $scope, ?array $ids, Carbon $today)
    {
        $day = $today->toDateString();
        $iso = $today->dayOfWeekIso;

        $employees = Employee::with('shift:id,work_days')
            ->whereIn('status', ['active', 'probation'])
            ->when($ids !== null, fn ($q) => $q->whereIn('id', $ids))
            ->get(['id', 'department_id', 'shift_id', 'join_date']);

        $holiday = DB::table('holidays')->where('holiday_date', $day)->exists();

        $expected = $employees->filter(fn ($e) => ! $holiday
            && $e->join_date->toDateString() <= $day
            && in_array($iso, $e->shift->work_days ?? []))->pluck('id');

        $rows = Attendance::where('work_date', $day)->whereIn('employee_id', $expected)
            ->get(['employee_id', 'status', 'check_in_at']);

        $onLeaveIds = DB::table('leave_requests')
            ->where('status', 'approved')->where('start_date', '<=', $day)->where('end_date', '>=', $day)
            ->whereIn('employee_id', $expected)->pluck('employee_id')
            ->merge($rows->where('status', 'on_leave')->pluck('employee_id'))->unique();

        $present = $rows->whereNotNull('check_in_at');
        $absent = $rows->where('status', 'absent');
        $handled = $present->pluck('employee_id')->merge($absent->pluck('employee_id'))->merge($onLeaveIds)->unique();

        $deptNames = Department::pluck('name', 'id');
        $start = $today->copy()->subMonths(5)->startOfMonth();
        $scopeIds = $ids;

        $att = Attendance::selectRaw("DATE_FORMAT(work_date, '%Y-%m') as month, status, COUNT(*) as total")
            ->where('work_date', '>=', $start->toDateString())
            ->when($scopeIds !== null, fn ($q) => $q->whereIn('employee_id', $scopeIds))
            ->groupBy('month', 'status')->get();

        $leave = LeaveRequest::selectRaw("DATE_FORMAT(start_date, '%Y-%m') as month, SUM(days) as days")
            ->where('status', 'approved')->where('start_date', '>=', $start->toDateString())
            ->when($scopeIds !== null, fn ($q) => $q->whereIn('employee_id', $scopeIds))
            ->groupBy('month')->pluck('days', 'month');

        $months = collect(range(0, 5))->map(fn ($i) => $start->copy()->addMonths($i)->format('Y-m'));

        return $this->success('Dashboard retrieved.', [
            'scope' => $scope,
            'date' => $day,
            'is_holiday' => $holiday,
            'employees' => ['total' => $employees->count()],
            'today' => [
                'expected' => $expected->count(),
                'present' => $present->count(),
                'late' => $rows->where('status', 'late')->count(),
                'absent' => $absent->count(),
                'on_leave' => $onLeaveIds->count(),
                'not_checked_in' => $expected->diff($handled)->count(),
            ],
            'pending_leave_requests' => LeaveRequest::whereIn('status', ['pending', 'manager_approved'])
                ->when($scopeIds !== null, fn ($q) => $q->whereIn('employee_id', $scopeIds))->count(),
            'by_department' => $employees->groupBy('department_id')->map(fn ($g, $id) => [
                'department_id' => $id,
                'department' => $deptNames[$id] ?? '-',
                'employees' => $g->count(),
            ])->values(),
            'monthly_attendance' => $months->map(fn ($m) => [
                'month' => $m,
                'normal' => (int) $att->where('month', $m)->where('status', 'normal')->sum('total'),
                'late' => (int) $att->where('month', $m)->where('status', 'late')->sum('total'),
                'absent' => (int) $att->where('month', $m)->where('status', 'absent')->sum('total'),
                'on_leave' => (int) $att->where('month', $m)->where('status', 'on_leave')->sum('total'),
            ])->values(),
            'monthly_leave' => $months->map(fn ($m) => [
                'month' => $m,
                'days' => (float) ($leave[$m] ?? 0),
            ])->values(),
        ]);
    }

    private function self($user, Carbon $today)
    {
        $id = $user->employee_id;
        $day = $today->toDateString();

        if (! $id) {
            return $this->success('Dashboard retrieved.', ['scope' => 'self', 'date' => $day, 'employee_id' => null]);
        }

        $counts = Attendance::where('employee_id', $id)
            ->whereBetween('work_date', [$today->copy()->startOfMonth()->toDateString(), $day])
            ->selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status');

        $balances = DB::table('leave_balances')
            ->join('leave_types', 'leave_types.id', '=', 'leave_balances.leave_type_id')
            ->where('leave_balances.employee_id', $id)->where('leave_balances.year', $today->year)
            ->get(['leave_types.id as leave_type_id', 'leave_types.name',
                'leave_balances.entitled', 'leave_balances.used', 'leave_balances.pending']);

        return $this->success('Dashboard retrieved.', [
            'scope' => 'self',
            'date' => $day,
            'today' => Attendance::where('employee_id', $id)->where('work_date', $day)
                ->first(['id', 'status', 'check_in_at', 'check_out_at']),
            'month_attendance' => [
                'normal' => (int) ($counts['normal'] ?? 0),
                'late' => (int) ($counts['late'] ?? 0),
                'absent' => (int) ($counts['absent'] ?? 0),
                'on_leave' => (int) ($counts['on_leave'] ?? 0),
            ],
            'pending_leave_requests' => LeaveRequest::where('employee_id', $id)
                ->whereIn('status', ['pending', 'manager_approved'])->count(),
            'leave_balances' => $balances,
        ]);
    }
}