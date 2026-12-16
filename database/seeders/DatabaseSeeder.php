<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        foreach (['super_admin', 'hr', 'manager', 'staff'] as $name) {
            Role::firstOrCreate(['name' => $name]);
        }

        User::firstOrCreate(
            ['email' => 'admin@hr.test'],
            [
                'password' => 'Admin12345', // សម្រាប់ local ប៉ុណ្ណោះ
                'role_id' => Role::where('name', 'super_admin')->value('id'),
                'is_active' => true,
            ]
        );

        \Illuminate\Support\Facades\DB::table('shifts')->updateOrInsert(
            ['name' => 'Full-time'],
            [
                 'start_time' => '08:00:00',
                'end_time' => '17:00:00',
                'late_after' => '08:15:00',
                'work_days' => json_encode([1, 2, 3, 4, 5]),
                'created_at' => now(),
                'updated_at' => now(),
            ]
        );
    }
}