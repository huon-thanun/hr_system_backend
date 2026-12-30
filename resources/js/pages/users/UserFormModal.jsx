import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage, fieldErrors } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../../components/Toast';
import { Alert, Button, Field, Modal, inputCls } from '../../components/ui';
import { personLabel } from '../employees/labels';
import { ROLE } from './labels';

const STRONG = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

export default function UserFormModal({ user = null, onClose }) {
    const editing = Boolean(user);
    const me = useAuth().user;
    const isSelf = editing && user.id === me.id;
    const qc = useQueryClient();
    const toast = useToast();

    const [v, setV] = useState({
        employee_id: '', email: user?.email ?? '', password: '',
        role_id: user ? String(user.role_id) : '', is_active: user ? String(user.is_active) : 'true',
    });
    const [errors, setErrors] = useState({});
    const [error, setError] = useState('');
    const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));

    const roles = useQuery({ queryKey: ['roles'], queryFn: () => api.get('/roles').then((r) => r.data.data) });
    const employees = useQuery({
        queryKey: ['employees', 'lookup'],
        queryFn: () => api.get('/employees', { params: { limit: 100, sort: 'code' } }).then((r) => r.data.data),
        enabled: !editing,
        staleTime: 60_000,
    });
    const accounts = useQuery({
        queryKey: ['users', 'lookup'],
        queryFn: () => api.get('/users', { params: { limit: 100 } }).then((r) => r.data.data),
        enabled: !editing,
    });

    const roleName = roles.data?.find((r) => String(r.id) === v.role_id)?.name;
    const taken = new Set((accounts.data ?? []).map((u) => u.employee_id).filter(Boolean));
    const free = (employees.data ?? []).filter((e) => !taken.has(e.id) && ['active', 'probation'].includes(e.status));

    const save = useMutation({
        mutationFn: (body) => (editing ? api.put(`/users/${user.id}`, body) : api.post('/users', body)),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['users'] });
            toast(editing ? 'បានកែប្រែគណនី' : 'បានបង្កើតគណនី');
            onClose();
        },
        onError: (e) => { setErrors(fieldErrors(e)); setError(errorMessage(e)); },
    });

    const submit = (e) => {
        e.preventDefault();
        const miss = {};
        if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) miss.email = 'អ៊ីមែលមិនត្រឹមត្រូវ';
        if (!v.role_id) miss.role_id = 'ត្រូវតែជ្រើសរើស';
        if (!editing) {
            if (roleName && roleName !== 'super_admin' && !v.employee_id) miss.employee_id = 'ត្រូវជ្រើសរើសបុគ្គលិក';
            if (!STRONG.test(v.password)) miss.password = 'យ៉ាងតិច ៨ តួអក្សរ មានអក្សរ និងលេខ';
        }
        setErrors(miss); setError('');
        if (Object.keys(miss).length) return;

        if (editing) {
            save.mutate(isSelf
                ? { email: v.email.trim() }
                : { email: v.email.trim(), role_id: Number(v.role_id), is_active: v.is_active === 'true' });
        } else {
            save.mutate({
                email: v.email.trim(), password: v.password, role_id: Number(v.role_id), is_active: v.is_active === 'true',
                ...(v.employee_id ? { employee_id: Number(v.employee_id) } : {}),
            });
        }
    };

    return (
        <Modal title={editing ? 'កែប្រែគណនី' : 'បន្ថែមគណនី'} onClose={onClose}>
            <form onSubmit={submit} noValidate className="space-y-4">
                {error && Object.keys(errors).length === 0 && <Alert>{error}</Alert>}

                {!editing && (
                    <Field label="បុគ្គលិក" required={roleName !== 'super_admin'} error={errors.employee_id}>
                        <select value={v.employee_id} onChange={set('employee_id')} className={inputCls}>
                            <option value="">{roleName === 'super_admin' ? '— គ្មាន (Super Admin) —' : '— ជ្រើសរើសបុគ្គលិក —'}</option>
                            {free.map((p) => <option key={p.id} value={p.id}>{personLabel(p)}</option>)}
                        </select>
                        {employees.data && free.length === 0 && (
                            <span className="block text-xs font-normal text-app-muted">បុគ្គលិកទាំងអស់មានគណនីរួចហើយ</span>
                        )}
                    </Field>
                )}

                <Field label="អ៊ីមែល" required error={errors.email}>
                    <input type="email" value={v.email} onChange={set('email')} maxLength={190} className={inputCls} autoComplete="off" />
                </Field>

                {!editing && (
                    <Field label="ពាក្យសម្ងាត់" required error={errors.password}>
                        <input type="password" value={v.password} onChange={set('password')} autoComplete="new-password" className={inputCls} />
                    </Field>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="តួនាទី" required error={errors.role_id}>
                        <select value={v.role_id} onChange={set('role_id')} disabled={isSelf} className={inputCls}>
                            <option value="">— ជ្រើសរើស —</option>
                            {(roles.data ?? []).map((r) => <option key={r.id} value={r.id}>{ROLE[r.name]?.label ?? r.name}</option>)}
                        </select>
                    </Field>
                    <Field label="ស្ថានភាព" error={errors.is_active}>
                        <select value={v.is_active} onChange={set('is_active')} disabled={isSelf} className={inputCls}>
                            <option value="true">សកម្ម</option>
                            <option value="false">បានបិទ</option>
                        </select>
                    </Field>
                </div>
                {isSelf && <p className="text-xs text-app-muted">អ្នកមិនអាចប្តូរតួនាទី ឬបិទគណនីរបស់ខ្លួនឯងបានទេ។</p>}
                {editing && !isSelf && (
                    <p className="text-xs text-app-muted">ការប្តូរតួនាទី ឬបិទគណនី នឹងធ្វើឱ្យអ្នកប្រើត្រូវចូលម្តងទៀត។</p>
                )}

                <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>បោះបង់</Button>
                    <Button type="submit" loading={save.isPending}>រក្សាទុក</Button>
                </div>
            </form>
        </Modal>
    );
}