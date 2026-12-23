<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Mail;

use Illuminate\Validation\ValidationException;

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
        return $this->success('User profile retrieved.', $request->user()->withPermissions());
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
            'user' => $user->withPermissions(),
        ]);
    }

    private const PASSWORD = ['string', 'min:8', 'regex:/[A-Za-z]/', 'regex:/[0-9]/'];
    private const PASSWORD_MSG = ['regex' => 'The :attribute must contain both letters and numbers.'];

    public function changePassword(Request $request)
    {
        $data = $request->validate([
            'current_password' => 'required|string',
            'new_password' => ['required', 'confirmed', 'different:current_password', ...self::PASSWORD],
        ], self::PASSWORD_MSG);

        $user = $request->user();

        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages(['current_password' => 'The current password is incorrect.']);
        }

        $user->update(['password' => $data['new_password']]);
        $user->revokeAccess();

        return $this->tokens($user, 'Password changed.');
    }

    public function forgotPassword(Request $request)
    {
        $data = $request->validate(['email' => 'required|email']);

        $user = User::where('email', $data['email'])->where('is_active', true)->first();
        $debug = null;

        if ($user) {
            $token = Str::random(64);

            DB::table('password_reset_tokens')
                ->where('email', $user->email)->whereNull('used_at')
                ->update(['used_at' => now()]);

            DB::table('password_reset_tokens')->insert([
                'email' => $user->email,
                'token_hash' => hash('sha256', $token),
                'expires_at' => now()->addMinutes(60),
                'created_at' => now(),
            ]);

            try {
                Mail::raw("Your HR password reset code:\n\n{$token}\n\nIt expires in 60 minutes.",
                    fn ($m) => $m->to($user->email)->subject('Reset your HR password'));
            } catch (\Throwable $e) {
                report($e);
            }

            // សម្រាប់សាកល្បងក្នុង local ប៉ុណ្ណោះ
            if (app()->environment('local') && config('app.debug')) {
                $debug = ['debug_token' => $token];
            }
        }

        // ចម្លើយដូចគ្នាទោះអ៊ីមែលមានឬអត់ (ការពារការស្មានអ៊ីមែល)
        return $this->success('If the email exists, a reset code has been sent.', $debug);
    }

    public function resetPassword(Request $request)
    {
        $data = $request->validate([
            'email' => 'required|email',
            'token' => 'required|string',
            'password' => ['required', 'confirmed', ...self::PASSWORD],
        ], self::PASSWORD_MSG);

        $query = DB::table('password_reset_tokens')
            ->where('email', $data['email'])
            ->where('token_hash', hash('sha256', $data['token']))
            ->whereNull('used_at')
            ->where('expires_at', '>', now());

        $row = $query->first();
        $user = User::where('email', $data['email'])->where('is_active', true)->first();

        if (! $row || ! $user || ! $query->update(['used_at' => now()])) {
            throw ValidationException::withMessages(['token' => 'The reset code is invalid or has expired.']);
        }

        $user->forceFill([
            'password' => $data['password'],
            'failed_attempts' => 0,
            'locked_until' => null,
        ])->save();
        $user->revokeAccess();

        return $this->success('Password has been reset. Please log in.');
    }
}