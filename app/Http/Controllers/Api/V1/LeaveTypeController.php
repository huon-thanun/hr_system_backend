<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\LeaveType;
use Illuminate\Validation\Rule;

class LeaveTypeController extends CrudController
{
    protected string $model = LeaveType::class;
    protected array $searchable = ['name'];

    protected function rules(?int $id): array
    {
        return [
            'name' => ['required', 'string', 'max:100', Rule::unique('leave_types')->ignore($id)],
            'days_per_year' => ['required', 'numeric', 'min:0', 'max:365'],
            'is_paid' => ['required', 'boolean'],
            'attachment_after_days' => ['nullable', 'numeric', 'min:0', 'max:365'],
        ];
    }
}