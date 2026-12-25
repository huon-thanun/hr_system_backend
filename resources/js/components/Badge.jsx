const TONES = {
    default: 'bg-slate-100 text-slate-600',
    info: 'bg-primary-soft text-primary-strong',
    good: 'bg-emerald-100 text-emerald-700',
    warn: 'bg-amber-100 text-amber-700',
    bad: 'bg-rose-100 text-rose-700',
};

export const Badge = ({ tone = 'default', children }) => (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>
);