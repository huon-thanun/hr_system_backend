import { useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download, Paperclip, Pencil, Trash2, Upload, User } from 'lucide-react';
import { api, errorMessage, fieldErrors } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { downloadFile, useBlobUrl } from '../hooks/files';
import { useLookups } from '../hooks/useLookups';
import { Badge } from '../components/Badge';
import { useToast } from '../components/Toast';
import { Alert, Button, Card, IconButton, Modal, Spinner, inputCls } from '../components/ui';
import EmployeeForm from './employees/EmployeeForm';
import { CATEGORY, FIELD, GENDER, STATUS, dateTime, fileSize, money } from './employees/labels';

const Info = ({ label, children }) => (
    <div>
        <dt className="text-sm text-slate-500">{label}</dt>
        <dd className="mt-0.5 font-medium">{children || '—'}</dd>
    </div>
);

function DocumentsTab({ employeeId, manage }) {
    const qc = useQueryClient();
    const toast = useToast();
    const fileRef = useRef(null);
    const [category, setCategory] = useState('document');
    const [file, setFile] = useState(null);
    const [deleting, setDeleting] = useState(null);

    const { data: files = [], isLoading, error } = useQuery({
        queryKey: ['employees', 'documents', employeeId],
        queryFn: () => api.get(`/employees/${employeeId}/documents`).then((r) => r.data.data),
    });
    const refresh = () => qc.invalidateQueries({ queryKey: ['employees', 'documents', employeeId] });

    const upload = useMutation({
        mutationFn: (fd) => api.post('/files/upload', fd),
        onSuccess: () => { refresh(); toast('បានបញ្ចូលឯកសារ'); setFile(null); if (fileRef.current) fileRef.current.value = ''; },
        onError: (e) => toast(fieldErrors(e).file ?? errorMessage(e), 'error'),
    });
    const remove = useMutation({
        mutationFn: (f) => api.delete(`/files/${f.id}`),
        onSuccess: () => { refresh(); toast('បានលុបឯកសារ'); setDeleting(null); },
        onError: (e) => { toast(errorMessage(e), 'error'); setDeleting(null); },
    });

    const submit = (e) => {
        e.preventDefault();
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) { toast('ឯកសារត្រូវតូចជាង 5 MB', 'error'); return; }
        const fd = new FormData();
        fd.append('category', category);
        fd.append('employee_id', employeeId);
        fd.append('file', file);
        upload.mutate(fd);
    };

    return (
        <div className="space-y-4">
            {manage && (
                <form onSubmit={submit} className="flex flex-wrap items-end gap-3 rounded-lg bg-slate-50 p-4">
                    <label className="space-y-1 text-sm font-medium">ប្រភេទ
                        <select value={category} onChange={(e) => setCategory(e.target.value)} className={`${inputCls} !w-auto`}>
                            <option value="document">ឯកសារ (PDF/រូបភាព)</option>
                            <option value="photo">រូបថត (JPG/PNG)</option>
                        </select>
                    </label>
                    <label className="space-y-1 text-sm font-medium">ឯកសារ (≤ 5 MB)
                        <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setFile(e.target.files[0] ?? null)}
                            className="block text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-primary-soft file:px-3 file:py-2 file:text-primary-strong" />
                    </label>
                    <Button type="submit" icon={Upload} loading={upload.isPending} disabled={!file}>បញ្ចូល</Button>
                </form>
            )}

            {error && <Alert>{errorMessage(error)}</Alert>}
            {isLoading ? <Spinner /> : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-slate-500">
                            <tr>{['ប្រភេទ', 'ឈ្មោះឯកសារ', 'ទំហំ', 'កាលបរិច្ឆេទ', ''].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
                        </thead>
                        <tbody>
                            {files.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-400">គ្មានឯកសារ</td></tr>}
                            {files.map((f) => (
                                <tr key={f.id} className="border-t border-slate-100">
                                    <td className="px-4 py-3"><Badge tone="info">{CATEGORY[f.category] ?? f.category}</Badge></td>
                                    <td className="px-4 py-3"><Paperclip className="mr-1 inline size-4 text-slate-400" />{f.original_name}</td>
                                    <td className="px-4 py-3">{fileSize(f.size)}</td>
                                    <td className="px-4 py-3">{dateTime(f.created_at)}</td>
                                    <td className="px-4 py-2">
                                        <div className="flex justify-end gap-1">
                                            <IconButton icon={Download} label="ទាញយក" onClick={() => downloadFile(f).catch((e) => toast(errorMessage(e), 'error'))} />
                                            {manage && <IconButton icon={Trash2} label="លុប" tone="danger" onClick={() => setDeleting(f)} />}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {deleting && (
                <Modal title="បញ្ជាក់ការលុប" onClose={() => setDeleting(null)}>
                    <p className="text-sm text-slate-600">លុបឯកសារ <b>{deleting.original_name}</b> មែនទេ?</p>
                    <div className="mt-5 flex justify-end gap-2">
                        <Button variant="ghost" onClick={() => setDeleting(null)}>បោះបង់</Button>
                        <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate(deleting)}>លុប</Button>
                    </div>
                </Modal>
            )}
        </div>
    );
}

function HistoryTab({ employeeId, lookups }) {
    const { data: rows = [], isLoading, error } = useQuery({
        queryKey: ['employees', 'history', employeeId],
        queryFn: () => api.get(`/employees/${employeeId}/histories`).then((r) => r.data.data),
    });
    const people = useQuery({
        queryKey: ['employees', 'lookup'],
        queryFn: () => api.get('/employees', { params: { limit: 100, sort: 'code' } }).then((r) => r.data.data),
        staleTime: 60_000,
    });

    const byId = (list) => Object.fromEntries(list.map((x) => [String(x.id), x.name]));
    const maps = {
        branch_id: byId(lookups.branches), department_id: byId(lookups.departments),
        position_id: byId(lookups.positions), shift_id: byId(lookups.shifts),
        manager_id: Object.fromEntries((people.data ?? []).map((p) => [String(p.id), `${p.code} · ${p.name_km}`])),
    };

    const show = (field, v) => {
        if (v == null || v === '') return '—';
        if (field === 'status') return STATUS[v]?.label ?? v;
        if (field === 'gender') return GENDER[v] ?? v;
        if (field === 'base_salary') return money(v);
        return maps[field]?.[String(v)] ?? v;
    };

    if (isLoading) return <Spinner />;
    if (error) return <Alert>{errorMessage(error)}</Alert>;

    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-500">
                    <tr>{['កាលបរិច្ឆេទ', 'ទិន្នន័យ', 'តម្លៃចាស់', 'តម្លៃថ្មី', 'អ្នកកែ (id)', 'មូលហេតុ'].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
                </thead>
                <tbody>
                    {rows.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-400">មិនទាន់មានការកែប្រែ</td></tr>}
                    {rows.map((h) => (
                        <tr key={h.id} className="border-t border-slate-100">
                            <td className="px-4 py-3 whitespace-nowrap">{dateTime(h.changed_at)}</td>
                            <td className="px-4 py-3">{FIELD[h.field_name] ?? h.field_name}</td>
                            <td className="px-4 py-3 text-slate-500">{show(h.field_name, h.old_value)}</td>
                            <td className="px-4 py-3 font-medium">{show(h.field_name, h.new_value)}</td>
                            <td className="px-4 py-3">{h.changed_by ?? '—'}</td>
                            <td className="px-4 py-3">{h.reason ?? '—'}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export default function EmployeeDetailPage() {
    const { id } = useParams();
    const nav = useNavigate();
    const toast = useToast();
    const qc = useQueryClient();
    const { can } = useAuth();
    const lookups = useLookups();
    const [params, setParams] = useSearchParams();
    const [editing, setEditing] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const manage = can('employees.manage');

    const { data: e, isLoading, error } = useQuery({
        queryKey: ['employees', 'detail', id],
        queryFn: () => api.get(`/employees/${id}`).then((r) => r.data.data),
    });
    const docs = useQuery({
        queryKey: ['employees', 'documents', id],
        queryFn: () => api.get(`/employees/${id}/documents`).then((r) => r.data.data),
    });
    const photoUrl = useBlobUrl(docs.data?.find((f) => f.category === 'photo')?.id);

    const remove = useMutation({
        mutationFn: () => api.delete(`/employees/${id}`),
        onSuccess: () => { qc.invalidateQueries({ queryKey: ['employees'] }); toast('បានលុបបុគ្គលិក'); nav('/employees'); },
        onError: (err) => { toast(errorMessage(err), 'error'); setDeleting(false); },
    });

    const tabs = [
        { key: 'personal', label: 'ផ្ទាល់ខ្លួន' },
        { key: 'work', label: 'ការងារ' },
        { key: 'documents', label: 'ឯកសារ' },
        ...(manage ? [{ key: 'history', label: 'ប្រវត្តិ' }] : []),
    ];
    const active = tabs.find((t) => t.key === params.get('tab'))?.key ?? 'personal';

    if (isLoading) return <Spinner />;
    if (error) {
        return (
            <>
                <Button variant="ghost" icon={ArrowLeft} onClick={() => nav('/employees')}>ត្រឡប់ទៅបញ្ជី</Button>
                <div className="mt-4"><Alert>{error.response?.status === 404 ? 'រកមិនឃើញបុគ្គលិកនេះ' : errorMessage(error)}</Alert></div>
            </>
        );
    }

    const name = (list, v) => list.find((x) => x.id === v)?.name;

    return (
        <>
            <Button variant="ghost" icon={ArrowLeft} onClick={() => nav('/employees')} className="mb-4">ត្រឡប់ទៅបញ្ជី</Button>

            <Card className="mb-4">
                <div className="flex flex-wrap items-center gap-4">
                    <div className="grid size-20 place-items-center overflow-hidden rounded-full bg-slate-100 text-slate-400">
                        {photoUrl ? <img src={photoUrl} alt="" className="size-full object-cover" /> : <User className="size-9" />}
                    </div>
                    <div className="min-w-0 flex-1">
                        <h2 className="text-2xl font-semibold">{e.name_km}</h2>
                        <p className="text-slate-500">{e.name_en} · {e.code}</p>
                        <div className="mt-2"><Badge tone={STATUS[e.status]?.tone}>{STATUS[e.status]?.label ?? e.status}</Badge></div>
                    </div>
                    {manage && (
                        <div className="flex gap-2">
                            <Button variant="ghost" icon={Pencil} onClick={() => setEditing(true)}>កែប្រែ</Button>
                            <Button variant="danger" icon={Trash2} onClick={() => setDeleting(true)}>លុប</Button>
                        </div>
                    )}
                </div>
            </Card>

            <div className="mb-4 flex gap-2 border-b border-slate-200">
                {tabs.map((t) => (
                    <button key={t.key} onClick={() => setParams({ tab: t.key })}
                        className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition ${
                            active === t.key ? 'border-primary text-primary' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
                        {t.label}
                    </button>
                ))}
            </div>

            {active === 'personal' && (
                <Card>
                    <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        <Info label="លេខកូដ">{e.code}</Info>
                        <Info label="ឈ្មោះ (ខ្មែរ)">{e.name_km}</Info>
                        <Info label="ឈ្មោះ (អង់គ្លេស)">{e.name_en}</Info>
                        <Info label="ភេទ">{GENDER[e.gender]}</Info>
                        <Info label="ថ្ងៃកំណើត">{e.birth_date}</Info>
                        <Info label="ទូរស័ព្ទ">{e.phone}</Info>
                        <div className="sm:col-span-2 lg:col-span-3"><Info label="អាសយដ្ឋាន">{e.address}</Info></div>
                    </dl>
                </Card>
            )}

            {active === 'work' && (
                <Card>
                    <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        <Info label="ផ្នែក">{e.department?.name}</Info>
                        <Info label="មុខតំណែង">{e.position?.name}</Info>
                        <Info label="សាខា">{e.branch?.name}</Info>
                        <Info label="ម៉ោងធ្វើការ">{name(lookups.shifts, e.shift_id)}</Info>
                        <Info label="អ្នកគ្រប់គ្រង">{e.manager ? `${e.manager.code} · ${e.manager.name_km}` : null}</Info>
                        <Info label="ថ្ងៃចូលធ្វើការ">{e.join_date}</Info>
                        <Info label="ស្ថានភាព">{STATUS[e.status]?.label}</Info>
                        {e.base_salary !== undefined && <Info label="ប្រាក់ខែគោល">{money(e.base_salary)}</Info>}
                    </dl>
                </Card>
            )}

            {active === 'documents' && <Card><DocumentsTab employeeId={id} manage={manage} /></Card>}
            {active === 'history' && manage && <Card><HistoryTab employeeId={id} lookups={lookups} /></Card>}

            {editing && <EmployeeForm employee={e} onClose={() => setEditing(false)} onSaved={() => setEditing(false)} />}

            {deleting && (
                <Modal title="បញ្ជាក់ការលុប" onClose={() => setDeleting(false)}>
                    <p className="text-sm text-slate-600">
                        លុបបុគ្គលិក <b>{e.name_km} ({e.code})</b>? គណនីចូលប្រើរបស់គាត់នឹងត្រូវបិទ ហើយប្រវត្តិវត្តមាន និងប្រាក់ខែត្រូវបានរក្សាទុក។
                    </p>
                    <div className="mt-5 flex justify-end gap-2">
                        <Button variant="ghost" onClick={() => setDeleting(false)}>បោះបង់</Button>
                        <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>លុប</Button>
                    </div>
                </Modal>
            )}
        </>
    );
}