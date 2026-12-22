<?php

namespace App\Http\Controllers\Concerns;

use App\Models\Employee;
use App\Models\User;

trait ScopesEmployees
{
    /** null = បុគ្គលិកទាំងអស់; array = id បុគ្គលិកក្នុងក្រុមផ្ទាល់ (អាចទទេ) */
    protected function scopeIds(User $user, string $allPermission, string $teamPermission): ?array
    {
        if ($user->hasPermission($allPermission)) {
            return null;
        }
        if (! $user->employee_id || ! $user->hasPermission($teamPermission)) {
            return [];
        }

        return Employee::where('manager_id', $user->employee_id)->pluck('id')->all();
    }
}