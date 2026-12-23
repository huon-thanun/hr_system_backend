<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens;

    protected $fillable = ['employee_id', 'email', 'password', 'role_id', 'is_active'];

    protected $hidden = ['password', 'failed_attempts', 'locked_until'];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'is_active' => 'boolean',
            'locked_until' => 'datetime',
        ];
    }

    public function role()
    {
        return $this->belongsTo(Role::class);
    }

    public function hasPermission(string ...$names): bool
    {
        return $this->role->permissions()->whereIn('name', $names)->exists();
    }

    public function employee()
    {
        return $this->belongsTo(Employee::class)->withTrashed();
    }

    /** លុប access token និង refresh token ទាំងអស់ (ប្រើពេលប្តូរពាក្យសម្ងាត់/បិទគណនី/ប្តូរតួនាទី) */
    public function revokeAccess(): void
    {
        $this->tokens()->delete();

        \Illuminate\Support\Facades\DB::table('refresh_tokens')
            ->where('user_id', $this->id)
            ->whereNull('revoked_at')
            ->update(['revoked_at' => now()]);
    }

    public function withPermissions(): static
{
    $this->load('role');
    $this->setAttribute('permissions', $this->role->permissions()->pluck('name')->values());

    return $this;
}
}