<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\Department;
use Illuminate\Validation\Rule;

class DepartmentController extends CrudController
{
    protected string $model = Department::class;

    protected function rules(?int $id): array
    {
        return [
            'code' => ['required', 'string', 'max:20', Rule::unique('departments')->ignore($id)],
            'name' => ['required', 'string', 'max:150'],
        ];
    }
}