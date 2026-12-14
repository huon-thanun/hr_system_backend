<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Permission;
use App\Models\Role;
use Illuminate\Http\Request;

class RoleController extends Controller
{
    public function index()
    {
        return $this->success('Roles retrieved.', Role::with('permissions')->get());
    }

    public function permissions()
    {
        return $this->success('Permissions retrieved.', Permission::orderBy('name')->get());
    }

    public function update(Request $request, Role $role)
    {
        if ($role->name === 'super_admin') {
            return $this->error(403, 'Super Admin permissions cannot be changed.');
        }

        $data = $request->validate([
            'permission_ids' => 'present|array',
            'permission_ids.*' => 'integer|exists:permissions,id',
        ]);

        $role->permissions()->sync($data['permission_ids']);

        return $this->success('Permissions updated.', $role->load('permissions'));
    }
}