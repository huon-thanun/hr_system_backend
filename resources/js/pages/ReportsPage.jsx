import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Download } from 'lucide-react';
import { errorMessage } from '../api/client';
import { downloadFrom } from '../hooks/files';
import { useLookups } from '../hooks/useLookups';
import DataTable from '../components/DataTable';
import { useToast } from '../components/Toast';
import { Alert, Button, inputCls } from '../components/ui';
import { diffDays, monthRange, todayPP } from '../lib/dates';
import DateRange from './reports/DateRange';
import { reportTabs } from './reports/configs';

const NO_FILTERS = { department_id: '', status: '' };

function ReportTable({ type, cfg, range, departments }) {
    const toast = useToast();
    const [filters, setFilters] = useState(NO_FILTERS);

    const active = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''));
    const params = { ...(cfg.dated ? { date_from: range.from, date_to: range.to } : {}), ...active };
    const setF = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));

    const exportFile = (format, search) => {
        const qs = new URLSearchParams(Object.entries({ format, ...params, search }).filter(([, v]) => v));
        const name = cfg.dated ? `${type}_${range.from}_${range.to}` : `${type}_${todayPP()}`;
        downloadFrom(`/reports/${type}?${qs}`, `${name}.${format}`).catch((e) => toast(errorMessage(e), 'error'));
    };

    return (
        <DataTable
            queryKey={`report-${type}`}
            url={`/reports/${type}`}
            pageSizeKey={`pagesize:report-${type}`}
            columns={cfg.columns}
            params={params}
            renderTop={cfg.summary ?? undefined}
            filtersActive={Object.values(filters).some((v) => v !== '')}
            onReset={() => setFilters(NO_FILTERS)}
            filters={(
                <>
                    <select value={filters.department_id} onChange={setF('department_id')} className={`${inputCls} !w-auto`}>
                        <option value="">ផ្នែកទាំងអស់</option>
                        {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                    <select value={filters.status} onChange={setF('status')} className={`${inputCls} !w-auto`}>
                        <option value="">ស្ថានភាពទាំងអស់</option>
                        {Object.entries(cfg.statuses).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
                    </select>
                </>
            )}
            toolbar={({ search }) => (
                <div className="flex gap-2">
                    <Button variant="ghost" icon={Download} onClick={() => exportFile('xlsx', search)}>Excel</Button>
                    <Button variant="ghost" icon={Download} onClick={() => exportFile('csv', search)}>CSV</Button>
                </div>
            )}
        />
    );
}

export default function ReportsPage() {
    const lookups = useLookups();
    const [params, setParams] = useSearchParams();
    const [range, setRange] = useState(() => monthRange(todayPP().slice(0, 7)));

    const dept = Object.fromEntries(lookups.departments.map((d) => [d.id, d.name]));
    const tabs = reportTabs({ dept });
    const tab = tabs[params.get('tab')] ? params.get('tab') : 'employees';
    const cfg = tabs[tab];

    let rangeError = '';
    if (cfg.dated) {
        if (!range.from || !range.to) rangeError = 'សូមជ្រើសរើសកាលបរិច្ឆេទចាប់ផ្ដើម និងបញ្ចប់';
        else if (range.to < range.from) rangeError = 'កាលបរិច្ឆេទបញ្ចប់ត្រូវតែនៅក្រោយ ឬស្មើកាលបរិច្ឆេទចាប់ផ្ដើម';
        else if (diffDays(range.from, range.to) > 366) rangeError = 'ជួរកាលបរិច្ឆេទមិនអាចលើស ៣៦៦ ថ្ងៃទេ';
    }

    return (
        <>
            <h2 className="mb-4 text-2xl font-semibold">របាយការណ៍</h2>

            <div className="mb-4 flex flex-wrap gap-2 border-b border-app-border">
                {Object.entries(tabs).map(([key, t]) => (
                    <button key={key} onClick={() => setParams({ tab: key })}
                        className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
                            tab === key ? 'border-primary text-primary' : 'border-transparent text-app-muted hover:text-app-text'}`}>
                        <t.icon className="size-4" /> {t.label}
                    </button>
                ))}
            </div>

            {cfg.dated && <DateRange value={range} onChange={setRange} />}
            {rangeError && <Alert>{rangeError}</Alert>}

            {!rangeError && <ReportTable key={tab} type={tab} cfg={cfg} range={range} departments={lookups.departments} />}
        </>
    );
}