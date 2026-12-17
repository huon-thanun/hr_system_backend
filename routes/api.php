<?php

use Illuminate\Support\Facades\Route;

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\BranchController;
use App\Http\Controllers\Api\V1\DepartmentController;
use App\Http\Controllers\Api\V1\PositionController;
use App\Http\Controllers\Api\V1\RoleController;
use App\Http\Controllers\Api\V1\EmployeeController;
use App\Http\Controllers\Api\V1\ShiftController;
use App\Http\Controllers\Api\V1\AttendanceController;
use App\Http\Controllers\Api\V1\LeaveTypeController;
use App\Http\Controllers\Api\V1\HolidayController;
use App\Http\Controllers\Api\V1\LeaveController;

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
    Route::apiResource('shifts', ShiftController::class);
});

Route::middleware(['auth:sanctum', 'permission:users.manage'])->group(function () {
    Route::get('roles', [RoleController::class, 'index']);
    Route::get('permissions', [RoleController::class, 'permissions']);
    Route::put('roles/{role}/permissions', [RoleController::class, 'update']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('employees', [EmployeeController::class, 'index'])
        ->middleware('permission:employees.view_all,employees.view_team,employees.view_own');
    Route::get('employees/{id}', [EmployeeController::class, 'show'])
        ->middleware('permission:employees.view_all,employees.view_team,employees.view_own');

    Route::middleware('permission:employees.manage')->group(function () {
        Route::post('employees', [EmployeeController::class, 'store']);
        Route::put('employees/{id}', [EmployeeController::class, 'update']);
        Route::delete('employees/{id}', [EmployeeController::class, 'destroy']);
        Route::get('employees/{id}/histories', [EmployeeController::class, 'histories']);
    });
});

Route::middleware('auth:sanctum')->prefix('attendance')->group(function () {
    Route::post('check-in', [AttendanceController::class, 'checkIn'])->middleware('permission:attendance.check');
    Route::post('check-out', [AttendanceController::class, 'checkOut'])->middleware('permission:attendance.check');
    Route::get('today', [AttendanceController::class, 'today'])->middleware('permission:attendance.check');
    Route::get('/', [AttendanceController::class, 'index'])
        ->middleware('permission:attendance.view_all,attendance.view_team,attendance.view_own');
    Route::patch('{id}', [AttendanceController::class, 'adjust'])->middleware('permission:attendance.adjust');
});

Route::middleware('auth:sanctum')->group(function () {
    // អ្នកប្រើគ្រប់គ្នាត្រូវមើលបានសម្រាប់ទម្រង់ស្នើច្បាប់ និងប្រតិទិន
    Route::get('leave/types', [LeaveTypeController::class, 'index']);
    Route::get('holidays', [HolidayController::class, 'index']);

    Route::prefix('leave')->group(function () {
        Route::get('balance', [LeaveController::class, 'balance'])->middleware('permission:leave.request');
        Route::get('requests', [LeaveController::class, 'index'])
            ->middleware('permission:leave.request,leave.view_all,leave.approve_team');
        Route::post('requests', [LeaveController::class, 'store'])->middleware('permission:leave.request');
        Route::patch('requests/{id}', [LeaveController::class, 'act'])
            ->middleware('permission:leave.request,leave.approve_team,leave.approve_all,leave.approve_hr');
    });
});

Route::middleware(['auth:sanctum', 'permission:organization.manage'])->group(function () {
    Route::apiResource('leave/types', LeaveTypeController::class)->except(['index']);
    Route::apiResource('holidays', HolidayController::class)->except(['index']);
});