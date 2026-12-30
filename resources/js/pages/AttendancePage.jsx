import { useState } from 'react';
import { AlarmClock, CalendarOff, CheckCircle2, ChevronLeft, ChevronRight, Download, Pencil, UserX } from 'lucide-react';
import { errorMessage } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { downloadFrom } from '../hooks/files';
import { useLookups } from '../hooks/useLookups';
import DataTable from '../components/DataTable';
import { Badge } from '../components/Badge';
import { useToast } from '../components/Toast';
import { Button, IconButton, Stat, inputCls } from '../components/ui';
import AdjustAttendanceModal from './attendance/AdjustAttendanceModal';
import { STATUS, timeOf } from './attendance/labels';

const pad = (n) => String(n).padStart(2, '0');
const todayPP = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
const NO_FILTERS = { department_id: '', status: '' };

function rangeOf(mode, day, month) {
    if (mode === 'day') return [day, day];
    const [y, m] = month.split('-').map(Number);
    return [`${month}-01`, `${month}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`];
}
const shiftDay = (d, n) => {
    const t = new Date(`${d}T00:00:00Z`);
    t.setUTCDate(t.getUTCDate() + n);
    return t.toISOString().slice(0, 10);
};
const shiftMonth = (mth, n) => {
    const [y, m] = mth.split('-').map(Number);
    const t = new Date(Date.UTC(y, m - 1 + n, 1));
    return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}`;
};

export default function AttendancePage() {
    const { can } = useAuth();
    const toast = useToast();
    const lookups = useLookups();
    const [mode, setMode] = useState('day');
    const [day, setDay] = useState(todayPP);
    const [month, setMonth] = useState(() => todayPP().slice(0, 7));
    const [filters, setFilters] = useState(NO_FILTERS);
    const [adjusting, setAdjusting] = useState(null);

    const [from, to] = rangeOf(mode, day || todayPP(), month || todayPP().slice(0, 7));
    const active = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''));
    const params = { date_from: from, date_to: to, ...active };
    const dept = Object.fromEntries(lookups.departments.map((d) => [d.id, d.name]));
    const setF = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));

    const exportFile = (format) => {
        const qs = new URLSearchParams({ format, ...params });
        downloadFrom(`/reports/attendance?${qs}`, `attendance_${from}_${to}.${format}`)
            .catch((e) => toast(errorMessage(e), 'error'));
    };

    const columns = [
        { key: 'work_date', label: 'កាលបរិច្ឆេទ' },
        { key: 'employee', label: 'បុគ្គលិក', render: (r) => (r.employee ? (
            <div><p className="font-medium">{r.employee.name_km}</p><p className="text-xs text-slate-500">{r.employee.code} · {r.employee.name_en}</p></div>
        ) : '—') },
        { key: 'department', label: 'ផ្នែក', render: (r) => dept[r.employee?.department_id] ?? '—' },
        { key: 'in', label: 'ម៉ោងចូល', render: (r) => timeOf(r.check_in_at) || '—' },
        { key: 'out', label: 'ម៉ោងចេញ', render: (r) => timeOf(r.check_out_at) || '—' },
        { key: 'status', label: 'ស្ថានភាព', render: (r) => <Badge tone={STATUS[r.status]?.tone}>{STATUS[r.status]?.label ?? r.status}</Badge> },
        { key: 'adjust_reason', label: 'មូលហេតុកែតម្រូវ' },
    ];

    const seg = (m, label) => (
        <button onClick={() => setMode(m)}
            className={`px-4 py-2 text-sm font-medium ${mode === m ? 'bg-primary text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}>
            {label}
        </button>
    );
    const step = (n) => (mode === 'day' ? setDay((d) => shiftDay(d || todayPP(), n)) : setMonth((m) => shiftMonth(m || todayPP().slice(0, 7), n)));

    return (
        <>
            <h2 className="mb-4 text-2xl font-semibold">វត្តមាន</h2>

            <div className="mb-4 flex flex-wrap items-center gap-3">
                <div className="flex overflow-hidden rounded-lg border border-slate-300">
                    {seg('day', 'ប្រចាំថ្ងៃ')}
                    {seg('month', 'ប្រចាំខែ')}
                </div>

                <div className="flex items-center gap-1">
                    <button onClick={() => step(-1)} aria-label="មុន" className="rounded-lg border border-slate-300 bg-white p-2 hover:bg-slate-50"><ChevronLeft className="size-4" /></button>
                    {mode === 'day'
                        ? <input type="date" value={day} onChange={(e) => setDay(e.target.value)} className={`${inputCls} !w-auto`} />
                        : <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className={`${inputCls} !w-auto`} />}
                    <button onClick={() => step(1)} aria-label="បន្ទាប់" className="rounded-lg border border-slate-300 bg-white p-2 hover:bg-slate-50"><ChevronRight className="size-4" /></button>
                </div>
            </div>

            <DataTable
                queryKey="attendance"
                url="/reports/attendance"
                pageSizeKey="pagesize:attendance"
                columns={columns}
                params={params}
                renderTop={(d) => d.summary && (
                    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                        <Stat icon={CheckCircle2} label="ធម្មតា" value={d.summary.normal} tone="good" />
                        <Stat icon={AlarmClock} label="យឺត" value={d.summary.late} tone="warn" />
                        <Stat icon={UserX} label="អវត្តមាន" value={d.summary.absent} tone="bad" />
                        <Stat icon={CalendarOff} label="ច្បាប់" value={d.summary.on_leave} tone="info" />
                    </div>
                )}
                filtersActive={Object.values(filters).some((v) => v !== '')}
                onReset={() => setFilters(NO_FILTERS)}
                filters={(
                    <>
                        <select value={filters.department_id} onChange={setF('department_id')} className={`${inputCls} !w-auto`}>
                            <option value="">ផ្នែកទាំងអស់</option>
                            {lookups.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </select>
                        <select value={filters.status} onChange={setF('status')} className={`${inputCls} !w-auto`}>
                            <option value="">ស្ថានភាពទាំងអស់</option>
                            {Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
                        </select>
                    </>
                )}
                toolbar={(
                    <div className="flex gap-2">
                        <Button variant="ghost" icon={Download} onClick={() => exportFile('xlsx')}>Excel</Button>
                        <Button variant="ghost" icon={Download} onClick={() => exportFile('csv')}>CSV</Button>
                    </div>
                )}
                rowActions={can('attendance.adjust')
                    ? (r) => <IconButton icon={Pencil} label="កែតម្រូវ" onClick={() => setAdjusting(r)} />
                    : undefined}
            />

            {adjusting && <AdjustAttendanceModal row={adjusting} onClose={() => setAdjusting(null)} />}
        </>
    );
}