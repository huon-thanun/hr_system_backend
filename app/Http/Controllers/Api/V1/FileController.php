<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\StoredFile;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class FileController extends Controller
{
    private const MIMES = [
        'photo' => 'jpg,jpeg,png',
        'announcement' => 'jpg,jpeg,png',
        'document' => 'pdf,jpg,jpeg,png',
        'leave' => 'pdf,jpg,jpeg,png',
    ];

    public function upload(Request $request)
    {
        $user = $request->user();

        $request->validate([
            'category' => ['required', Rule::in(array_keys(self::MIMES))],
        ]);
        $category = $request->input('category');

        $request->validate([
            'file' => ['required', 'file', 'max:5120', 'mimes:'.self::MIMES[$category]],
            'employee_id' => ['nullable', 'integer', 'exists:employees,id'],
        ]);

        $owner = $this->resolveOwner($user, $category, $request->integer('employee_id') ?: null);
        if ($owner instanceof JsonResponse) {
            return $owner;
        }

        $upload = $request->file('file');

        $row = StoredFile::create([
            'employee_id' => $owner,
            'uploaded_by' => $user->id,
            'category' => $category,
            'path' => $upload->store("files/{$category}", 'local'),
            'original_name' => Str::limit(basename($upload->getClientOriginalName()), 250, ''),
            'mime' => $upload->getMimeType(),
            'size' => $upload->getSize(),
            'created_at' => now(),
        ]);

        return $this->success('File uploaded.', $this->present($row->refresh()), 201);
    }

    public function show(Request $request, int $id)
    {
        $file = StoredFile::findOrFail($id);

        if (! $this->canView($request->user(), $file)) {
            return $this->error(403, 'You are not allowed to view this file.');
        }
        if (! Storage::disk('local')->exists($file->path)) {
            return $this->error(404, 'The file is missing on the server.');
        }

        return Storage::disk('local')->response($file->path, $file->original_name, [
            'Content-Type' => $file->mime,
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function documents(Request $request, int $id)
    {
        $user = $request->user();
        $request->validate(['category' => ['nullable', Rule::in(array_keys(self::MIMES))]]);
        Employee::findOrFail($id);

        $allowed = $user->hasPermission('employees.manage', 'employees.view_all')
            || $id === (int) $user->employee_id
            || ($user->employee_id && Employee::where('id', $id)->where('manager_id', $user->employee_id)->exists());

        if (! $allowed) {
            return $this->error(403, 'You are not allowed to view this employee\'s files.');
        }

        $files = StoredFile::where('employee_id', $id)
            ->when($request->filled('category'), fn ($q) => $q->where('category', $request->category))
            ->orderByDesc('id')
            ->get()
            ->filter(fn ($f) => $this->canView($user, $f))
            ->map(fn ($f) => $this->present($f))
            ->values();

        return $this->success('Files retrieved.', $files);
    }

    public function destroy(Request $request, int $id)
    {
        $user = $request->user();
        $file = StoredFile::findOrFail($id);

        if (! $user->hasPermission('employees.manage') && (int) $file->uploaded_by !== $user->id) {
            return $this->error(403, 'You are not allowed to delete this file.');
        }
        if (DB::table('leave_requests')->where('file_id', $file->id)->exists()
            || DB::table('announcements')->where('image_file_id', $file->id)->exists()) {
            return $this->error(409, 'Cannot delete: this file is attached to a record.');
        }

        Storage::disk('local')->delete($file->path);
        $file->delete();

        return $this->success('File deleted.');
    }

    // ---------- helpers ----------

    /** @return int|null|JsonResponse  employee_id ម្ចាស់ឯកសារ */
    private function resolveOwner(User $user, string $category, ?int $target)
    {
        $own = $user->employee_id ? (int) $user->employee_id : null;

        switch ($category) {
            case 'photo':
                $target ??= $own;
                if (! $target) {
                    return $this->error(403, 'Your account is not linked to an employee.');
                }
                if ($target !== $own && ! $user->hasPermission('employees.manage')) {
                    return $this->error(403, 'You can only upload your own photo.');
                }
                return $target;

            case 'document':
                if (! $user->hasPermission('employees.manage')) {
                    return $this->error(403, 'You do not have permission to upload employee documents.');
                }
                if (! $target) {
                    return $this->error(422, 'employee_id is required for documents.');
                }
                return $target;

            case 'leave':
                if (! $own || ! $user->hasPermission('leave.request')) {
                    return $this->error(403, 'Your account cannot upload leave attachments.');
                }
                return $own;

            default: // announcement
                if (! $user->hasPermission('announcements.create', 'announcements.manage')) {
                    return $this->error(403, 'You do not have permission to upload announcement images.');
                }
                return null;
        }
    }

    private function canView(User $user, StoredFile $file): bool
    {
        if ((int) $file->uploaded_by === $user->id) {
            return true;
        }
        if ($file->category === 'announcement') {
            return $user->hasPermission('announcements.view', 'announcements.create', 'announcements.manage');
        }
        if ($file->employee_id && (int) $file->employee_id === (int) $user->employee_id) {
            return true;
        }
        if ($user->hasPermission('employees.manage', 'employees.view_all')) {
            return true;
        }
        if ($file->employee_id && $user->employee_id && in_array($file->category, ['photo', 'leave'])) {
            $inTeam = Employee::where('id', $file->employee_id)
                ->where('manager_id', $user->employee_id)->exists();

            if ($inTeam) {
                return $file->category === 'photo'
                    ? $user->hasPermission('employees.view_team')
                    : $user->hasPermission('leave.approve_team');
            }
        }

        return false;
    }

    private function present(StoredFile $f): array
    {
        return [
            'id' => $f->id,
            'employee_id' => $f->employee_id,
            'category' => $f->category,
            'original_name' => $f->original_name,
            'mime' => $f->mime,
            'size' => $f->size,
            'created_at' => $f->created_at?->toISOString(),
            'url' => url("/api/v1/files/{$f->id}"),
        ];
    }
}