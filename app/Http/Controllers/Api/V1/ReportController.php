<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Concerns\ScopesEmployees;
use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Employee;
use App\Models\LeaveRequest;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ReportController extends Controller
{
    use ScopesEmployees;

    private const TZ = 'Asia/Phnom_Penh';
    private const EXPORT_LIMIT = 20000;

    private const HEADERS = [
        'employees' => ['លេខកូដ', 'ឈ្មោះ (ខ្មែរ)', 'ឈ្មោះ (អង់គ្លេស)', 'ភេទ', 'ទូរស័ព្ទ', 'ផ្នែក', 'មុខតំណែង', 'សាខា', 'ថ្ងៃចូលធ្វើការ', 'ស្ថានភាព'],
        'attendance' => ['កាលបរិច្ឆេទ', 'លេខកូដ', 'ឈ្មោះ (ខ្មែរ)', 'ឈ្មោះ (អង់គ្លេស)', 'ផ្នែក', 'ម៉ោងចូល', 'ម៉ោងចេញ', 'ស្ថានភាព', 'មូលហេតុកែតម្រូវ'],
        'leave' => ['លេខកូដ', 'ឈ្មោះ (ខ្មែរ)', 'ឈ្មោះ (អង់គ្លេស)', 'ផ្នែក', 'ប្រភេទច្បាប់', 'ចាប់ពី', 'ដល់', 'ចំនួនថ្ងៃ', 'ស្ថានភាព', 'មូលហេតុ'],
    ];

    public function show(Request $request, string $type)
    {
        abort_unless(in_array($type, ['employees', 'attendance', 'leave'], true), 404);

        $needsDates = $type !== 'employees';

        $request->validate([
            'format' => ['nullable', Rule::in(['json', 'csv', 'xlsx', 'pdf'])],
            'date_from' => [$needsDates ? 'required' : 'nullable', 'date_format:Y-m-d'],
            'date_to' => [$needsDates ? 'required' : 'nullable', 'date_format:Y-m-d', 'after_or_equal:date_from'],
            'department_id' => 'nullable|integer',
            'employee_id' => 'nullable|integer',
            'status' => 'nullable|string|max:30',
            'limit' => 'nullable|integer|min:1',
            'search' => 'nullable|string|max:100',
        ]);

        $format = $request->input('format', 'json');

        if ($format === 'pdf') {
            return $this->error(422, 'PDF export is not available yet. Use json, csv or xlsx.');
        }
        if ($needsDates && abs(Carbon::parse($request->date_from)->diffInDays(Carbon::parse($request->date_to))) > 366) {
            return $this->error(422, 'The date range cannot exceed 366 days.');
        }

        $ids = $this->scopeIds($request->user(), 'reports.view_all', 'reports.view_team');
        $query = $this->query($type, $request, $ids);

        if ($format !== 'json') {
            return $this->export($type, $query, $format, $request);
        }

        $limit = max(1, min($request->integer('limit', 20), 200));
        $summary = $this->summary($type, $query);
        $page = $query->paginate($limit);

        return response()->json(array_filter([
            'status' => 200,
            'message' => ucfirst($type).' report retrieved.',
            'data' => collect($page->items())->map(fn ($m) => $this->jsonRow($type, $m))->values(),
            'summary' => $summary,
            'meta' => ['page' => $page->currentPage(), 'limit' => $limit, 'total' => $page->total()],
        ], fn ($v) => $v !== null));
    }

    // ---------- queries ----------

    private function query(string $type, Request $r, ?array $ids)
    {
        $term = addcslashes((string) $r->input('search', ''), '%_\\');

        $inDepartment = fn ($q) => $q->whereIn('employee_id',
            Employee::withTrashed()->where('department_id', $r->integer('department_id'))->select('id'));

        $matching = fn ($q) => $q->whereIn('employee_id',
            Employee::withTrashed()->where(fn ($w) => $w
                ->where('code', 'like', "%{$term}%")
                ->orWhere('name_km', 'like', "%{$term}%")
                ->orWhere('name_en', 'like', "%{$term}%"))->select('id'));

        return match ($type) {
            'employees' => Employee::with(['department:id,name', 'position:id,name', 'branch:id,name'])
                ->when($ids !== null, fn ($q) => $q->whereIn('id', $ids))
                ->when($r->filled('department_id'), fn ($q) => $q->where('department_id', $r->integer('department_id')))
                ->when($r->filled('employee_id'), fn ($q) => $q->where('id', $r->integer('employee_id')))
                ->when($r->filled('status'), fn ($q) => $q->where('status', $r->status))
                ->when($r->filled('search'), fn ($q) => $q->where(fn ($w) => $w
                    ->where('code', 'like', "%{$term}%")
                    ->orWhere('name_km', 'like', "%{$term}%")
                    ->orWhere('name_en', 'like', "%{$term}%")))
                ->orderBy('code'),

            'attendance' => Attendance::with(['employee:id,code,name_km,name_en,department_id', 'employee.department:id,name'])
                ->whereBetween('work_date', [$r->date_from, $r->date_to])
                ->when($ids !== null, fn ($q) => $q->whereIn('employee_id', $ids))
                ->when($r->filled('employee_id'), fn ($q) => $q->where('employee_id', $r->integer('employee_id')))
                ->when($r->filled('status'), fn ($q) => $q->where('status', $r->status))
                ->when($r->filled('department_id'), $inDepartment)
                ->when($r->filled('search'), $matching)
                ->orderByDesc('work_date')->orderBy('employee_id'),

            'leave' => LeaveRequest::with(['employee:id,code,name_km,name_en,department_id', 'employee.department:id,name', 'type:id,name'])
                ->where('end_date', '>=', $r->date_from)->where('start_date', '<=', $r->date_to)
                ->when($ids !== null, fn ($q) => $q->whereIn('employee_id', $ids))
                ->when($r->filled('employee_id'), fn ($q) => $q->where('employee_id', $r->integer('employee_id')))
                ->when($r->filled('status'), fn ($q) => $q->where('status', $r->status))
                ->when($r->filled('department_id'), $inDepartment)
                ->when($r->filled('search'), $matching)
                ->orderByDesc('start_date')->orderByDesc('id'),
        };
    }

    private function summary(string $type, $query): ?array
    {
        if ($type === 'employees') {
            return null;
        }

        $q = (clone $query)->setEagerLoads([])->reorder();

        if ($type === 'attendance') {
            $c = $q->selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status');

            return [
                'normal' => (int) ($c['normal'] ?? 0), 'late' => (int) ($c['late'] ?? 0),
                'absent' => (int) ($c['absent'] ?? 0), 'on_leave' => (int) ($c['on_leave'] ?? 0),
            ];
        }

        $by = $q->selectRaw('status, COUNT(*) as requests, SUM(days) as days')->groupBy('status')->get()
            ->keyBy('status')->map(fn ($s) => ['requests' => (int) $s->requests, 'days' => (float) $s->days]);

        return ['by_status' => $by, 'total_days' => (float) $by->sum('days')];
    }

    // ---------- JSON rows ----------

    private function jsonRow(string $type, $m): array
    {
        $who = fn () => $m->employee?->only(['id', 'code', 'name_km', 'name_en', 'department_id']);

        return match ($type) {
            'employees' => [
                'id' => $m->id, 'code' => $m->code, 'name_km' => $m->name_km, 'name_en' => $m->name_en,
                'gender' => $m->gender, 'phone' => $m->phone,
                'department_id' => $m->department_id, 'department' => $m->department?->name,
                'position' => $m->position?->name, 'branch' => $m->branch?->name,
                'join_date' => $m->join_date?->toDateString(), 'status' => $m->status,
            ],
            'attendance' => [
                'id' => $m->id, 'work_date' => $m->work_date->toDateString(), 'employee' => $who(),
                'check_in_at' => $m->check_in_at?->toISOString(), 'check_out_at' => $m->check_out_at?->toISOString(),
                'status' => $m->status, 'adjust_reason' => $m->adjust_reason,
            ],
            'leave' => [
                'id' => $m->id, 'employee' => $who(), 'leave_type' => $m->type?->name,
                'start_date' => $m->start_date->toDateString(), 'end_date' => $m->end_date->toDateString(),
                'days' => $m->days, 'status' => $m->status, 'reason' => $m->reason,
            ],
        };
    }

    // ---------- export ----------

    private function flatRow(string $type, $m): array
    {
        $local = fn ($t) => $t?->copy()->setTimezone(self::TZ)->format('H:i') ?? '';
        $e = $m->employee ?? null;

        return match ($type) {
            'employees' => [$m->code, $m->name_km, $m->name_en, $m->gender, $m->phone ?? '',
                $m->department?->name ?? '', $m->position?->name ?? '', $m->branch?->name ?? '',
                $m->join_date?->toDateString() ?? '', $m->status],
            'attendance' => [$m->work_date->toDateString(), $e?->code ?? '', $e?->name_km ?? '', $e?->name_en ?? '',
                $e?->department?->name ?? '', $local($m->check_in_at), $local($m->check_out_at),
                $m->status, $m->adjust_reason ?? ''],
            'leave' => [$e?->code ?? '', $e?->name_km ?? '', $e?->name_en ?? '', $e?->department?->name ?? '',
                $m->type?->name ?? '', $m->start_date->toDateString(), $m->end_date->toDateString(),
                (float) $m->days, $m->status, $m->reason ?? ''],
        };
    }

    /** ការពារ formula injection ក្នុង Excel: ជំនួសអក្សរដំបូង = + - @ ដោយបន្ថែម ' */
    private function safe(mixed $v): mixed
    {
        if (is_string($v) && $v !== '' && in_array($v[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'".$v;
        }

        return $v;
    }

    private function export(string $type, $query, string $format, Request $request)
    {
        if ((clone $query)->reorder()->count() > self::EXPORT_LIMIT) {
            return $this->error(422, 'Too many rows (maximum '.self::EXPORT_LIMIT.'). Please narrow the filters.');
        }

        $name = $type.'_'.($request->filled('date_from') ? $request->date_from.'_'.$request->date_to : now(self::TZ)->toDateString());
        $headers = self::HEADERS[$type];
        $rows = $query->get()->map(fn ($m) => array_map(fn ($v) => $this->safe($v), $this->flatRow($type, $m)));

        if ($format === 'csv') {
            return response()->streamDownload(function () use ($headers, $rows) {
                $out = fopen('php://output', 'w');
                fwrite($out, "\xEF\xBB\xBF"); // UTF-8 BOM ដើម្បីឱ្យ Excel អានអក្សរខ្មែរបាន
                fputcsv($out, $headers, ',', '"', '');
                foreach ($rows as $row) {
                    fputcsv($out, $row, ',', '"', '');
                }
                fclose($out);
            }, $name.'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
        }

        if (! class_exists(\OpenSpout\Writer\XLSX\Writer::class)) {
            return $this->error(501, 'XLSX export needs the package: composer require openspout/openspout');
        }

        return response()->streamDownload(function () use ($headers, $rows) {
            $writer = new \OpenSpout\Writer\XLSX\Writer();
            $writer->openToFile('php://output');
            $writer->addRow(\OpenSpout\Common\Entity\Row::fromValues($headers));
            foreach ($rows as $row) {
                $writer->addRow(\OpenSpout\Common\Entity\Row::fromValues($row));
            }
            $writer->close();
        }, $name.'.xlsx', ['Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
    }
}