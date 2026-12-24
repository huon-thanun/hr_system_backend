import { useEffect } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';

const TONES = {
    default: 'bg-slate-100 text-slate-600',
    info: 'bg-indigo-100 text-indigo-600',
    good: 'bg-emerald-100 text-emerald-600',
    warn: 'bg-amber-100 text-amber-600',
    bad: 'bg-rose-100 text-rose-600',
};

export const inputCls = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 disabled:bg-slate-100';

export const Card = ({ title, children, className = '' }) => (
    <section className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
        {title && <h3 className="mb-4 text-base font-semibold text-slate-800">{title}</h3>}
        {children}
    </section>
);

export function Stat({ icon: Icon, label, value, tone = 'default' }) {
    return (
        <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <span className={`grid size-11 shrink-0 place-items-center rounded-lg ${TONES[tone]}`}>
                {Icon && <Icon className="size-5" />}
            </span>
            <div className="min-w-0">
                <p className="truncate text-sm text-slate-500">{label}</p>
                <p className="text-2xl font-semibold leading-tight">{value}</p>
            </div>
        </div>
    );
}

export const Alert = ({ children }) => (
    <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
        <span>{children}</span>
    </div>
);

export const Spinner = ({ label = 'កំពុងផ្ទុក...' }) => (
    <div className="flex items-center gap-2 text-slate-500">
        <Loader2 className="size-4 animate-spin" /> {label}
    </div>
);

const VARIANTS = {
    primary: 'bg-indigo-500 text-white hover:bg-indigo-600 border-indigo-500',
    danger: 'bg-rose-500 text-white hover:bg-rose-600 border-rose-500',
    ghost: 'bg-white text-slate-700 hover:bg-slate-50 border-slate-300',
};

export function Button({ variant = 'primary', icon: Icon, loading, children, className = '', ...props }) {
    return (
        <button {...props} disabled={props.disabled || loading}
            className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${className}`}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : Icon && <Icon className="size-4" />}
            {children}
        </button>
    );
}

export const IconButton = ({ icon: Icon, label, tone = 'default', ...props }) => (
    <button {...props} title={label} aria-label={label}
        className={`rounded-lg p-2 transition hover:bg-slate-100 ${tone === 'danger' ? 'text-rose-500 hover:bg-rose-50' : 'text-slate-500'}`}>
        <Icon className="size-4" />
    </button>
);

export function Modal({ title, onClose, children, wide = false }) {
    useEffect(() => {
        const onKey = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-900/40 p-4"
            onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <div className={`w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} rounded-2xl bg-white p-6 shadow-xl`} role="dialog" aria-modal="true">
                <div className="mb-4 flex items-center justify-between">
                    <h3 className="text-lg font-semibold">{title}</h3>
                    <button onClick={onClose} aria-label="បិទ" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                        <X className="size-5" />
                    </button>
                </div>
                {children}
            </div>
        </div>
    );
}

export const Field = ({ label, error, required, children }) => (
    <label className="block space-y-1.5 text-sm font-medium">
        <span>{label}{required && <span className="text-rose-500"> *</span>}</span>
        {children}
        {error && <span className="block text-xs font-normal text-rose-600">{error}</span>}
    </label>
);