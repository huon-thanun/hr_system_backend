<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Shift;
use DateTimeInterface;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class EmployeeImportController extends Controller
{
    private const MAX_ROWS = 1000;

    private const COLUMNS = [
        'code', 'name_km', 'name_en', 'gender', 'birth_date', 'phone', 'address', 'branch_code',
        'department_code', 'position_code', 'shift_name', 'manager_code', 'join_date', 'base_salary', 'status',
    ];

    private const REQUIRED = [
        'code', 'name_km', 'name_en', 'gender', 'branch_code', 'department_code',
        'position_code', 'shift_name', 'join_date', 'base_salary',
    ];

    private const GENDERS = [
        'male' => 'male', 'm' => 'male', 'ប្រុស' => 'male',
        'female' => 'female', 'f' => 'female', 'ស្រី' => 'female',
        'other' => 'other', 'ផ្សេងៗ' => 'other',
    ];

    private const STATUSES = ['active', 'probation', 'suspended', 'resigned'];

    public function template()
    {
        $branch = Branch::value('code') ?? 'HQ';
        $dept = Department::value('code') ?? 'IT';
        $pos = Position::value('code') ?? 'DEV';
        $shift = Shift::value('name') ?? 'Full-time';
        $today = now('Asia/Phnom_Penh');

        $rows = [
            // ទម្រង់ YYYY-MM-DD (ឆ្នាំ-ខែ-ថ្ងៃ)
            ['EMP100', 'សុខ ដារ៉ា', 'Sok Dara', 'male', 'YYYY-MM-DD', '012345678', 'ភ្នំពេញ',
                $branch, $dept, $pos, $shift, '', $today->format('Y-m-d'), '500', 'active'],
            // ទម្រង់ DD/MM/YYYY (ថ្ងៃ/ខែ/ឆ្នាំ)
            ['EMP101', 'ចាន់ វណ្ណា', 'Chan Vanna', 'female', 'DD/MM/YYYY', '098765432', 'សៀមរាប',
                $branch, $dept, $pos, $shift, 'EMP100', $today->format('d/m/Y'), '650', 'active'],
        ];

        $headers = array_map(fn ($c) => in_array($c, self::REQUIRED, true) ? '*'.$c : $c, self::COLUMNS);
        return response()->streamDownload(function () use ($rows, $headers) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, $headers, ',', '"', '');
            foreach ($rows as $row) {
                fputcsv($out, $row, ',', '"', '');
            }
            fclose($out);
        }, 'employee_import_template.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function import(Request $request)
    {
        $request->validate([
            'file' => ['required', 'file', 'max:2048', 'extensions:csv,xlsx'],
            'dry_run' => 'sometimes|boolean',
            'skip_invalid' => 'sometimes|boolean',
        ]);

        $file = $request->file('file');
        $ext = strtolower($file->getClientOriginalExtension());

        if ($ext === 'xlsx' && ! class_exists(\OpenSpout\Reader\XLSX\Reader::class)) {
            return $this->error(501, 'XLSX import needs the package: composer require openspout/openspout');
        }

        try {
            $raw = $ext === 'xlsx' ? $this->readXlsx($file->getRealPath()) : $this->readCsv($file->getRealPath());
            $lines = $this->table($raw);
        } catch (RuntimeException $e) {
            return $this->error(422, $e->getMessage());
        } catch (\Throwable $e) {
            report($e);

            return $this->error(422, 'មិនអាចអានឯកសារបានទេ។ សូមពិនិត្យថាជា .xlsx ឬ .csv ដែលត្រឹមត្រូវ។');
        }

        $results = $this->validateAll($lines);
        $valid = array_values(array_filter($results, fn ($r) => $r['valid']));
        $invalid = array_values(array_filter($results, fn ($r) => ! $r['valid']));

        $summary = [
            'total_rows' => count($results),
            'valid_rows' => count($valid),
            'invalid_rows' => count($invalid),
        ];
        $present = fn ($rows) => array_map(fn ($r) => [
            'line' => $r['line'], 'valid' => $r['valid'], 'errors' => $r['errors'], 'data' => $r['data'],
        ], $rows);

        if ($request->boolean('dry_run')) {
            return $this->success('Preview ready. Nothing was saved.', $summary + ['rows' => $present($results)]);
        }

        if ($invalid && ! $request->boolean('skip_invalid')) {
            return $this->error(422, count($invalid).' row(s) have errors. Fix them, or import only the valid rows.');
        }
        if (! $valid) {
            return $this->error(422, 'មិនមានជួរត្រឹមត្រូវសម្រាប់នាំចូលទេ។');
        }

        try {
            DB::transaction(function () use ($valid) {
                $created = [];

                foreach ($valid as $r) {
                    $created[mb_strtolower($r['data']['code'])] = Employee::create($r['clean'])->id;
                }

                foreach ($valid as $r) {
                    $manager = $r['manager_in_file'];
                    if ($manager !== null) {
                        Employee::whereKey($created[mb_strtolower($r['data']['code'])])
                            ->update(['manager_id' => $created[mb_strtolower($manager)]]);
                    }
                }
            });
        } catch (UniqueConstraintViolationException) {
            return $this->error(409, 'មានលេខកូដបុគ្គលិកត្រូវបានបង្កើតរួចហើយក្នុងពេលតែមួយ។ សូមព្យាយាមម្តងទៀត។');
        }

        return $this->success(count($valid).' employee(s) imported.', $summary + [
            'created' => count($valid),
            'rows' => $present($invalid),
        ], 201);
    }

    // ---------- reading ----------

    private function readCsv(string $path): array
    {
        $content = file_get_contents($path);
        if (! mb_check_encoding($content, 'UTF-8')) {
            throw new RuntimeException('ឯកសារមិនមែនជា UTF-8 ទេ។ សូមរក្សាទុកជា "CSV UTF-8" ពី Excel។');
        }

        $stream = fopen('php://temp', 'r+');
        fwrite($stream, preg_replace('/^\xEF\xBB\xBF/', '', $content));
        rewind($stream);

        $first = (string) fgets($stream);
        rewind($stream);
        $delimiter = substr_count($first, ';') > substr_count($first, ',') ? ';' : ',';

        $rows = [];
        $line = 0;
        while (($cells = fgetcsv($stream, 0, $delimiter, '"', '')) !== false) {
            $line++;
            $rows[$line] = $cells;
        }
        fclose($stream);

        return $rows;
    }

    private function readXlsx(string $path): array
    {
        $reader = new \OpenSpout\Reader\XLSX\Reader();
        $reader->open($path);
        $rows = [];

        foreach ($reader->getSheetIterator() as $sheet) {
            foreach ($sheet->getRowIterator() as $index => $row) {
                $rows[$index] = $row->toArray();
            }
            break; // ទំព័រទី ១ តែប៉ុណ្ណោះ
        }
        $reader->close();

        return $rows;
    }

    /** @return list<array{line:int, cells:array<string,string>}> */
    private function table(array $raw): array
    {
        $header = null;
        $lines = [];

        foreach ($raw as $line => $cells) {
            $cells = array_map(fn ($c) => $this->str($c), $cells);
            if (implode('', $cells) === '') {
                continue;
            }

            if ($header === null) {
                $header = array_map(fn ($h) => strtolower(preg_replace('/\s+/', '_', $h)), $cells);
                continue;
            }

            $row = [];
            foreach ($header as $i => $h) {
                if ($h !== '') {
                    $row[$h] = $cells[$i] ?? '';
                }
            }
            $lines[] = ['line' => (int) $line, 'cells' => $row];
        }

        if ($header === null) {
            throw new RuntimeException('ឯកសារទទេ។');
        }
        if ($missing = array_diff(self::REQUIRED, $header)) {
            throw new RuntimeException('ខ្វះជួរឈរ៖ '.implode(', ', $missing).'។ សូមទាញយកគំរូ (template)។');
        }
        if (! $lines) {
            throw new RuntimeException('មិនមានទិន្នន័យបុគ្គលិកក្នុងឯកសារទេ។');
        }
        if (count($lines) > self::MAX_ROWS) {
            throw new RuntimeException('ឯកសារមានជួរច្រើនពេក (អតិបរមា '.self::MAX_ROWS.' ជួរ)។');
        }

        return $lines;
    }

    private function str(mixed $v): string
    {
        if ($v === null) {
            return '';
        }
        if ($v instanceof DateTimeInterface) {
            return $v->format('Y-m-d');
        }
        if (is_bool($v)) {
            return $v ? '1' : '0';
        }
        if (is_float($v) || is_int($v)) {
            $s = is_float($v) && floor($v) == $v && abs($v) < 1e15
                ? (string) (int) $v
                : rtrim(rtrim(number_format($v, 10, '.', ''), '0'), '.');
        } else {
            $s = (string) $v;
        }

        return preg_replace('/^[\s\x{00A0}\x{200B}]+|[\s\x{00A0}\x{200B}]+$/u', '', $s);
    }

    // ---------- validation ----------

    private function lookup($query, string $column): array
    {
        return $query->get(['id', $column])
            ->mapWithKeys(fn ($m) => [mb_strtolower($m->{$column}) => $m->id])->all();
    }

    private function validateAll(array $lines): array
    {
        $lower = fn ($map) => collect($map)->mapWithKeys(fn ($id, $code) => [mb_strtolower($code) => $id])->all();

        $ctx = [
            'branches' => $this->lookup(Branch::query(), 'code'),
            'departments' => $this->lookup(Department::query(), 'code'),
            'positions' => $this->lookup(Position::query(), 'code'),
            'shifts' => $this->lookup(Shift::query(), 'name'),
            'existing' => $lower(Employee::withTrashed()->pluck('id', 'code')),
            'managers' => $lower(Employee::pluck('id', 'code')),
            'fileCodes' => collect($lines)->map(fn ($l) => mb_strtolower($l['cells']['code'] ?? ''))->countBy()->all(),
        ];

        $results = [];
        foreach ($lines as $l) {
            $results[] = $this->validateRow($l['line'], $l['cells'], $ctx);
        }

        // អ្នកគ្រប់គ្រងដែលស្ថិតក្នុងឯកសារ ត្រូវតែជាជួរត្រឹមត្រូវ ហើយមិនឱ្យជាវង់ពីរនាក់
        $byCode = [];
        foreach ($results as $i => $r) {
            if ($r['data']['code'] !== '') {
                $byCode[mb_strtolower($r['data']['code'])] = $i;
            }
        }
        foreach ($results as $i => &$r) {
            $m = $r['manager_in_file'];
            if ($m === null) {
                continue;
            }
            $j = $byCode[mb_strtolower($m)] ?? null;

            if ($j === null || ! $results[$j]['valid']) {
                $this->fail($r, 'manager_code', "អ្នកគ្រប់គ្រង «{$m}» ក្នុងឯកសារមានកំហុស ឬមិនត្រូវបាននាំចូល");
            } elseif (mb_strtolower($results[$j]['manager_in_file'] ?? '') === mb_strtolower($r['data']['code'])) {
                $this->fail($r, 'manager_code', 'អ្នកគ្រប់គ្រងផ្សេងគ្នាធ្វើជាអ្នកគ្រប់គ្រងគ្នាទៅវិញទៅមក');
            }
        }
        unset($r);

        return $results;
    }

    private function fail(array &$row, string $field, string $message): void
    {
        $row['errors'][$field] = $message;
        $row['valid'] = false;
    }

    private function validateRow(int $line, array $c, array $ctx): array
    {
        $g = fn ($k) => $c[$k] ?? '';
        $err = [];
        $phone = $this->phone($g('phone'));

        $code = $g('code');
        $key = mb_strtolower($code);
        if ($code === '') {
            $err['code'] = 'ត្រូវតែបំពេញ';
        } elseif (mb_strlen($code) > 30) {
            $err['code'] = 'វែងជាង ៣០ តួអក្សរ';
        } elseif (isset($ctx['existing'][$key])) {
            $err['code'] = 'លេខកូដនេះមានរួចហើយ';
        } elseif (($ctx['fileCodes'][$key] ?? 0) > 1) {
            $err['code'] = 'លេខកូដស្ទួនក្នុងឯកសារ';
        }

        foreach (['name_km', 'name_en'] as $f) {
            if ($g($f) === '') {
                $err[$f] = 'ត្រូវតែបំពេញ';
            } elseif (mb_strlen($g($f)) > 150) {
                $err[$f] = 'វែងជាង ១៥០ តួអក្សរ';
            }
        }

        $gender = self::GENDERS[mb_strtolower($g('gender'))] ?? null;
        if ($g('gender') === '') {
            $err['gender'] = 'ត្រូវតែបំពេញ';
        } elseif ($gender === null) {
            $err['gender'] = 'ប្រើ male, female ឬ other (ប្រុស/ស្រី)';
        }

        $birth = $this->date($g('birth_date'), 'birth_date', $err, false);
        if ($birth && $birth >= now('Asia/Phnom_Penh')->toDateString()) {
            $err['birth_date'] = 'ត្រូវមុនថ្ងៃនេះ';
        }
        $join = $this->date($g('join_date'), 'join_date', $err, true);

        if (mb_strlen($phone) > 30) {
            $err['phone'] = 'វែងជាង ៣០ តួអក្សរ';
        }

        $ids = [];
        foreach ([
            'branch_code' => ['branches', 'សាខា'],
            'department_code' => ['departments', 'ផ្នែក'],
            'position_code' => ['positions', 'មុខតំណែង'],
            'shift_name' => ['shifts', 'ម៉ោងធ្វើការ'],
        ] as $f => [$map, $label]) {
            if ($g($f) === '') {
                $err[$f] = 'ត្រូវតែបំពេញ';
            } elseif (! isset($ctx[$map][mb_strtolower($g($f))])) {
                $err[$f] = "រកមិនឃើញ{$label} «{$g($f)}»";
            } else {
                $ids[$f] = $ctx[$map][mb_strtolower($g($f))];
            }
        }

        $salaryRaw = str_replace([',', ' '], '', $g('base_salary'));
        if ($g('base_salary') === '') {
            $err['base_salary'] = 'ត្រូវតែបំពេញ';
        } elseif (! is_numeric($salaryRaw) || (float) $salaryRaw < 0 || (float) $salaryRaw > 9999999999) {
            $err['base_salary'] = 'ត្រូវជាលេខដែលមិនអវិជ្ជមាន';
        }

        $status = $g('status') === '' ? 'active' : strtolower($g('status'));
        if (! in_array($status, self::STATUSES, true)) {
            $err['status'] = 'ប្រើ active, probation, suspended ឬ resigned';
        }

        $managerId = null;
        $managerInFile = null;
        $mCode = $g('manager_code');
        if ($mCode !== '') {
            $mKey = mb_strtolower($mCode);
            if ($mKey === $key) {
                $err['manager_code'] = 'មិនអាចជាអ្នកគ្រប់គ្រងខ្លួនឯង';
            } elseif (isset($ctx['managers'][$mKey])) {
                $managerId = $ctx['managers'][$mKey];
            } elseif (($ctx['fileCodes'][$mKey] ?? 0) >= 1) {
                $managerInFile = $mCode;
            } else {
                $err['manager_code'] = "រកមិនឃើញអ្នកគ្រប់គ្រង «{$mCode}»";
            }
        }

        return [
            'line' => $line,
            'valid' => ! $err,
            'errors' => $err,
            'manager_in_file' => $managerInFile,
            'data' => [
                'code' => $code, 'name_km' => $g('name_km'), 'name_en' => $g('name_en'), 'gender' => $gender ?? $g('gender'),
                'birth_date' => $birth ?? $g('birth_date'), 'phone' => $phone,
                'branch_code' => $g('branch_code'), 'department_code' => $g('department_code'),
                'position_code' => $g('position_code'), 'shift_name' => $g('shift_name'),
                'manager_code' => $mCode, 'join_date' => $join ?? $g('join_date'),
                'base_salary' => $g('base_salary'), 'status' => $status,
            ],
            'clean' => [
                'code' => $code, 'name_km' => $g('name_km'), 'name_en' => $g('name_en'), 'gender' => $gender,
                'birth_date' => $birth, 'phone' => $phone ?: null, 'address' => $g('address') ?: null,
                'branch_id' => $ids['branch_code'] ?? null, 'department_id' => $ids['department_code'] ?? null,
                'position_id' => $ids['position_code'] ?? null, 'shift_id' => $ids['shift_name'] ?? null,
                'manager_id' => $managerId, 'join_date' => $join, 'base_salary' => (float) $salaryRaw, 'status' => $status,
            ],
        ];
    }

    private function phone(string $v): string
    {
        $digits = preg_replace('/[\s\-.()]/', '', $v);

        if (preg_match('/^[1-9]\d{7,8}$/', $digits)) {
            return '0'.$digits;
        }

        return $v;
    }

    private function date(string $v, string $field, array &$err, bool $required): ?string
    {
        if ($v === '') {
            if ($required) {
                $err[$field] = 'ត្រូវតែបំពេញ';
            }

            return null;
        }

        if (preg_match('/^(\d{4})-(\d{1,2})-(\d{1,2})$/', $v, $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1])) {
            return sprintf('%04d-%02d-%02d', $m[1], $m[2], $m[3]);
        }
        if (preg_match('/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/', $v, $m) && checkdate((int) $m[2], (int) $m[1], (int) $m[3])) {
            return sprintf('%04d-%02d-%02d', $m[3], $m[2], $m[1]);
        }

        $err[$field] = 'ទម្រង់កាលបរិច្ឆេទមិនត្រឹមត្រូវ (ប្រើ YYYY-MM-DD ឬ ថ្ងៃ/ខែ/ឆ្នាំ)';

        return null;
    }
}