import { useState } from 'react';
import { Eye, EyeOff, Loader2, Lock, LogIn, Mail } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { errorMessage, fieldErrors } from '../api/client';
import { Alert } from '../components/ui';

const inputCls = 'w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200';

export default function LoginPage() {
    const { login } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [show, setShow] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [errors, setErrors] = useState({});

    const submit = async (e) => {
        e.preventDefault();
        setBusy(true); setError(''); setErrors({});
        try {
            await login(email.trim(), password);
        } catch (err) {
            setErrors(fieldErrors(err));
            setError(err.response ? errorMessage(err) : err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="grid min-h-full place-items-center bg-gradient-to-br from-slate-100 to-indigo-100 p-4">
            <form onSubmit={submit} noValidate
                className="w-full max-w-md space-y-5 rounded-2xl border border-slate-200 bg-white p-8 shadow-lg">
                <div className="text-center">
                    <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-indigo-500 text-white">
                        <Lock className="size-6" />
                    </span>
                    <h1 className="mt-4 text-2xl font-semibold">ចូលប្រើប្រព័ន្ធ HR</h1>
                    <p className="mt-1 text-sm text-slate-500">សម្រាប់ Super Admin, HR និង Manager</p>
                </div>

                {error && <Alert>{error}</Alert>}

                <label className="block space-y-1.5 text-sm font-medium">
                    អ៊ីមែល
                    <span className="relative block">
                        <Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                            autoFocus autoComplete="username" className={inputCls} />
                    </span>
                    {errors.email && <span className="text-xs font-normal text-rose-600">{errors.email}</span>}
                </label>

                <label className="block space-y-1.5 text-sm font-medium">
                    ពាក្យសម្ងាត់
                    <span className="relative block">
                        <Lock className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                        <input type={show ? 'text' : 'password'} value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            autoComplete="current-password" className={`${inputCls} pr-10`} />
                        <button type="button" onClick={() => setShow((v) => !v)} aria-label="បង្ហាញ/លាក់ពាក្យសម្ងាត់"
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                    </span>
                    {errors.password && <span className="text-xs font-normal text-rose-600">{errors.password}</span>}
                </label>

                <button disabled={busy || !email || !password}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-500 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-50">
                    {busy ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />}
                    {busy ? 'កំពុងចូល...' : 'ចូល'}
                </button>
            </form>
        </div>
    );
}