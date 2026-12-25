import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, FileSpreadsheet, XCircle } from 'lucide-react';
import { api, errorMessage, fieldErrors } from '../../api/client';
import { downloadFrom } from '../../hooks/files';
import { Badge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { Alert, Button, Modal } from '../../components/ui';

const FIELD = {
    code: 'លេខកូដ', name_km: 'ឈ្មោះខ្មែរ', name_en: 'ឈ្មោះអង់គ្លេស', gender: 'ភេទ', birth_date: 'ថ្ងៃកំណើត',
    phone: 'ទូរស័ព្ទ', branch_code: 'សាខា', department_code: 'ផ្នែក', position_code: 'មុខតំណែង',
    shift_name: 'ម៉ោងធ្វើការ', manager_code: 'អ្នកគ្រប់គ្រង', join_date: 'ថ្ងៃចូលធ្វើការ',
    base_salary: 'ប្រាក់ខែ', status: 'ស្ថានភាព',
};

function RowsTable({ rows, showStatus }) {
    return (
        <div className="max-h-72 overflow-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-slate-50 text-slate-500">
                    <tr>
                        <th className="px-3 py-2 font-medium">ជួរ</th>
                        <th className="px-3 py-2 font-medium">លេខកូដ</th>
                        <th className="px-3 py-2 font-medium">ឈ្មោះ</th>
                        <th className="px-3 py-2 font-medium">ផ្នែក</th>
                        <th className="px-3 py-2 font-medium">ទូរស័ព្ទ</th>
                        <th className="px-3 py-2 font-medium">{showStatus ? 'លទ្ធផល' : 'កំហុស'}</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((r) => (
                        <tr key={r.line} className="border-t border-slate-100 align-top">
                            <td className="px-3 py-2">{r.line}</td>
                            <td className="px-3 py-2">{r.data.code || '—'}</td>
                            <td className="px-3 py-2">{r.data.name_km || r.data.name_en || '—'}</td>
                            <td className="px-3 py-2">{r.data.department_code || '—'}</td>
                            <td className="px-3 py-2">{r.data.phone || '—'}</td>
                            <td className="px-3 py-2">
                                {r.valid ? (
                                    <span className="inline-flex items-center gap-1 text-emerald-600"><CheckCircle2 className="size-4" /> ត្រឹមត្រូវ</span>
                                ) : (
                                    <ul className="space-y-0.5 text-rose-600">
                                        {Object.entries(r.errors).map(([k, m]) => (
                                            <li key={k} className="flex gap-1"><XCircle className="mt-0.5 size-3.5 shrink-0" /><span><b>{FIELD[k] ?? k}៖</b> {m}</span></li>
                                        ))}
                                    </ul>
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export default function ImportEmployeesModal({ onClose }) {
    const qc = useQueryClient();
    const toast = useToast();
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState(null);
    const [result, setResult] = useState(null);
    const [error, setError] = useState('');

    const send = (dry) => {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('dry_run', dry ? '1' : '0');
        fd.append('skip_invalid', '1');
        return api.post('/employees/import', fd).then((r) => r.data.data);
    };
    const fail = (e) => setError(fieldErrors(e).file ?? errorMessage(e));

    const check = useMutation({
        mutationFn: () => send(true),
        onMutate: () => { setError(''); setPreview(null); },
        onSuccess: setPreview,
        onError: fail,
    });
    const commit = useMutation({
        mutationFn: () => send(false),
        onMutate: () => setError(''),
        onSuccess: (data) => {
            qc.invalidateQueries({ queryKey: ['employees'] });
            toast(`បាននាំចូល ${data.created} នាក់`);
            setResult(data);
        },
        onError: fail,
    });

    const pick = (e) => { setFile(e.target.files[0] ?? null); setPreview(null); setResult(null); setError(''); };

    return (
        <Modal wide title="នាំចូលបុគ្គលិកពី Excel / CSV" onClose={onClose}>
            <div className="space-y-4">
                {error && <Alert>{error}</Alert>}

                {!result && (
                    <>
                        <div className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                            <p>ឯកសារ <b>.xlsx</b> ឬ <b>.csv (UTF-8)</b> ទំហំ ≤ 2 MB, ≤ 1000 ជួរ។ ជួរទី ១ ជាក្បាលជួរ។</p>
                            <p className="mt-1">សាខា ផ្នែក មុខតំណែង ប្រើ <b>កូដ</b>; ម៉ោងធ្វើការប្រើ <b>ឈ្មោះ</b>; អ្នកគ្រប់គ្រងប្រើ <b>លេខកូដបុគ្គលិក</b>។</p>
                            <p className="mt-1">ក្បាលជួរដែលមាន <b>*</b> នៅខាងមុខ (ឧ. <code>*code</code>) <b>ត្រូវតែបំពេញ</b>។ ជួរដែលគ្មាន * ជាជម្រើស។</p>
                            <Button variant="ghost" icon={Download} className="mt-3"
                                onClick={() => downloadFrom('/employees/import/template', 'employee_import_template.csv').catch((e) => toast(errorMessage(e), 'error'))}>
                                ទាញយកឯកសារគំរូ
                            </Button>
                        </div>

                        <label className="block space-y-1.5 text-sm font-medium">ឯកសារ
                            <input type="file" accept=".csv,.xlsx" onChange={pick}
                                className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-primary-soft file:px-3 file:py-2 file:text-primary-strong" />
                        </label>

                        <div className="flex justify-end">
                            <Button icon={FileSpreadsheet} disabled={!file} loading={check.isPending} onClick={() => check.mutate()}>
                                ពិនិត្យជាមុន
                            </Button>
                        </div>
                    </>
                )}

                {preview && !result && (
                    <>
                        <div className="flex flex-wrap gap-2 text-sm">
                            <Badge>សរុប {preview.total_rows} ជួរ</Badge>
                            <Badge tone="good">ត្រឹមត្រូវ {preview.valid_rows}</Badge>
                            <Badge tone={preview.invalid_rows ? 'bad' : 'default'}>មានកំហុស {preview.invalid_rows}</Badge>
                        </div>
                        <RowsTable rows={preview.rows} showStatus />
                        <div className="flex justify-end gap-2">
                            <Button variant="ghost" onClick={onClose}>បោះបង់</Button>
                            <Button disabled={preview.valid_rows === 0} loading={commit.isPending} onClick={() => commit.mutate()}>
                                {preview.invalid_rows ? `នាំចូលតែជួរត្រឹមត្រូវ (${preview.valid_rows})` : `នាំចូល (${preview.valid_rows})`}
                            </Button>
                        </div>
                    </>
                )}

                {result && (
                    <>
                        <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-4 text-emerald-700">
                            <CheckCircle2 className="size-5" /> បាននាំចូល <b>{result.created}</b> នាក់
                            {result.invalid_rows > 0 && <span>· រំលង {result.invalid_rows} ជួរដែលមានកំហុស</span>}
                        </div>
                        {result.rows.length > 0 && (
                            <>
                                <p className="text-sm text-slate-600">ជួរខាងក្រោមមិនត្រូវបាននាំចូលទេ។ សូមកែក្នុងឯកសារ រួចនាំចូលម្តងទៀត៖</p>
                                <RowsTable rows={result.rows} />
                            </>
                        )}
                        <div className="flex justify-end"><Button onClick={onClose}>បិទ</Button></div>
                    </>
                )}
            </div>
        </Modal>
    );
}