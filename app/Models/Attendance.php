<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Attendance extends Model
{
    protected $fillable = [
        'employee_id', 'shift_id', 'work_date', 'check_in_at', 'check_out_at',
        'in_lat', 'in_lng', 'out_lat', 'out_lng', 'status', 'adjusted_by', 'adjust_reason',
    ];

    protected function casts(): array
    {
        return [
            'work_date' => 'date:Y-m-d',
            'check_in_at' => 'datetime',
            'check_out_at' => 'datetime',
        ];
    }

    // withTrashed ដើម្បីរក្សាប្រវត្តិ ទោះបុគ្គលិកត្រូវបាន soft delete
    public function employee()
    {
        return $this->belongsTo(Employee::class)->withTrashed();
    }
}