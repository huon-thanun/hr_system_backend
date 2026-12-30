import { AlarmClock, CalendarOff, CheckCircle2, ClipboardList, Clock, Hourglass, CalendarDays, Users, UserX, XCircle } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { Stat } from '../../components/ui';
import { STATUS as EMP_STATUS, GENDER } from '../employees/labels';
import { STATUS as ATT_STATUS, timeOf } from '../attendance/labels';
import { PART, STATUS as LEAVE_STATUS } from '../leave/labels';

const statusBadge = (map) => (r) => <Badge tone={map[r.status]?.tone}>{map[r.status]?.label ?? r.status}</Badge>;

const person = (e) => (e ? (
    <div><p className="font-medium">{e.name_km}</p><p className="text-xs text-app-muted">{e.code} · {e.name_en}</p></div>
) : '—');

const zero = { requests: 0, days: 0 };

export const reportTabs = ({ dept }) => ({
    employees: {
        label: 'បុគ្គលិក', icon: Users, dated: false, statuses: EMP_STATUS,
        columns: [
            { key: 'code', label: 'លេខកូដ' },
            { key: 'name', label: 'ឈ្មោះ', render: (r) => person(r) },
            { key: 'gender', label: 'ភេទ', render: (r) => GENDER[r.gender] ?? r.gender },
            { key: 'phone', label: 'ទូរស័ព្ទ' },
            { key: 'department', label: 'ផ្នែក' },
            { key: 'position', label: 'មុខតំណែង' },
            { key: 'branch', label: 'សាខា' },
            { key: 'join_date', label: 'ថ្ងៃចូលធ្វើការ' },
            { key: 'status', label: 'ស្ថានភាព', render: statusBadge(EMP_STATUS) },
        ],
        summary: null,
    },

    attendance: {
        label: 'វត្តមាន', icon: Clock, dated: true, statuses: ATT_STATUS,
        columns: [
            { key: 'work_date', label: 'កាលបរិច្ឆេទ' },
            { key: 'employee', label: 'បុគ្គលិក', render: (r) => person(r.employee) },
            { key: 'department', label: 'ផ្នែក', render: (r) => dept[r.employee?.department_id] ?? '—' },
            { key: 'in', label: 'ម៉ោងចូល', render: (r) => timeOf(r.check_in_at) || '—' },
            { key: 'out', label: 'ម៉ោងចេញ', render: (r) => timeOf(r.check_out_at) || '—' },
            { key: 'status', label: 'ស្ថានភាព', render: statusBadge(ATT_STATUS) },
            { key: 'adjust_reason', label: 'មូលហេតុកែតម្រូវ' },
        ],
        summary: (d) => d.summary && (
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <Stat icon={CheckCircle2} label="ធម្មតា" value={d.summary.normal} tone="good" />
                <Stat icon={AlarmClock} label="យឺត" value={d.summary.late} tone="warn" />
                <Stat icon={UserX} label="អវត្តមាន" value={d.summary.absent} tone="bad" />
                <Stat icon={CalendarOff} label="ច្បាប់" value={d.summary.on_leave} tone="info" />
            </div>
        ),
    },

    leave: {
        label: 'ច្បាប់ឈប់សម្រាក', icon: CalendarDays, dated: true, statuses: LEAVE_STATUS,
        columns: [
            { key: 'employee', label: 'បុគ្គលិក', render: (r) => person(r.employee) },
            { key: 'department', label: 'ផ្នែក', render: (r) => dept[r.employee?.department_id] ?? '—' },
            { key: 'leave_type', label: 'ប្រភេទ' },
            { key: 'period', label: 'កាលបរិច្ឆេទ', render: (r) => (r.start_date === r.end_date ? r.start_date : `${r.start_date} → ${r.end_date}`) },
            { key: 'days', label: 'ថ្ងៃ', render: (r) => Number(r.days) },
            { key: 'status', label: 'ស្ថានភាព', render: statusBadge(LEAVE_STATUS) },
            { key: 'reason', label: 'មូលហេតុ', render: (r) => <span className="line-clamp-2 max-w-[14rem]">{r.reason || '—'}</span> },
        ],
        summary: (d) => {
            if (!d.summary) return null;
            const by = d.summary.by_status ?? {};
            const get = (k) => by[k] ?? zero;
            const approved = get('approved');
            const pending = { requests: get('pending').requests + get('manager_approved').requests, days: get('pending').days + get('manager_approved').days };
            const rejected = get('rejected');
            const total = Object.values(by).reduce((s, x) => s + x.requests, 0);
            const text = (x) => `${x.requests} សំណើ · ${x.days} ថ្ងៃ`;

            return (
                <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                    <Stat icon={ClipboardList} label="សំណើសរុប" value={`${total} · ${d.summary.total_days} ថ្ងៃ`} tone="info" />
                    <Stat icon={CheckCircle2} label="បានអនុម័ត" value={text(approved)} tone="good" />
                    <Stat icon={Hourglass} label="រង់ចាំ" value={text(pending)} tone="warn" />
                    <Stat icon={XCircle} label="បានបដិសេធ" value={text(rejected)} tone="bad" />
                </div>
            );
        },
    },
});