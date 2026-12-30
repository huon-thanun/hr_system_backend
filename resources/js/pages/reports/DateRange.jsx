import { CalendarRange } from 'lucide-react';
import { addDays, addMonths, monthRange, todayPP } from '../../lib/dates';
import { inputCls } from '../../components/ui';

export default function DateRange({ value, onChange }) {
    const today = todayPP();
    const thisMonth = today.slice(0, 7);
    const year = today.slice(0, 4);

    const presets = [
        ['ខែនេះ', monthRange(thisMonth)],
        ['ខែមុន', monthRange(addMonths(thisMonth, -1))],
        ['៣០ ថ្ងៃចុងក្រោយ', { from: addDays(today, -29), to: today }],
        ['ឆ្នាំនេះ', { from: `${year}-01-01`, to: `${year}-12-31` }],
    ];
    const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
    const same = (r) => r.from === value.from && r.to === value.to;

    return (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-app-border bg-surface p-4 shadow-sm">
            <CalendarRange className="size-5 text-app-muted" />
            <label className="flex items-center gap-2 text-sm text-app-muted">ពី
                <input type="date" value={value.from} onChange={set('from')} className={`${inputCls} !w-auto`} />
            </label>
            <label className="flex items-center gap-2 text-sm text-app-muted">ដល់
                <input type="date" value={value.to} onChange={set('to')} className={`${inputCls} !w-auto`} />
            </label>
            <div className="flex flex-wrap gap-2">
                {presets.map(([label, r]) => (
                    <button key={label} type="button" onClick={() => onChange(r)}
                        className={`rounded-full border px-3 py-1 text-sm transition ${
                            same(r) ? 'border-primary bg-primary-soft text-primary' : 'border-app-border text-app-muted hover:bg-page'}`}>
                        {label}
                    </button>
                ))}
            </div>
        </div>
    );
}