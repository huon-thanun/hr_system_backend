<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\Branch;
use Illuminate\Validation\Rule;

class BranchController extends CrudController
{
    protected string $model = Branch::class;

    protected function rules(?int $id): array
    {
        return [
            'code' => ['required', 'string', 'max:20', Rule::unique('branches')->ignore($id)],
            'name' => ['required', 'string', 'max:150'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'radius_m' => ['sometimes', 'integer', 'min:10', 'max:5000'],
        ];
    }
}