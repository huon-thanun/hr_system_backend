<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class EmployeeController extends Controller
{
    private const WITH = [
        'branch:id,name', 'department:id,name', 'position:id,name',
        'manager:id,code,name_km,name_en',
    ];

    public function index(Request $request)
    {
        $user = $request->user();
        $limit = max(1, min($request->integer('limit', 10), 100));
        $search = $request->string('search')->toString();
        $sort = $request->string('sort', 'code')->toString(); // -join_date = ធំទៅតូច
        $column = ltrim($sort, '-');

        if (! in_array($column, ['id', 'code', 'name_en', 'join_date', 'created_at'])) {
            $column = 'code';
        }

        $page = Employee::visibleTo($user)
            ->with(self::WITH)
            ->when($search !== '', fn ($q) => $q->where(fn ($w) => $w
                ->where('code', 'like', "%{$search}%")
                ->orWhere('name_km', 'like', "%{$search}%")
                ->orWhere('name_en', 'like', "%{$search}%")
                ->orWhere('phone', 'like', "%{$search}%")))
            ->when($request->filled('department_id'), fn ($q) => $q->where('department_id', $request->integer('department_id')))
            ->when($request->filled('branch_id'), fn ($q) => $q->where('branch_id', $request->integer('branch_id')))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->orderBy($column, str_starts_with($sort, '-') ? 'desc' : 'asc')
            ->paginate($limit);

        $this->hideSalary($page->items(), $user);

        return response()->json([
            'status' => 200,
            'message' => 'Employees retrieved.',
            'data' => $page->items(),
            'meta' => ['page' => $page->currentPage(), 'limit' => $limit, 'total' => $page->total()],
        ]);
    }

    public function show(Request $request, int $id)
    {
        $employee = Employee::visibleTo($request->user())->with(self::WITH)->findOrFail($id);
        $this->hideSalary([$employee], $request->user());

        return $this->success('Employee retrieved.', $employee);
    }

    public function store(Request $request)
    {
        $data = $request->validate($this->rules(null) + [
            'account' => 'sometimes|array',
            'account.email' => 'required_with:account|email|max:190|unique:users,email',
            'account.password' => ['required_with:account', 'string', 'min:8', 'regex:/[A-Za-z]/', 'regex:/[0-9]/'],
            'account.role_id' => 'required_with:account|exists:roles,id',
        ]);

        if (! empty($data['account']) && ! $request->user()->hasPermission('users.manage')) {
            return $this->error(403, 'You do not have permission to create user accounts.');
        }

        if (! empty($data['account'])) {
            $role = Role::findOrFail($data['account']['role_id']);
            if ($role->name === 'super_admin' && $request->user()->role->name !== 'super_admin') {
                return $this->error(403, 'Only Super Admin can create a Super Admin account.');
            }
        }

        $employee = DB::transaction(function () use ($data) {
            $employee = Employee::create(Arr::except($data, ['account']));

            if (! empty($data['account'])) {
                User::create([
                    'employee_id' => $employee->id,
                    'email' => $data['account']['email'],
                    'password' => $data['account']['password'],
                    'role_id' => $data['account']['role_id'],
                ]);
            }

            return $employee;
        });

        return $this->success('Employee created.', $employee->load(self::WITH), 201);
    }

    public function update(Request $request, int $id)
    {
        $employee = Employee::findOrFail($id);

        $rules = collect($this->rules($id))
            ->map(fn ($r) => ['sometimes', ...(is_array($r) ? $r : explode('|', $r))])
            ->all();

        $data = $request->validate($rules + ['reason' => 'nullable|string|max:255']);
        $reason = Arr::pull($data, 'reason');

        $employee->fill($data);
        $changes = $employee->getDirty();

        DB::transaction(function () use ($employee, $changes, $reason, $request) {
            foreach ($changes as $field => $new) {
                DB::table('employee_histories')->insert([
                    'employee_id' => $employee->id,
                    'field_name' => $field,
                    'old_value' => $employee->getRawOriginal($field),
                    'new_value' => $new,
                    'changed_by' => $request->user()->id,
                    'reason' => $reason,
                ]);
            }
            $employee->save();
        });

        return $this->success('Employee updated.', $employee->load(self::WITH));
    }

    public function destroy(Request $request, int $id)
    {
        $employee = Employee::findOrFail($id);

        if ($employee->id === $request->user()->employee_id) {
            return $this->error(409, 'You cannot delete your own employee record.');
        }

        DB::transaction(function () use ($employee) {
            User::where('employee_id', $employee->id)->get()->each(function (User $u) {
                $u->update(['is_active' => false]);
                $u->tokens()->delete();
            });
            $employee->delete(); // soft delete
        });

        return $this->success('Employee deleted.');
    }

    public function histories(int $id)
    {
        Employee::findOrFail($id);

        $rows = DB::table('employee_histories')
            ->where('employee_id', $id)
            ->orderByDesc('changed_at')
            ->orderByDesc('id')
            ->get();

        return $this->success('History retrieved.', $rows);
    }

    private function hideSalary(iterable $employees, User $user): void
    {
        if ($user->hasPermission('employees.manage')) {
            return;
        }

        foreach ($employees as $e) {
            $e->makeHidden('base_salary');
        }
    }

    private function rules(?int $id): array
    {
        return [
            'code' => ['required', 'string', 'max:30', Rule::unique('employees')->ignore($id)],
            'name_km' => ['required', 'string', 'max:150'],
            'name_en' => ['required', 'string', 'max:150'],
            'gender' => ['required', Rule::in(['male', 'female', 'other'])],
            'birth_date' => ['nullable', 'date', 'before:today'],
            'phone' => ['nullable', 'string', 'max:30'],
            'address' => ['nullable', 'string'],
            'branch_id' => ['required', 'exists:branches,id'],
            'department_id' => ['required', 'exists:departments,id'],
            'position_id' => ['required', 'exists:positions,id'],
            'shift_id' => ['required', 'exists:shifts,id'],
            'manager_id' => array_filter(['nullable', 'exists:employees,id', $id ? Rule::notIn([$id]) : null]),
            'join_date' => ['required', 'date'],
            'base_salary' => ['required', 'numeric', 'min:0', 'max:9999999999'],
            'status' => ['required', Rule::in(['active', 'probation', 'suspended', 'resigned'])],
        ];
    }
}