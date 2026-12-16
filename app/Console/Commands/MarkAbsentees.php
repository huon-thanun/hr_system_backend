<?php

namespace App\Console\Commands;

use App\Models\Employee;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class MarkAbsentees extends Command
{
    protected $signature = 'attendance:mark-absent {date? : YYYY-MM-DD (ម៉ោងភ្នំពេញ), លំនាំដើមគឺថ្ងៃនេះ}';

    protected $description = 'Mark employees without attendance or approved leave as absent';

    public function handle(): int
    {
        $tz = 'Asia/Phnom_Penh';
        $today = now($tz)->startOfDay();

        try {
            $date = $this->argument('date')
                ? Carbon::createFromFormat('Y-m-d', $this->argument('date'), $tz)->startOfDay()
                : $today->copy();
        } catch (\Throwable) {
            $this->error('Invalid date. Use YYYY-MM-DD.');
            return self::FAILURE;
        }

        if ($date->gt($today)) {
            $this->error('Cannot mark absences for a future date.');
            return self::FAILURE;
        }

        $day = $date->toDateString();

        if (DB::table('holidays')->where('holiday_date', $day)->exists()) {
            $this->info("{$day} is a public holiday. Nothing to do.");
            return self::SUCCESS;
        }

        $setting = DB::table('settings')->where('key', 'attendance.absence_exempt_roles')->value('value');
        $exemptRoles = json_decode($setting ?? '["manager","hr"]', true) ?: [];

        $exemptIds = DB::table('users')
            ->join('roles', 'roles.id', '=', 'users.role_id')
            ->whereIn('roles.name', $exemptRoles)
            ->whereNotNull('users.employee_id')
            ->pluck('users.employee_id')
            ->all();

        $leaveIds = DB::table('leave_requests')
            ->where('status', 'approved')
            ->where('start_date', '<=', $day)
            ->where('end_date', '>=', $day)
            ->pluck('employee_id')
            ->all();

        $marked = 0;

        Employee::with('shift')
            ->whereIn('status', ['active', 'probation'])
            ->where('join_date', '<=', $day)
            ->whereNotIn('id', $exemptIds)
            ->whereNotExists(fn ($q) => $q->select(DB::raw(1))
                ->from('attendances')
                ->whereColumn('attendances.employee_id', 'employees.id')
                ->where('attendances.work_date', $day))
            ->chunkById(200, function ($employees) use (&$marked, $date, $day, $leaveIds) {
                foreach ($employees as $e) {
                    if (! $e->shift?->hoursFor($date)) {
                        continue; // មិនមែនថ្ងៃធ្វើការ
                    }

                    $marked += DB::table('attendances')->insertOrIgnore([
                        'employee_id' => $e->id,
                        'shift_id' => $e->shift_id,
                        'work_date' => $day,
                        'status' => in_array($e->id, $leaveIds) ? 'on_leave' : 'absent',
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }
            });

        $this->info("{$day}: {$marked} record(s) created.");

        return self::SUCCESS;
    }
}