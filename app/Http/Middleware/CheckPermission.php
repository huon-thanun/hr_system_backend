<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class CheckPermission
{
    public function handle(Request $request, Closure $next, string ...$permissions)
    {
        if (! $request->user()?->hasPermission(...$permissions)) {
            return response()->json(['status' => 403, 'message' => 'Forbidden.'], 403);
        }

        return $next($request);
    }
}