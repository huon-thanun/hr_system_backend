<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\Holiday;
use Illuminate\Validation\Rule;

class HolidayController extends CrudController
{
    protected string $model = Holiday::class;
    protected array $searchable = ['name'];
    protected array $sortable = ['holiday_date'];
    protected string $defaultSort = 'holiday_date';

    protected function rules(?int $id): array
    {
        return [
            'holiday_date' => ['required', 'date_format:Y-m-d', Rule::unique('holidays')->ignore($id)],
            'name' => ['required', 'string', 'max:150'],
        ];
    }
}