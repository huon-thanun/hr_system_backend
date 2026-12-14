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
    }
}