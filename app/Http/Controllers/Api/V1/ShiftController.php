<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\Shift;
use Illuminate\Validation\Rule;

class ShiftController extends CrudController
{
    protected string $model = Shift::class;
    protected array $searchable = ['name'];

    protected function rules(?int $id): array
    {
        return [
            'day_overrides' => ['nullable', 'array', function ($attr, $value, $fail) {
                foreach (array_keys($value ?? []) as $day) {
                    if (! in_array((int) $day, (array) request('work_days', []))) {
                        $fail("Day {$day} in day_overrides must also be in work_days.");
                    }
                }
            }],
            'day_overrides.*.start_time' => ['required', 'date_format:H:i'],
            'day_overrides.*.end_time' => ['required', 'date_format:H:i', 'after:day_overrides.*.start_time'],
            'day_overrides.*.late_after' => ['required', 'date_format:H:i'],
            'day_overrides.*.late_after' => ['required', 'date_format:H:i',
                'after_or_equal:day_overrides.*.start_time', 'before:day_overrides.*.end_time'],

            'name' => ['required', 'string', 'max:100', Rule::unique('shifts')->ignore($id)],
            'start_time' => ['required', 'date_format:H:i'],
            'end_time' => ['required', 'date_format:H:i', 'after:start_time'],
            'late_after' => ['required', 'date_format:H:i', 'after_or_equal:start_time', 'before:end_time'],
            'work_days' => ['required', 'array', 'min:1'],
            'work_days.*' => ['integer', 'between:1,7', 'distinct'],
        ];
    }
}