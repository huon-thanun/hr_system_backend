<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StoredFile extends Model
{
    protected $table = 'files';
    public $timestamps = false;

    protected $fillable = [
        'employee_id', 'uploaded_by', 'category', 'path',
        'original_name', 'mime', 'size', 'created_at',
    ];

    protected function casts(): array
    {
        return ['created_at' => 'datetime'];
    }
}