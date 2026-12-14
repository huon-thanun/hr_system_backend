<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $data = $request->validate([
            'email' => 'required|email',
            'password' => 'required|string',
        ]);

        $user = User::where('email', $data['email'])->first();

        if ($user?->locked_until?->isFuture()) {
            return $this->error(423, 'Account locked. Try again later.');
        }

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            if ($user) {
                $user->increment('failed_attempts');
                if ($user->failed_attempts >= 5) {
                    $user->forceFill([
                        'failed_attempts' => 0,
                        'locked_until' => now()->addMinutes(15),
                    ])->save();
                }
            }
            return $this->error(401, 'Invalid email or password.');
        }

        if (! $user->is_active) {
            return $this->error(403, 'Account is disabled.');
        }

        $user->forceFill(['failed_attempts' => 0, 'locked_until' => null])->save();

        return $this->tokens($user, 'Login successful.');
    }

    public function refresh(Request $request)
    {
        $data = $request->validate(['refresh_token' => 'required|string']);

        $query = DB::table('refresh_tokens')
            ->where('token_hash', hash('sha256', $data['refresh_token']))
            ->whereNull('revoked_at')
            ->where('expires_at', '>', now());

        $row = $query->first();

        // token នីមួយៗប្រើបានតែម្តង
        if (! $row || ! $query->update(['revoked_at' => now()])) {
            return $this->error(401, 'Invalid refresh token.');
        }

        $user = User::find($row->user_id);

        if (! $user || ! $user->is_active) {
            return $this->error(403, 'Account is disabled.');
        }

        return $this->tokens($user, 'Token refreshed.');
    }

    public function me(Request $request)
    {
        return $this->success('User profile retrieved.', $request->user()->load('role'));
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        // ចេញពីគ្រប់ឧបករណ៍សម្រាប់ refresh token
        DB::table('refresh_tokens')
            ->where('user_id', $request->user()->id)
            ->whereNull('revoked_at')
            ->update(['revoked_at' => now()]);

        return $this->success('Logout successful.');
    }

    private function tokens(User $user, string $message)
    {
        $refresh = Str::random(64);

        DB::table('refresh_tokens')->insert([
            'user_id' => $user->id,
            'token_hash' => hash('sha256', $refresh),
            'expires_at' => now()->addDays(30),
        ]);

        return $this->success($message, [
            'access_token' => $user->createToken('api', ['*'], now()->addHour())->plainTextToken,
            'refresh_token' => $refresh,
            'expires_in' => 3600,
            'user' => $user->load('role'),
        ]);
    }
}