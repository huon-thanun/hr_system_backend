import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, UserSearch } from 'lucide-react';
import { api, errorMessage, fieldErrors } from '../../api/client';
import { useToast } from '../../components/Toast';
import { Alert, Button, Card, Field, IconButton, Modal, Spinner, inputCls } from '../../components/ui';
import { personLabel } from '../employees/labels';

const YEAR = new Date().getFullYear();

function AdjustModal({ employeeId, row, onClose }) {
    const qc = useQueryClient();
    const toast = useToast();
    const [entitled, setEntitled] = useState(String(row.entitled));
    const [reason, setReason] = useState('');
    const [errors, setErrors] = useState({});
    const [error, setError] = useState('');
    const min = row.is_paid ? row.used + row.pending : 0;

    const save = useMutation({
        mutationFn: () => api.put('/leave/balances', {
            employee_id: Number(employeeId), leave_type_id: row.leave_type_id, year: row.year,
            entitled: Number(entitled), reason: reason.trim(),
        }),
        onSuccess: () => { qc.invalidateQueries({ queryKey: ['leave-balances'] }); toast('បានកែសមតុល្យ'); onClose(); },
        onError: (e) => { setErrors(fieldErrors(e)); setError(errorMessage(e)); },
    });

    const submit = (e) => {
        e.preventDefault();
        const miss = {};
        if (entitled === '' || Number.isNaN(Number(entitled))) miss.entitled = 'ត្រូវតែបំពេញជាលេខ';
        if (!reason.trim()) miss.reason = 'ត្រូវតែបំពេញមូលហេតុ';
        setErrors(miss); setError('');
        if (Object.keys(miss).length) return;
        save.mutate();
    };

    return (
        <Modal title={`កែសមតុល្យ៖ ${row.name} (${row.year})`} onClose={onClose}>
            <form onSubmit={submit} noValidate className="space-y-4">
                {error && <Alert>{error}</Alert>}
                <p className="text-sm text-app-muted">
                    បានប្រើ {row.used} ថ្ងៃ · រង់ចាំ {row.pending} ថ្ងៃ{row.is_paid && ` · ចំនួនទាបបំផុតដែលអាចដាក់បាន ${min}`}
                </p>
                <Field label="ចំនួនថ្ងៃដែលមាន (ជំហាន ០.៥)" required error={errors.entitled}>
                    <input type="number" step="0.5" min={min} max="365" value={entitled}
                        onChange={(e) => setEntitled(e.target.value)} className={inputCls} />
                </Field>
                <Field label="មូលហេតុ" required error={errors.reason}>
                    <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} className={inputCls} />
                </Field>
                <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>បោះបង់</Button>
                    <Button type="submit" loading={save.isPending}>រក្សាទុក</Button>
                </div>
            </form>
        </Modal>
    );
}

export default function BalancesTab() {
    const [employeeId, setEmployeeId] = useState('');
    const [year, setYear] = useState(YEAR);
    const [editing, setEditing] = useState(null);

    const people = useQuery({
        queryKey: ['employees', 'lookup'],
        queryFn: () => api.get('/employees', { params: { limit: 100, sort: 'code' } }).then((r) => r.data.data),
        staleTime: 60_000,
    });
    const { data, isLoading, error } = useQuery({
        queryKey: ['leave-balances', employeeId, year],
        queryFn: () => api.get('/leave/balances', { params: { employee_id: employeeId, year } }).then((r) => r.data.data),
        enabled: Boolean(employeeId),
    });

    return (
        <Card>
            <div className="mb-4 flex flex-wrap items-end gap-3">
                <label className="space-y-1 text-sm font-medium">បុគ្គលិក
                    <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className={`${inputCls} !w-auto min-w-64`}>
                        <option value="">— ជ្រើសរើសបុគ្គលិក —</option>
                        {(people.data ?? []).map((p) => <option key={p.id} value={p.id}>{personLabel(p)}</option>)}
                    </select>
                </label>
                <label className="space-y-1 text-sm font-medium">ឆ្នាំ
                    <select value={year} onChange={(e) => setYear(Number(e.target.value))} className={`${inputCls} !w-auto`}>
                        {[YEAR - 1, YEAR, YEAR + 1].map((y) => <option key={y} value={y}>{y}</option>)}
                    </select>
                </label>
            </div>

            {!employeeId && (
                <div className="py-10 text-center text-app-muted">
                    <UserSearch className="mx-auto mb-2 size-8" /> សូមជ្រើសរើសបុគ្គលិកដើម្បីមើលសមតុល្យ
                </div>
            )}
            {isLoading && <Spinner />}
            {error && <Alert>{errorMessage(error)}</Alert>}

            {data && (
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-page text-app-muted">
                            <tr>{['ប្រភេទច្បាប់', 'មាន (ថ្ងៃ)', 'បានប្រើ', 'រង់ចាំ', 'នៅសល់', ''].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
                        </thead>
                        <tbody>
                            {data.map((b) => (
                                <tr key={b.leave_type_id} className="border-t border-app-border">
                                    <td className="px-4 py-3 font-medium">{b.name}</td>
                                    <td className="px-4 py-3">{b.is_paid ? b.entitled : '—'}</td>
                                    <td className="px-4 py-3">{b.used}</td>
                                    <td className="px-4 py-3">{b.pending}</td>
                                    <td className="px-4 py-3 font-semibold">{b.remaining ?? 'គ្មានដែនកំណត់'}</td>
                                    <td className="px-4 py-2 text-right">
                                        {b.is_paid && <IconButton icon={Pencil} label="កែសមតុល្យ" onClick={() => setEditing(b)} />}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {editing && <AdjustModal employeeId={employeeId} row={editing} onClose={() => setEditing(null)} />}
        </Card>
    );
}