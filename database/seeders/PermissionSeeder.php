<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Seeder;

class PermissionSeeder extends Seeder
{
    public function run(): void
    {
        $self = ['dashboard.view_own', 'employees.view_own', 'attendance.check',
            'attendance.view_own', 'leave.request', 'payslips.view_own', 'announcements.view'];

        $hr = [...$self, 'dashboard.view_all', 'employees.view_all', 'employees.manage',
            'organization.manage', 'attendance.view_all', 'attendance.adjust',
            'leave.view_all', 'leave.approve_all', 'payroll.manage',
            'announcements.create', 'reports.view_all', 'audit.view'];

        $manager = [...$self, 'dashboard.view_team', 'employees.view_team',
            'attendance.view_team', 'leave.approve_team', 'reports.view_team'];

        $all = array_unique([...$hr, ...$manager, 'users.manage', 'announcements.manage', 'leave.approve_hr']);

        foreach (['super_admin' => $all, 'hr' => $hr, 'manager' => $manager, 'staff' => $self] as $role => $names) {
            $ids = collect($names)->map(
                fn ($n) => Permission::firstOrCreate(['name' => $n])->id
            );
            $r = Role::where('name', $role)->firstOrFail();

            if ($role === 'super_admin' || ! $r->permissions()->exists()) {
                $r->permissions()->sync($ids);
            }
        }
    }
}