import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Ban, Check, Paperclip, X } from 'lucide-react';
import { api, errorMessage, fieldErrors } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { openFile } from '../../hooks/files';
import DataTable from '../../components/DataTable';
import { Badge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { Alert, Button, Field, IconButton, Modal, inputCls } from '../../components/ui';
import { PART, STATUS, WAITING } from './labels';

const NO_FILTERS = { status: '', date_from: '', date_to: '' };

const TEXT = {
    approve: { title: 'អនុម័តសំណើ', ok: 'អនុម័ត', done: 'បានអនុម័ត', variant: 'primary' },
    reject: { title: 'បដិសេធសំណើ', ok: 'បដិសេធ', done: 'បានបដិសេធ', variant: 'danger' },
    cancel: { title: 'លុបសំណើ', ok: 'លុបសំណើ', done: 'បានលុបសំណើ', variant: 'danger' },
};

function ActModal({ row, action, onClose }) {
    const qc = useQueryClient();
    const toast = useToast();
    const [comment, setComment] = useState('');
    const [error, setError] = useState('');
    const t = TEXT[action];

    const act = useMutation({
        mutationFn: () => api.patch(`/leave/requests/${row.id}`, { action, comment: comment.trim() || undefined }),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['leave-requests'] });
            qc.invalidateQueries({ queryKey: ['dashboard'] });
            qc.invalidateQueries({ queryKey: ['leave-balances'] });
            toast(t.done);
            onClose();
        },
        onError: (e) => setError(fieldErrors(e).comment ?? errorMessage(e)),
    });

    const submit = (e) => {
        e.preventDefault();
        if (action === 'reject' && !comment.trim()) { setError('ត្រូវបញ្ចូលមតិ នៅពេលបដិសេធ'); return; }
        setError('');
        act.mutate();
    };

    return (
        <Modal title={t.title} onClose={onClose}>
            <div className="mb-4 space-y-1 rounded-lg bg-page p-3 text-sm">
                <p><b>{row.employee?.name_km}</b> ({row.employee?.code})</p>
                <p className="text-app-muted">
                    {row.leave_type} · {row.start_date} → {row.end_date} · {Number(row.days)} ថ្ងៃ{PART[row.day_part]}
                </p>
                {row.reason && <p className="text-app-muted">មូលហេតុ៖ {row.reason}</p>}
            </div>

            <form onSubmit={submit} noValidate className="space-y-4">
                {error && <Alert>{error}</Alert>}
                {action !== 'cancel' && (
                    <Field label={action === 'reject' ? 'មតិ (ត្រូវតែបំពេញ)' : 'មតិ (ជម្រើស)'} required={action === 'reject'}>
                        <input value={comment} onChange={(e) => setComment(e.target.value)} maxLength={255} className={inputCls} autoFocus />
                    </Field>
                )}
                {action === 'cancel' && <p className="text-sm text-app-muted">សំណើនេះនឹងត្រូវលុប ហើយថ្ងៃដែលរង់ចាំនឹងត្រឡប់ទៅសមតុល្យវិញ។</p>}
                <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>បោះបង់</Button>
                    <Button type="submit" variant={t.variant} loading={act.isPending}>{t.ok}</Button>
                </div>
            </form>
        </Modal>
    );
}

export default function RequestsTab() {
    const { user } = useAuth();
    const toast = useToast();
    const [filters, setFilters] = useState(NO_FILTERS);
    const [acting, setActing] = useState(null);

    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''));
    const setF = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));

    const isMine = (r) => user.employee_id != null && r.employee?.id === user.employee_id;
    const canDecide = (r) => {
        if (!r.pending_with || isMine(r)) return false;
        const role = user.role.name;
        if (role === 'super_admin') return true;
        if (role === 'hr') return r.pending_with === 'hr';
        if (role === 'manager') return r.pending_with === 'manager' && r.employee?.manager_id === user.employee_id;
        return false;
    };

    const columns = [
        { key: 'employee', label: 'បុគ្គលិក', render: (r) => (
            <div><p className="font-medium">{r.employee?.name_km}</p><p className="text-xs text-app-muted">{r.employee?.code}</p></div>
        ) },
        { key: 'leave_type', label: 'ប្រភេទ', render: (r) => r.type?.name },
        { key: 'period', label: 'កាលបរិច្ឆេទ', render: (r) => (r.start_date === r.end_date ? r.start_date : `${r.start_date} → ${r.end_date}`) },
        { key: 'days', label: 'ថ្ងៃ', render: (r) => `${Number(r.days)}${PART[r.day_part]}` },
        { key: 'reason', label: 'មូលហេតុ', render: (r) => <span className="line-clamp-2 max-w-[14rem]">{r.reason || '—'}</span> },
        { key: 'status', label: 'ស្ថានភាព', render: (r) => (
            <div className="space-y-1">
                <Badge tone={STATUS[r.status]?.tone}>{STATUS[r.status]?.label ?? r.status}</Badge>
                {r.pending_with && <p className="text-xs text-app-muted">រង់ចាំ៖ {WAITING[r.pending_with]}</p>}
                {(r.hr_comment || r.manager_comment) && (
                    <p className="max-w-[14rem] text-xs text-app-muted">មតិ៖ {r.hr_comment || r.manager_comment}</p>
                )}
            </div>
        ) },
        { key: 'file', label: 'ឯកសារ', render: (r) => (r.file_id
            ? <IconButton icon={Paperclip} label="មើលឯកសារ" onClick={() => openFile(r.file_id).catch((e) => toast(errorMessage(e), 'error'))} />
            : '—') },
    ];

    return (
        <>
            <DataTable
                queryKey="leave-requests"
                url="/leave/requests"
                pageSizeKey="pagesize:leave-requests"
                columns={columns}
                params={params}
                filtersActive={Object.values(filters).some((v) => v !== '')}
                onReset={() => setFilters(NO_FILTERS)}
                filters={(
                    <>
                        <select value={filters.status} onChange={setF('status')} className={`${inputCls} !w-auto`}>
                            <option value="">ស្ថានភាពទាំងអស់</option>
                            {Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
                        </select>
                        <label className="flex items-center gap-2 text-sm text-app-muted">ពី
                            <input type="date" value={filters.date_from} onChange={setF('date_from')} className={`${inputCls} !w-auto`} />
                        </label>
                        <label className="flex items-center gap-2 text-sm text-app-muted">ដល់
                            <input type="date" value={filters.date_to} onChange={setF('date_to')} className={`${inputCls} !w-auto`} />
                        </label>
                    </>
                )}
                rowActions={(r) => (
                    <>
                        {canDecide(r) && (
                            <>
                                <IconButton icon={Check} label="អនុម័ត" onClick={() => setActing({ row: r, action: 'approve' })} />
                                <IconButton icon={X} label="បដិសេធ" tone="danger" onClick={() => setActing({ row: r, action: 'reject' })} />
                            </>
                        )}
                        {r.status === 'pending' && isMine(r) && (
                            <IconButton icon={Ban} label="លុបសំណើ" tone="danger" onClick={() => setActing({ row: r, action: 'cancel' })} />
                        )}
                    </>
                )}
            />

            {acting && (
                <ActModal row={{ ...acting.row, leave_type: acting.row.type?.name }} action={acting.action} onClose={() => setActing(null)} />
            )}
        </>
    );
}