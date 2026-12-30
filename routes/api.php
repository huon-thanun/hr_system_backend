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
use App\Http\Controllers\Api\V1\FileController;
use App\Http\Controllers\Api\V1\UserController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\EmployeeImportController;
use App\Http\Controllers\Api\V1\LeaveBalanceController;

Route::prefix('auth')->group(function () {
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:10,1');
    Route::post('refresh', [AuthController::class, 'refresh']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('me', [AuthController::class, 'me']);
        Route::post('logout', [AuthController::class, 'logout']);
        Route::post('change-password', [AuthController::class, 'changePassword'])->middleware('throttle:10,1');
    });

    Route::post('forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:5,1');
    Route::post('reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:5,1');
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
    Route::get('users', [UserController::class, 'index']);
    Route::post('users', [UserController::class, 'store']);
    Route::get('users/{id}', [UserController::class, 'show']);
    Route::put('users/{id}', [UserController::class, 'update']);
    Route::post('users/{id}/password', [UserController::class, 'resetPassword']);
    Route::post('users/{id}/unlock', [UserController::class, 'unlock']);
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
        Route::get('employees/import/template', [EmployeeImportController::class, 'template']);
        Route::post('employees/import', [EmployeeImportController::class, 'import'])->middleware('throttle:10,1');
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

    Route::get('leave/balances', [LeaveBalanceController::class, 'index'])
        ->middleware('permission:leave.view_all');
    Route::put('leave/balances', [LeaveBalanceController::class, 'update'])
        ->middleware('permission:leave.approve_all');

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

Route::middleware('auth:sanctum')->group(function () {
    Route::post('files/upload', [FileController::class, 'upload'])->middleware('throttle:30,1');
    Route::get('files/{id}', [FileController::class, 'show']);
    Route::delete('files/{id}', [FileController::class, 'destroy']);
    Route::get('employees/{id}/documents', [FileController::class, 'documents']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('dashboard/summary', [DashboardController::class, 'summary'])
        ->middleware('permission:dashboard.view_all,dashboard.view_team,dashboard.view_own');

    Route::get('reports/{type}', [ReportController::class, 'show'])
        ->middleware('permission:reports.view_all,reports.view_team');
});