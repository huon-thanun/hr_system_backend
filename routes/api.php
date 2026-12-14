<?php

use App\Http\Controllers\Api\V1\AuthController;
use Illuminate\Support\Facades\Route;

use App\Http\Controllers\Api\V1\BranchController;
use App\Http\Controllers\Api\V1\DepartmentController;
use App\Http\Controllers\Api\V1\PositionController;

use App\Http\Controllers\Api\V1\RoleController;

Route::prefix('auth')->group(function () {
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:10,1');
    Route::post('refresh', [AuthController::class, 'refresh']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('me', [AuthController::class, 'me']);
        Route::post('logout', [AuthController::class, 'logout']);
    });
});

Route::middleware(['auth:sanctum', 'permission:organization.manage'])->group(function () {
    Route::apiResource('departments', DepartmentController::class);
    Route::apiResource('positions', PositionController::class);
    Route::apiResource('branches', BranchController::class);
});

Route::middleware(['auth:sanctum', 'permission:users.manage'])->group(function () {
    Route::get('roles', [RoleController::class, 'index']);
    Route::get('permissions', [RoleController::class, 'permissions']);
    Route::put('roles/{role}/permissions', [RoleController::class, 'update']);
});