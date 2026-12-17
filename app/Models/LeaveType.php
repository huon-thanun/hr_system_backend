<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class LeaveType extends Model
{
    public $timestamps = false;
    protected $fillable = ['name', 'days_per_year', 'is_paid', 'attachment_after_days'];

    protected function casts(): array
    {
        return ['is_paid' => 'boolean'];
    }
}