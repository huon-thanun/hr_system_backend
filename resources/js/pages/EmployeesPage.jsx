import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Eye, Plus, Upload } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { useLookups } from '../hooks/useLookups';
import DataTable from '../components/DataTable';
import { Badge } from '../components/Badge';
import { Button, IconButton, inputCls } from '../components/ui';
import EmployeeForm from './employees/EmployeeForm';
import { STATUS } from './employees/labels';
import ImportEmployeesModal from './employees/ImportEmployeesModal';

const NO_FILTERS = { department_id: '', branch_id: '', status: '' };

export default function EmployeesPage() {
    const nav = useNavigate();
    const { can } = useAuth();
    const lookups = useLookups();
    const [creating, setCreating] = useState(false);
    const [importing, setImporting] = useState(false);
    const [filters, setFilters] = useState(NO_FILTERS);

    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''));
    const setF = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));
    const filterCls = `${inputCls} !w-auto`;

    const columns = [
        { key: 'code', label: 'លេខកូដ', sortable: true },
        { key: 'name_en', label: 'ឈ្មោះ', sortable: true, render: (r) => (
            <div><p className="font-medium">{r.name_km}</p><p className="text-xs text-app-muted">{r.name_en}</p></div>
        ) },
        { key: 'department', label: 'ផ្នែក', render: (r) => r.department?.name ?? '—' },
        { key: 'position', label: 'មុខតំណែង', render: (r) => r.position?.name ?? '—' },
        { key: 'phone', label: 'ទូរស័ព្ទ' },
        { key: 'join_date', label: 'ថ្ងៃចូលធ្វើការ', sortable: true },
        { key: 'status', label: 'ស្ថានភាព', render: (r) => <Badge tone={STATUS[r.status]?.tone}>{STATUS[r.status]?.label ?? r.status}</Badge> },
    ];

    return (
        <>
            <h2 className="mb-4 text-2xl font-semibold">បុគ្គលិក</h2>

            <DataTable
                queryKey="employees"
                url="/employees"
                pageSizeKey="pagesize:employees"
                columns={columns}
                params={params}
                onRowClick={(r) => nav(`/employees/${r.id}`)}
                rowActions={(r) => <IconButton icon={Eye} label="មើល" onClick={() => nav(`/employees/${r.id}`)} />}
                filtersActive={Object.values(filters).some((v) => v !== '')}
                onReset={() => setFilters(NO_FILTERS)}
                filters={(
                    <>
                        <select value={filters.department_id} onChange={setF('department_id')} className={filterCls}>
                            <option value="">ផ្នែកទាំងអស់</option>
                            {lookups.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </select>
                        <select value={filters.branch_id} onChange={setF('branch_id')} className={filterCls}>
                            <option value="">សាខាទាំងអស់</option>
                            {lookups.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                        </select>
                        <select value={filters.status} onChange={setF('status')} className={filterCls}>
                            <option value="">ស្ថានភាពទាំងអស់</option>
                            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                        </select>
                    </>
                )}
                toolbar={can('employees.manage') && (
                    <div className="flex gap-2">
                        <Button variant="ghost" icon={Upload} onClick={() => setImporting(true)}>នាំចូល</Button>
                        <Button icon={Plus} onClick={() => setCreating(true)}>បន្ថែមបុគ្គលិក</Button>
                    </div>
                )}
            />

            {creating && (
                <EmployeeForm
                    onClose={() => setCreating(false)}
                    onSaved={(emp) => { setCreating(false); nav(`/employees/${emp.id}`); }}
                />
            )}
            {importing && <ImportEmployeesModal onClose={() => setImporting(false)} />}
        </>
    );
}