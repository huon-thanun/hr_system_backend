<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;

abstract class CrudController extends Controller
{
    protected string $model;
    protected array $sortable = [];
    protected string $defaultSort = 'name';
    protected array $searchable = ['name', 'code'];

    abstract protected function rules(?int $id): array;

    public function index(Request $request)
    {
        $limit = max(1, min($request->integer('limit', 10), 100));
        $search = $request->string('search')->toString();
        $sort = $request->string('sort', $this->defaultSort)->toString();
        $column = ltrim($sort, '-');

        if (! in_array($column, ['id', ...$this->searchable, ...$this->sortable])) {
            $column = $this->defaultSort;
        }

        $page = $this->model::query()
            ->when($search !== '', fn ($q) => $q->where(function ($w) use ($search) {
                foreach ($this->searchable as $col) {
                    $w->orWhere($col, 'like', "%{$search}%");
                }
            }))
            ->orderBy($column, str_starts_with($sort, '-') ? 'desc' : 'asc')
            ->paginate($limit);

        return response()->json([
            'status' => 200,
            'message' => 'List retrieved.',
            'data' => $page->items(),
            'meta' => ['page' => $page->currentPage(), 'limit' => $limit, 'total' => $page->total()],
        ]);
    }

    public function store(Request $request)
    {
        $item = $this->model::create($request->validate($this->rules(null)));

        return $this->success('Created successfully.', $item->refresh(), 201);
    }

    public function show(int $id)
    {
        return $this->success('Retrieved successfully.', $this->model::findOrFail($id));
    }

    public function update(Request $request, int $id)
    {
        $item = $this->model::findOrFail($id);
        $item->update($request->validate($this->rules($id)));

        return $this->success('Updated successfully.', $item);
    }

    public function destroy(int $id)
    {
        try {
            $this->model::findOrFail($id)->delete();
        } catch (QueryException $e) {
            if ($e->getCode() !== '23000') {
                throw $e;
            }
            return $this->error(409, 'Cannot delete: this record is in use.');
        }

        return $this->success('Deleted successfully.');
    }
}