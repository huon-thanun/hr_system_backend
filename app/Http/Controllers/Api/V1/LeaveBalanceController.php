<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\LeaveBalance;
use App\Models\LeaveType;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class LeaveBalanceController extends Controller
{
    public function index(Request $request)
    {
        $data = $request->validate([
            'employee_id' => ['required', 'integer', Rule::exists('employees', 'id')->whereNull('deleted_at')],
            'year' => 'nullable|integer|between:2000,2100',
        ]);
        $year = (int) ($data['year'] ?? now('Asia/Phnom_Penh')->year);

        $rows = LeaveBalance::where('employee_id', $data['employee_id'])->where('year', $year)
            ->get()->keyBy('leave_type_id');

        $out = LeaveType::orderBy('name')->get()->map(function ($t) use ($rows, $year) {
            $b = $rows->get($t->id);
            $entitled = (float) ($b->entitled ?? $t->days_per_year);
            $used = (float) ($b->used ?? 0);
            $pending = (float) ($b->pending ?? 0);

            return [
                'leave_type_id' => $t->id, 'name' => $t->name, 'is_paid' => $t->is_paid, 'year' => $year,
                'entitled' => $entitled, 'used' => $used, 'pending' => $pending,
                'remaining' => $t->is_paid ? $entitled - $used - $pending : null,
            ];
        });

        return $this->success('Balances retrieved.', $out);
    }

    public function update(Request $request)
    {
        $data = $request->validate([
            'employee_id' => ['required', 'integer', Rule::exists('employees', 'id')->whereNull('deleted_at')],
            'leave_type_id' => 'required|integer|exists:leave_types,id',
            'year' => 'required|integer|between:2000,2100',
            'entitled' => 'required|numeric|min:0|max:365',
            'reason' => 'required|string|max:255',
        ]);

        if (fmod((float) $data['entitled'] * 2, 1.0) != 0.0) {
            return $this->error(422, 'The entitled days must be in steps of 0.5.');
        }

        return DB::transaction(function () use ($data, $request) {
            $type = LeaveType::findOrFail($data['leave_type_id']);

            $balance = LeaveBalance::firstOrCreate(
                ['employee_id' => $data['employee_id'], 'leave_type_id' => $type->id, 'year' => $data['year']],
                ['entitled' => $type->days_per_year]
            );
            $balance = LeaveBalance::lockForUpdate()->find($balance->id);

            $min = (float) $balance->used + (float) $balance->pending;
            if ($type->is_paid && (float) $data['entitled'] < $min) {
                return $this->error(422, "Entitled days cannot be less than used + pending ({$min}).");
            }

            $old = (float) $balance->entitled;
            $balance->update(['entitled' => $data['entitled']]);

            DB::table('audit_logs')->insert([
                'user_id' => $request->user()->id,
                'action' => 'leave_balance.update',
                'module' => 'leave',
                'record_id' => $balance->id,
                'old_values' => json_encode(['entitled' => $old]),
                'new_values' => json_encode(['entitled' => (float) $data['entitled'], 'reason' => $data['reason']]),
                'created_at' => now(),
            ]);

            return $this->success('Balance updated.', $balance->fresh());
        });
    }
}