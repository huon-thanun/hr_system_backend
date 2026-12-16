<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Employee extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'code', 'name_km', 'name_en', 'gender', 'birth_date', 'phone', 'address',
        'branch_id', 'department_id', 'position_id', 'shift_id', 'manager_id',
        'join_date', 'base_salary', 'status',
    ];

    protected function casts(): array
    {
        return [
            'birth_date' => 'date:Y-m-d',
            'join_date' => 'date:Y-m-d',
            'base_salary' => 'decimal:2',
        ];
    }

    public function branch() { return $this->belongsTo(Branch::class); }
    public function department() { return $this->belongsTo(Department::class); }
    public function position() { return $this->belongsTo(Position::class); }
    public function manager() { return $this->belongsTo(Employee::class, 'manager_id'); }

    // កំណត់ថា user ម្នាក់ៗឃើញបុគ្គលិកណាខ្លះ
    public function scopeVisibleTo($query, User $user)
    {
        if ($user->hasPermission('employees.view_all')) {
            return $query;
        }

        if (! $user->employee_id) {
            return $query->whereRaw('0 = 1');
        }

        if ($user->hasPermission('employees.view_team')) {
            return $query->where(fn ($w) => $w
                ->where('manager_id', $user->employee_id)
                ->orWhere('id', $user->employee_id));
        }

        return $query->where('id', $user->employee_id);
    }

    public function shift() { return $this->belongsTo(Shift::class); }
}