import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage, fieldErrors } from '../../api/client';
import { useToast } from '../../components/Toast';
import { Alert, Button, Field, Modal, inputCls } from '../../components/ui';
import { STATUS, timeOf } from './labels';

export default function AdjustAttendanceModal({ row, onClose }) {
    const qc = useQueryClient();
    const toast = useToast();
    const orig = { in: timeOf(row.check_in_at), out: timeOf(row.check_out_at) };
    const [v, setV] = useState({ in: orig.in, out: orig.out, status: row.status, reason: '' });
    const [errors, setErrors] = useState({});
    const [error, setError] = useState('');
    const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));

    const save = useMutation({
        mutationFn: (body) => api.patch(`/attendance/${row.id}`, body),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['attendance'] });
            toast('បានកែតម្រូវវត្តមាន');
            onClose();
        },
        onError: (e) => { setErrors(fieldErrors(e)); setError(errorMessage(e)); },
    });

    const submit = (e) => {
        e.preventDefault();
        setErrors({}); setError('');
        if (!v.reason.trim()) { setErrors({ reason: 'ត្រូវតែបំពេញមូលហេតុ' }); return; }

        const at = (t) => (t ? `${row.work_date}T${t}:00+07:00` : null);
        const body = { reason: v.reason.trim() };
        if (v.in !== orig.in) body.check_in_at = at(v.in);
        if (v.out !== orig.out) body.check_out_at = at(v.out);
        if (v.status !== row.status) body.status = v.status;

        if (Object.keys(body).length === 1) { setError('មិនមានអ្វីផ្លាស់ប្តូរទេ'); return; }
        save.mutate(body);
    };

    return (
        <Modal title="កែតម្រូវវត្តមាន" onClose={onClose}>
            <p className="mb-4 text-sm text-slate-600">
                <b>{row.employee?.name_km}</b> ({row.employee?.code}) · {row.work_date}
            </p>

            <form onSubmit={submit} noValidate className="space-y-4">
                {error && <Alert>{error}</Alert>}

                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="ម៉ោងចូល" error={errors.check_in_at}>
                        <input type="time" value={v.in} onChange={set('in')} className={inputCls} />
                    </Field>
                    <Field label="ម៉ោងចេញ" error={errors.check_out_at}>
                        <input type="time" value={v.out} onChange={set('out')} className={inputCls} />
                    </Field>
                </div>

                <Field label="ស្ថានភាព" error={errors.status}>
                    <select value={v.status} onChange={set('status')} className={inputCls}>
                        {Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
                    </select>
                </Field>

                <p className="-mt-2 text-xs text-slate-500">
                    ការប្តូរម៉ោងមិនគណនាស្ថានភាព (ធម្មតា/យឺត) ឡើងវិញដោយស្វ័យប្រវត្តិទេ សូមជ្រើសស្ថានភាពឱ្យត្រូវ។
                </p>

                <Field label="មូលហេតុកែតម្រូវ" required error={errors.reason}>
                    <input value={v.reason} onChange={set('reason')} maxLength={255} className={inputCls} />
                </Field>

                <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="ghost" onClick={onClose}>បោះបង់</Button>
                    <Button type="submit" loading={save.isPending}>រក្សាទុក</Button>
                </div>
            </form>
        </Modal>
    );
}