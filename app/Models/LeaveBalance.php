<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class LeaveBalance extends Model
{
    public $timestamps = false;
    protected $fillable = ['employee_id', 'leave_type_id', 'year', 'entitled', 'used', 'pending'];
}