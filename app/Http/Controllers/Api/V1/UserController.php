<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class UserController extends Controller
{
    private const WITH = ['role:id,name', 'employee:id,code,name_km,name_en'];
    private const PASSWORD = ['string', 'min:8', 'regex:/[A-Za-z]/', 'regex:/[0-9]/'];
    private const MSG = ['regex' => 'The :attribute must contain both letters and numbers.'];

    public function index(Request $request)
    {
        $limit = max(1, min($request->integer('limit', 10), 100));
        $search = $request->string('search')->toString();

        $page = User::with(self::WITH)
            ->when($search !== '', fn ($q) => $q->where(fn ($w) => $w
                ->where('email', 'like', "%{$search}%")
                ->orWhereHas('employee', fn ($e) => $e
                    ->where('code', 'like', "%{$search}%")
                    ->orWhere('name_en', 'like', "%{$search}%")
                    ->orWhere('name_km', 'like', "%{$search}%"))))
            ->when($request->filled('role_id'), fn ($q) => $q->where('role_id', $request->integer('role_id')))
            ->when($request->filled('is_active'), fn ($q) => $q->where('is_active', $request->boolean('is_active')))
            ->orderBy('id')
            ->paginate($limit);

        $page->getCollection()->each->makeVisible(['failed_attempts', 'locked_until']);

        return response()->json([
            'status' => 200,
            'message' => 'Users retrieved.',
            'data' => $page->items(),
            'meta' => ['page' => $page->currentPage(), 'limit' => $limit, 'total' => $page->total()],
        ]);
    }

    public function show(int $id)
    {
        $user = User::with(self::WITH)->findOrFail($id)->makeVisible(['failed_attempts', 'locked_until']);

        return $this->success('User retrieved.', $user);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'email' => 'required|email|max:190|unique:users,email',
            'password' => ['required', ...self::PASSWORD],
            'role_id' => 'required|integer|exists:roles,id',
            'employee_id' => ['nullable', 'integer', 'unique:users,employee_id',
                Rule::exists('employees', 'id')->whereNull('deleted_at')],
            'is_active' => 'sometimes|boolean',
        ], self::MSG);

        $role = Role::findOrFail($data['role_id']);
        if ($role->name !== 'super_admin' && empty($data['employee_id'])) {
            throw ValidationException::withMessages(['employee_id' => 'An employee is required for this role.']);
        }

        $user = User::create($data);

        return $this->success('User created.', $user->load(self::WITH), 201);
    }

    public function update(Request $request, int $id)
    {
        $user = User::findOrFail($id);

        $data = $request->validate([
            'email' => ['sometimes', 'email', 'max:190', Rule::unique('users', 'email')->ignore($id)],
            'role_id' => 'sometimes|integer|exists:roles,id',
            'is_active' => 'sometimes|boolean',
        ]);

        $newRoleId = (int) ($data['role_id'] ?? $user->role_id);
        $newActive = (bool) ($data['is_active'] ?? $user->is_active);
        $roleChanged = $newRoleId !== (int) $user->role_id;
        $deactivated = $user->is_active && ! $newActive;

        if ($user->id === $request->user()->id && ($roleChanged || ! $newActive)) {
            return $this->error(409, 'You cannot change your own role or disable your own account.');
        }

        $superId = Role::where('name', 'super_admin')->value('id');

        if ($newRoleId !== (int) $superId && ! $user->employee_id) {
            throw ValidationException::withMessages(['role_id' => 'This account has no employee, so it must stay Super Admin.']);
        }

        if ($user->is_active && (int) $user->role_id === (int) $superId && ($roleChanged || ! $newActive)) {
            $others = User::where('role_id', $superId)->where('is_active', true)->where('id', '!=', $id)->count();
            if ($others === 0) {
                return $this->error(409, 'There must be at least one active Super Admin.');
            }
        }

        $user->update($data);

        if ($roleChanged || $deactivated) {
            $user->revokeAccess();
        }

        return $this->success('User updated.', $user->load(self::WITH));
    }

    public function resetPassword(Request $request, int $id)
    {
        $user = User::findOrFail($id);

        $data = $request->validate(['password' => ['required', ...self::PASSWORD]], self::MSG);

        $user->forceFill([
            'password' => $data['password'],
            'failed_attempts' => 0,
            'locked_until' => null,
        ])->save();
        $user->revokeAccess();

        return $this->success('Password has been set.');
    }

    public function unlock(int $id)
    {
        $user = User::findOrFail($id);
        $user->forceFill(['failed_attempts' => 0, 'locked_until' => null])->save();

        return $this->success('User unlocked.', $user->load(self::WITH)->makeVisible(['failed_attempts', 'locked_until']));
    }
}