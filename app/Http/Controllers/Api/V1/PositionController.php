<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\Position;
use Illuminate\Validation\Rule;

class PositionController extends CrudController
{
    protected string $model = Position::class;

    protected function rules(?int $id): array
    {
        return [
            'code' => ['required', 'string', 'max:20', Rule::unique('positions')->ignore($id)],
            'name' => ['required', 'string', 'max:150'],
        ];
    }
}