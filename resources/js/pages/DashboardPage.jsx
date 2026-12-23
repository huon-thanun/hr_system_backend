import { useQuery } from '@tanstack/react-query';
import { AlarmClock, CalendarOff, ClipboardList, Hourglass, UserCheck, UserX, Users } from 'lucide-react';
import { api, errorMessage } from '../api/client';
import { Alert, Card, Spinner, Stat } from '../components/ui';

const STATUS = { normal: 'ធម្មតា', late: 'យឺត', absent: 'អវត្តមាន', on_leave: 'ច្បាប់' };
const SEG = { normal: 'bg-emerald-500', late: 'bg-amber-500', absent: 'bg-rose-500', on_leave: 'bg-slate-400' };

const time = (iso) => iso
    ? new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Phnom_Penh', hour: '2-digit', minute: '2-digit' })
    : '—';

function TeamView({ d }) {
    const t = d.today;
    const maxDept = Math.max(1, ...d.by_department.map((x) => x.employees));
    const maxMonth = Math.max(1, ...d.monthly_attendance.map((m) => m.normal + m.late + m.absent + m.on_leave));

    return (
        <div className="space-y-4">
            <p className="text-sm text-slate-500">
                កាលបរិច្ឆេទ {d.date}{d.is_holiday ? ' · ថ្ងៃឈប់សាធារណៈ' : ''} · {d.scope === 'team' ? 'ក្រុមរបស់ខ្ញុំ' : 'ទាំងអស់'}
            </p>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Stat icon={Users} label="បុគ្គលិក" value={d.employees.total} tone="info" />
                <Stat icon={UserCheck} label="មកធ្វើការ" value={t.present} tone="good" />
                <Stat icon={AlarmClock} label="យឺត" value={t.late} tone="warn" />
                <Stat icon={CalendarOff} label="ឈប់ច្បាប់" value={t.on_leave} />
                <Stat icon={Hourglass} label="មិនទាន់ចុះវត្តមាន" value={t.not_checked_in} tone="warn" />
                <Stat icon={UserX} label="អវត្តមាន" value={t.absent} tone="bad" />
                <Stat icon={ClipboardList} label="សំណើច្បាប់រង់ចាំ" value={d.pending_leave_requests} tone="info" />
            </div>

            <div className="grid gap-4 xl:grid-cols-2">
                <Card title="បុគ្គលិកតាមផ្នែក">
                    {d.by_department.length === 0 && <p className="text-sm text-slate-500">គ្មានទិន្នន័យ</p>}
                    <div className="space-y-3">
                        {d.by_department.map((x) => (
                            <div key={x.department_id} className="grid grid-cols-[9rem_1fr_2.5rem] items-center gap-3 text-sm">
                                <span className="truncate">{x.department}</span>
                                <div className="h-3 overflow-hidden rounded bg-slate-100">
                                    <div className="h-full rounded bg-indigo-500" style={{ width: `${(x.employees / maxDept) * 100}%` }} />
                                </div>
                                <b className="text-right">{x.employees}</b>
                            </div>
                        ))}
                    </div>
                </Card>

                <Card title="វត្តមាន ៦ ខែចុងក្រោយ">
                    <div className="space-y-3">
                        {d.monthly_attendance.map((m) => {
                            const total = m.normal + m.late + m.absent + m.on_leave;
                            return (
                                <div key={m.month} className="grid grid-cols-[5rem_1fr_2.5rem] items-center gap-3 text-sm">
                                    <span>{m.month}</span>
                                    <div className="h-3 overflow-hidden rounded bg-slate-100">
                                        <div className="flex h-full" style={{ width: `${(total / maxMonth) * 100}%` }}>
                                            {Object.keys(STATUS).map((k) => (
                                                <i key={k} className={SEG[k]} style={{ flex: m[k] }} title={`${STATUS[k]} ${m[k]}`} />
                                            ))}
                                        </div>
                                    </div>
                                    <b className="text-right">{total}</b>
                                </div>
                            );
                        })}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-600">
                        {Object.keys(STATUS).map((k) => (
                            <span key={k} className="flex items-center gap-1.5">
                                <i className={`size-2.5 rounded-sm ${SEG[k]}`} /> {STATUS[k]}
                            </span>
                        ))}
                    </div>
                </Card>
            </div>

            <Card title="ច្បាប់ដែលបានអនុម័ត (ថ្ងៃ) ក្នុង ៦ ខែ">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead>
                            <tr className="border-b border-slate-200 text-slate-500">
                                {d.monthly_leave.map((m) => <th key={m.month} className="px-3 py-2 font-medium">{m.month}</th>)}
                            </tr>
                        </thead>
                        <tbody>
                            <tr>{d.monthly_leave.map((m) => <td key={m.month} className="px-3 py-2">{m.days}</td>)}</tr>
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}

function SelfView({ d }) {
    if (d.employee_id === null) return <p className="text-slate-500">គណនីនេះមិនទាន់ភ្ជាប់បុគ្គលិក។</p>;

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Stat icon={UserCheck} label="ថ្ងៃនេះ" value={d.today ? STATUS[d.today.status] : 'មិនទាន់ចុះ'} tone="info" />
                <Stat icon={AlarmClock} label="ម៉ោងចូល" value={time(d.today?.check_in_at)} />
                <Stat icon={AlarmClock} label="ម៉ោងចេញ" value={time(d.today?.check_out_at)} />
                <Stat icon={ClipboardList} label="សំណើរង់ចាំ" value={d.pending_leave_requests} tone="info" />
            </div>
            <Card title="វត្តមានខែនេះ">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    {Object.entries(d.month_attendance).map(([k, v]) => (
                        <div key={k} className="rounded-lg bg-slate-50 p-3 text-center">
                            <p className="text-2xl font-semibold">{v}</p>
                            <p className="text-sm text-slate-500">{STATUS[k]}</p>
                        </div>
                    ))}
                </div>
            </Card>
        </div>
    );
}

export default function DashboardPage() {
    const { data, isLoading, error } = useQuery({
        queryKey: ['dashboard'],
        queryFn: () => api.get('/dashboard/summary').then((r) => r.data.data),
        refetchInterval: 60_000,
    });

    return (
        <>
            <h2 className="mb-4 text-2xl font-semibold">ផ្ទាំងគ្រប់គ្រង</h2>
            {isLoading && <Spinner />}
            {error && <Alert>{errorMessage(error)}</Alert>}
            {data && (data.scope === 'self' ? <SelfView d={data} /> : <TeamView d={data} />)}
        </>
    );
}