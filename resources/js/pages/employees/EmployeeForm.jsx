import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { api, errorMessage, fieldErrors } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { useLookups } from '../../hooks/useLookups';
import { useToast } from '../../components/Toast';
import { Alert, Button, Field, Modal, inputCls } from '../../components/ui';
import { GENDER, STATUS, personLabel } from './labels';

const PERSONAL = ['code', 'name_km', 'name_en', 'gender', 'birth_date', 'phone', 'address'];
const WORK = ['branch_id', 'department_id', 'position_id', 'shift_id', 'manager_id', 'join_date', 'base_salary', 'status', 'reason'];
const REQUIRED = [
    ['code', 'name_km', 'name_en', 'gender'],
    ['branch_id', 'department_id', 'position_id', 'shift_id', 'join_date', 'base_salary', 'status'],
];

const blank = () => ({
    code: '', name_km: '', name_en: '', gender: '', birth_date: '', phone: '', address: '',
    branch_id: '', department_id: '', position_id: '', shift_id: '', manager_id: '',
    join_date: '', base_salary: '', status: 'active', reason: '',
    email: '', password: '', role_id: '',
});

const fromRow = (e) => ({
    ...blank(),
    code: e.code, name_km: e.name_km, name_en: e.name_en, gender: e.gender,
    birth_date: e.birth_date ?? '', phone: e.phone ?? '', address: e.address ?? '',
    branch_id: String(e.branch_id), department_id: String(e.department_id),
    position_id: String(e.position_id), shift_id: String(e.shift_id),
    manager_id: e.manager_id ? String(e.manager_id) : '',
    join_date: e.join_date ?? '', base_salary: e.base_salary == null ? '' : String(Number(e.base_salary)),
    status: e.status,
});

const stepOf = (key) => {
    const k = key.startsWith('account.') ? 'account' : key;
    return PERSONAL.includes(k) ? 0 : WORK.includes(k) ? 1 : 2;
};

export default function EmployeeForm({ employee = null, onClose, onSaved }) {
    const editing = Boolean(employee);
    const { can } = useAuth();
    const toast = useToast();
    const qc = useQueryClient();
    const lookups = useLookups();

    const canAccount = !editing && can('users.manage');
    const labels = ['ព័ត៌មានផ្ទាល់ខ្លួន', 'ការងារ', ...(canAccount ? ['គណនីចូលប្រើ'] : [])];
    const last = labels.length - 1;

    const [step, setStep] = useState(0);
    const [values, setValues] = useState(() => (employee ? fromRow(employee) : blank()));
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState('');

    const managers = useQuery({
        queryKey: ['employees', 'lookup'],
        queryFn: () => api.get('/employees', { params: { limit: 100, sort: 'code' } }).then((r) => r.data.data),
        staleTime: 60_000,
    });
    const roles = useQuery({
        queryKey: ['roles'],
        queryFn: () => api.get('/roles').then((r) => r.data.data),
        enabled: canAccount,
        staleTime: 5 * 60_000,
    });

    const set = (k) => (e) => setValues((s) => ({ ...s, [k]: e.target.value }));
    const err = (k) => errors[k] ?? errors[`account.${k}`];

    // ជំនួយបង្ហាញ field (ជា function មិនមែន component ដើម្បីកុំឱ្យ input បាត់ focus)
    const input = (name, label, props = {}) => (
        <Field key={name} label={label} required={props.required} error={err(name)}>
            <input value={values[name]} onChange={set(name)} className={inputCls} {...props} />
        </Field>
    );
    const select = (name, label, options, props = {}) => (
        <Field key={name} label={label} required={props.required} error={err(name)}>
            <select value={values[name]} onChange={set(name)} className={inputCls}>
                <option value="">— ជ្រើសរើស —</option>
                {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
            </select>
        </Field>
    );

    const validateStep = (i) => {
        const missing = {};
        (REQUIRED[i] ?? []).forEach((k) => { if (String(values[k]).trim() === '') missing[k] = 'ត្រូវតែបំពេញ'; });
        if (i === 2 || (canAccount && i === last)) {
            if (values.email || values.password || values.role_id) {
                if (!values.email) missing.email = 'ត្រូវតែបំពេញ';
                if (!values.role_id) missing.role_id = 'ត្រូវតែបំពេញ';
                if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(values.password)) {
                    missing.password = 'យ៉ាងតិច ៨ តួអក្សរ មានអក្សរ និងលេខ';
                }
            }
        }
        setErrors(missing);
        return Object.keys(missing).length === 0;
    };

    const build = () => {
        const v = values;
        const body = {
            code: v.code.trim(), name_km: v.name_km.trim(), name_en: v.name_en.trim(), gender: v.gender,
            birth_date: v.birth_date || null, phone: v.phone.trim() || null, address: v.address.trim() || null,
            branch_id: Number(v.branch_id), department_id: Number(v.department_id),
            position_id: Number(v.position_id), shift_id: Number(v.shift_id),
            manager_id: v.manager_id ? Number(v.manager_id) : null,
            join_date: v.join_date, base_salary: Number(v.base_salary), status: v.status,
        };
        if (editing) {
            if (v.reason.trim()) body.reason = v.reason.trim();
        } else if (canAccount && v.email) {
            body.account = { email: v.email.trim(), password: v.password, role_id: Number(v.role_id) };
        }
        return body;
    };

    const save = useMutation({
        mutationFn: (body) => (editing ? api.put(`/employees/${employee.id}`, body) : api.post('/employees', body)),
        onSuccess: (res) => {
            qc.invalidateQueries({ queryKey: ['employees'] });
            toast(editing ? 'បានកែប្រែរួចរាល់' : 'បានបង្កើតបុគ្គលិករួចរាល់');
            onSaved?.(res.data.data);
        },
        onError: (e) => {
            const errs = fieldErrors(e);
            setErrors(errs);
            setFormError(errorMessage(e));
            const keys = Object.keys(errs);
            if (keys.length) setStep(Math.min(...keys.map(stepOf), last));
        },
    });

    const submit = (e) => {
        e.preventDefault();
        setFormError('');
        if (!validateStep(step)) return;
        if (step < last) { setStep(step + 1); return; }
        // ពិនិត្យជំហានទាំងអស់មុនរក្សាទុក
        for (let i = 0; i < last; i += 1) {
            if (!validateStep(i)) { setStep(i); return; }
        }
        save.mutate(build());
    };

    const opts = (list) => list.map((x) => [String(x.id), x.name]);
    const managerOpts = (managers.data ?? []).filter((m) => m.id !== employee?.id).map((m) => [String(m.id), personLabel(m)]);

    return (
        <Modal wide title={editing ? `កែប្រែបុគ្គលិក ${employee.code}` : 'បន្ថែមបុគ្គលិក'} onClose={onClose}>
            <ol className="mb-5 flex items-center gap-2 text-sm">
                {labels.map((l, i) => (
                    <li key={l} className="flex items-center gap-2">
                        <span className={`grid size-7 place-items-center rounded-full text-xs font-semibold ${
                            i < step ? 'bg-emerald-500 text-white' : i === step ? 'bg-indigo-500 text-white' : 'bg-slate-200 text-slate-500'}`}>
                            {i < step ? <Check className="size-4" /> : i + 1}
                        </span>
                        <span className={i === step ? 'font-medium' : 'text-slate-500'}>{l}</span>
                        {i < last && <span className="mx-1 h-px w-6 bg-slate-300" />}
                    </li>
                ))}
            </ol>

            <form onSubmit={submit} noValidate className="space-y-4">
                {formError && <Alert>{formError}</Alert>}

                {step === 0 && (
                    <div className="grid gap-4 sm:grid-cols-2">
                        {input('code', 'លេខកូដបុគ្គលិក', { required: true, maxLength: 30 })}
                        {select('gender', 'ភេទ', Object.entries(GENDER), { required: true })}
                        {input('name_km', 'ឈ្មោះ (ខ្មែរ)', { required: true, maxLength: 150 })}
                        {input('name_en', 'ឈ្មោះ (អង់គ្លេស)', { required: true, maxLength: 150 })}
                        {input('birth_date', 'ថ្ងៃកំណើត', { type: 'date' })}
                        {input('phone', 'ទូរស័ព្ទ', { maxLength: 30 })}
                        <div className="sm:col-span-2">
                            <Field label="អាសយដ្ឋាន" error={err('address')}>
                                <textarea rows={2} value={values.address} onChange={set('address')} className={inputCls} />
                            </Field>
                        </div>
                    </div>
                )}

                {step === 1 && (
                    <div className="grid gap-4 sm:grid-cols-2">
                        {select('branch_id', 'សាខា', opts(lookups.branches), { required: true })}
                        {select('department_id', 'ផ្នែក', opts(lookups.departments), { required: true })}
                        {select('position_id', 'មុខតំណែង', opts(lookups.positions), { required: true })}
                        {select('shift_id', 'ម៉ោងធ្វើការ', opts(lookups.shifts), { required: true })}
                        {select('manager_id', 'អ្នកគ្រប់គ្រង', managerOpts)}
                        {select('status', 'ស្ថានភាព', Object.entries(STATUS).map(([k, v]) => [k, v.label]), { required: true })}
                        {input('join_date', 'ថ្ងៃចូលធ្វើការ', { type: 'date', required: true })}
                        {input('base_salary', 'ប្រាក់ខែគោល', { type: 'number', min: 0, step: '0.01', required: true })}
                        {editing && (
                            <div className="sm:col-span-2">
                                {input('reason', 'មូលហេតុនៃការកែប្រែ (កត់ក្នុងប្រវត្តិ)', { maxLength: 255 })}
                            </div>
                        )}
                    </div>
                )}

                {step === 2 && canAccount && (
                    <div className="space-y-4">
                        <p className="text-sm text-slate-500">ជម្រើស៖ ទុកទទេ បើមិនទាន់ចង់បង្កើតគណនីចូលប្រើ។</p>
                        <div className="grid gap-4 sm:grid-cols-2">
                            {input('email', 'អ៊ីមែល', { type: 'email', autoComplete: 'off' })}
                            {input('password', 'ពាក្យសម្ងាត់', { type: 'password', autoComplete: 'new-password' })}
                            {select('role_id', 'តួនាទី', (roles.data ?? []).map((r) => [String(r.id), r.name]))}
                        </div>
                    </div>
                )}

                <div className="flex items-center justify-between pt-2">
                    <Button type="button" variant="ghost" icon={ChevronLeft} disabled={step === 0}
                        onClick={() => { setErrors({}); setStep(step - 1); }}>ត្រឡប់</Button>
                    <div className="flex gap-2">
                        <Button type="button" variant="ghost" onClick={onClose}>បោះបង់</Button>
                        {step < last
                            ? <Button type="submit" icon={ChevronRight}>បន្ទាប់</Button>
                            : <Button type="submit" loading={save.isPending}>រក្សាទុក</Button>}
                    </div>
                </div>
            </form>
        </Modal>
    );
}