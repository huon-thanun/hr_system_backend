import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api, errorMessage, fieldErrors } from '../api/client';
import DataTable from './DataTable';
import { useToast } from './Toast';
import { Alert, Button, Field, IconButton, Modal, inputCls } from './ui';

const isEmpty = (v) => v === '' || v == null || (Array.isArray(v) && v.length === 0);

function FieldInput({ f, value, onChange }) {

    if (f.type === 'select') {
        return (
            <select value={value} onChange={(e) => onChange(e.target.value)} className={inputCls}>
                {f.options.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
        );
    }

    if (f.type === 'weekdays') {
        return (
            <div className="flex flex-wrap gap-2">
                {f.days.map(([n, label]) => {
                    const on = value.includes(n);
                    return (
                        <button type="button" key={n}
                            onClick={() => onChange(on ? value.filter((x) => x !== n) : [...value, n].sort())}
                            className={`size-10 rounded-lg border text-sm font-medium transition ${on ? 'border-primary bg-primary text-white' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}`}>
                            {label}
                        </button>
                    );
                })}
            </div>
        );
    }
    return (
        <input type={f.type} value={value} onChange={(e) => onChange(e.target.value)}
            maxLength={f.maxLength} step={f.step} min={f.min} max={f.max} className={inputCls} />
    );
}

export default function ResourceCrud({ cfg }) {
    const qc = useQueryClient();
    const toast = useToast();
    const [form, setForm] = useState(null);       // { row, values }
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState('');
    const [deleting, setDeleting] = useState(null);

    const open = (row = null) => {
        setErrors({}); setFormError('');
        setForm({ row, values: row ? cfg.toForm(row) : cfg.defaults() });
    };
    const close = () => setForm(null);

    const errorFor = (name) => errors[name] ?? Object.entries(errors).find(([k]) => k.startsWith(`${name}.`))?.[1];
    const otherErrors = Object.entries(errors).filter(([k]) => !cfg.fields.some((f) => k === f.name || k.startsWith(`${f.name}.`)));

    const save = useMutation({
        mutationFn: (payload) => (form.row
            ? api.put(`/${cfg.path}/${form.row.id}`, payload)
            : api.post(`/${cfg.path}`, payload)),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: [cfg.path] });
            toast(form.row ? 'បានកែប្រែរួចរាល់' : 'បានបង្កើតរួចរាល់');
            close();
        },
        onError: (e) => { setErrors(fieldErrors(e)); setFormError(errorMessage(e)); },
    });

    const remove = useMutation({
        mutationFn: (row) => api.delete(`/${cfg.path}/${row.id}`),
        onSuccess: () => { qc.invalidateQueries({ queryKey: [cfg.path] }); toast('បានលុបរួចរាល់'); setDeleting(null); },
        onError: (e) => { toast(errorMessage(e), 'error'); setDeleting(null); },
    });

    const submit = (e) => {
        e.preventDefault();
        const missing = {};
        cfg.fields.forEach((f) => { if (f.required && isEmpty(form.values[f.name])) missing[f.name] = 'ត្រូវតែបំពេញ'; });
        setFormError('');
        if (Object.keys(missing).length) return setErrors(missing);
        setErrors({});
        save.mutate(cfg.toPayload(form.values, form.row));
    };

    return (
        <>
            <DataTable
                queryKey={cfg.path}
                url={`/${cfg.path}`}
                pageSizeKey={`pagesize:${cfg.path}`}
                sortOptions={cfg.sortOptions}
                defaultSort={cfg.defaultSort}
                columns={cfg.columns}
                toolbar={<Button icon={Plus} onClick={() => open()}>{cfg.createLabel}</Button>}
                rowActions={(row) => (
                    <>
                        <IconButton icon={Pencil} label="កែប្រែ" onClick={() => open(row)} />
                        <IconButton icon={Trash2} label="លុប" tone="danger" onClick={() => setDeleting(row)} />
                    </>
                )}
            />

            {form && (
                <Modal title={form.row ? `កែប្រែ${cfg.label}` : cfg.createLabel} onClose={close}>
                    <form onSubmit={submit} noValidate className="space-y-4">
                        {(formError || otherErrors.length > 0) && (
                            <Alert>
                                {formError}
                                {otherErrors.map(([k, v]) => <span key={k} className="block">{v}</span>)}
                            </Alert>
                        )}
                        {cfg.fields.map((f) => (
                            <Field key={f.name} label={f.label} required={f.required} error={errorFor(f.name)}>
                                <FieldInput f={f} value={form.values[f.name]}
                                    onChange={(v) => setForm((s) => ({ ...s, values: { ...s.values, [f.name]: v } }))} />
                            </Field>
                        ))}
                        <div className="flex justify-end gap-2 pt-2">
                            <Button type="button" variant="ghost" onClick={close}>បោះបង់</Button>
                            <Button type="submit" loading={save.isPending}>រក្សាទុក</Button>
                        </div>
                    </form>
                </Modal>
            )}

            {deleting && (
                <Modal title="បញ្ជាក់ការលុប" onClose={() => setDeleting(null)}>
                    <p className="text-sm text-slate-600">
                        តើអ្នកពិតជាចង់លុប <b>{deleting.name}</b> មែនទេ? សកម្មភាពនេះមិនអាចត្រឡប់វិញបានទេ។
                    </p>
                    <div className="mt-5 flex justify-end gap-2">
                        <Button variant="ghost" onClick={() => setDeleting(null)}>បោះបង់</Button>
                        <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate(deleting)}>លុប</Button>
                    </div>
                </Modal>
            )}
        </>
    );
}