import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import { api, errorMessage, fieldErrors } from '../../api/client';
import { useToast } from '../../components/Toast';
import { Alert, Button, Field, Modal, inputCls } from '../../components/ui';

const STRONG = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

export default function PasswordModal({ user, onClose }) {
    const qc = useQueryClient();
    const toast = useToast();
    const [password, setPassword] = useState('');
    const [show, setShow] = useState(false);
    const [error, setError] = useState('');
    const [fieldError, setFieldError] = useState('');

    const save = useMutation({
        mutationFn: () => api.post(`/users/${user.id}/password`, { password }),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['users'] });
            toast('បានកំណត់ពាក្យសម្ងាត់ថ្មី ហើយអ្នកប្រើត្រូវចូលម្តងទៀត');
            onClose();
        },
        onError: (e) => { setFieldError(fieldErrors(e).password ?? ''); setError(errorMessage(e)); },
    });

    const submit = (e) => {
        e.preventDefault();
        setError('');
        if (!STRONG.test(password)) { setFieldError('យ៉ាងតិច ៨ តួអក្សរ មានអក្សរ និងលេខ'); return; }
        setFieldError('');
        save.mutate();
    };

    return (
        <Modal title="កំណត់ពាក្យសម្ងាត់ថ្មី" onClose={onClose}>
            <p className="mb-4 text-sm text-app-muted">{user.email}</p>
            <form onSubmit={submit} noValidate className="space-y-4">
                {error && !fieldError && <Alert>{error}</Alert>}
                <Field label="ពាក្យសម្ងាត់ថ្មី" required error={fieldError}>
                    <span className="relative block">
                        <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)}
                            autoComplete="new-password" className={`${inputCls} pr-10`} autoFocus />
                        <button type="button" onClick={() => setShow((v) => !v)} aria-label="បង្ហាញ/លាក់"
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-app-muted hover:text-app-text">
                            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                    </span>
                </Field>
                <p className="text-xs text-app-muted">
                    អ្នកប្រើនឹងត្រូវចាកចេញពីឧបករណ៍ទាំងអស់ ហើយគណនីដែលជាប់សោនឹងត្រូវដោះសោ។ សូមប្រាប់ពាក្យសម្ងាត់នេះដល់គាត់ដោយសុវត្ថិភាព។
                </p>
                <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>បោះបង់</Button>
                    <Button type="submit" loading={save.isPending}>កំណត់</Button>
                </div>
            </form>
        </Modal>
    );
}