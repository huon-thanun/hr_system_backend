import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, LockOpen, Pencil, Plus, UserCheck, UserX } from 'lucide-react';
import { api, errorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import DataTable from '../../components/DataTable';
import { Badge } from '../../components/Badge';
import { useToast } from '../../components/Toast';
import { Button, IconButton, Modal, inputCls } from '../../components/ui';
import PasswordModal from './PasswordModal';
import UserFormModal from './UserFormModal';
import { ROLE, isLocked } from './labels';

const NO_FILTERS = { role_id: '', is_active: '' };

export default function UsersTab() {
    const me = useAuth().user;
    const qc = useQueryClient();
    const toast = useToast();
    const [filters, setFilters] = useState(NO_FILTERS);
    const [form, setForm] = useState(null);       // { user } | {}
    const [pwd, setPwd] = useState(null);
    const [toggling, setToggling] = useState(null);

    const roles = useQuery({ queryKey: ['roles'], queryFn: () => api.get('/roles').then((r) => r.data.data) });

    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''));
    const setF = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));
    const refresh = () => qc.invalidateQueries({ queryKey: ['users'] });

    const unlock = useMutation({
        mutationFn: (u) => api.post(`/users/${u.id}/unlock`),
        onSuccess: () => { refresh(); toast('បានដោះសោគណនី'); },
        onError: (e) => toast(errorMessage(e), 'error'),
    });
    const toggle = useMutation({
        mutationFn: (u) => api.put(`/users/${u.id}`, { is_active: !u.is_active }),
        onSuccess: (_, u) => { refresh(); toast(u.is_active ? 'បានបិទគណនី' : 'បានបើកគណនី'); setToggling(null); },
        onError: (e) => { toast(errorMessage(e), 'error'); setToggling(null); },
    });

    const columns = [
        { key: 'email', label: 'អ៊ីមែល', render: (u) => <span className="font-medium">{u.email}</span> },
        { key: 'employee', label: 'បុគ្គលិក', render: (u) => (u.employee ? (
            <div><p>{u.employee.name_km}</p><p className="text-xs text-app-muted">{u.employee.code}</p></div>
        ) : <span className="text-app-muted">— (គណនីគ្រប់គ្រង)</span>) },
        { key: 'role', label: 'តួនាទី', render: (u) => <Badge tone={ROLE[u.role?.name]?.tone}>{ROLE[u.role?.name]?.label ?? u.role?.name}</Badge> },
        { key: 'status', label: 'ស្ថានភាព', render: (u) => (
            <div className="flex flex-wrap gap-1">
                <Badge tone={u.is_active ? 'good' : 'default'}>{u.is_active ? 'សកម្ម' : 'បានបិទ'}</Badge>
                {isLocked(u) && <Badge tone="bad">ជាប់សោ</Badge>}
            </div>
        ) },
    ];

    return (
        <>
            <DataTable
                queryKey="users"
                url="/users"
                pageSizeKey="pagesize:users"
                columns={columns}
                params={params}
                filtersActive={Object.values(filters).some((v) => v !== '')}
                onReset={() => setFilters(NO_FILTERS)}
                filters={(
                    <>
                        <select value={filters.role_id} onChange={setF('role_id')} className={`${inputCls} !w-auto`}>
                            <option value="">តួនាទីទាំងអស់</option>
                            {(roles.data ?? []).map((r) => <option key={r.id} value={r.id}>{ROLE[r.name]?.label ?? r.name}</option>)}
                        </select>
                        <select value={filters.is_active} onChange={setF('is_active')} className={`${inputCls} !w-auto`}>
                            <option value="">ស្ថានភាពទាំងអស់</option>
                            <option value="true">សកម្ម</option>
                            <option value="false">បានបិទ</option>
                        </select>
                    </>
                )}
                toolbar={<Button icon={Plus} onClick={() => setForm({})}>បន្ថែមគណនី</Button>}
                rowActions={(u) => (
                    <>
                        <IconButton icon={Pencil} label="កែប្រែ" onClick={() => setForm({ user: u })} />
                        <IconButton icon={KeyRound} label="កំណត់ពាក្យសម្ងាត់ថ្មី" onClick={() => setPwd(u)} />
                        {isLocked(u) && <IconButton icon={LockOpen} label="ដោះសោ" onClick={() => unlock.mutate(u)} />}
                        {u.id !== me.id && (
                            <IconButton icon={u.is_active ? UserX : UserCheck} label={u.is_active ? 'បិទគណនី' : 'បើកគណនី'}
                                tone={u.is_active ? 'danger' : 'default'} onClick={() => setToggling(u)} />
                        )}
                    </>
                )}
            />

            {form && <UserFormModal user={form.user ?? null} onClose={() => setForm(null)} />}
            {pwd && <PasswordModal user={pwd} onClose={() => setPwd(null)} />}

            {toggling && (
                <Modal title={toggling.is_active ? 'បញ្ជាក់ការបិទគណនី' : 'បញ្ជាក់ការបើកគណនី'} onClose={() => setToggling(null)}>
                    <p className="text-sm text-app-muted">
                        {toggling.is_active
                            ? <>បិទគណនី <b>{toggling.email}</b>? អ្នកប្រើនឹងត្រូវចាកចេញភ្លាមៗពីគ្រប់ឧបករណ៍ ហើយមិនអាចចូលបានទៀតទេ។</>
                            : <>បើកគណនី <b>{toggling.email}</b> វិញ?</>}
                    </p>
                    <div className="mt-5 flex justify-end gap-2">
                        <Button variant="ghost" onClick={() => setToggling(null)}>បោះបង់</Button>
                        <Button variant={toggling.is_active ? 'danger' : 'primary'} loading={toggle.isPending}
                            onClick={() => toggle.mutate(toggling)}>
                            {toggling.is_active ? 'បិទគណនី' : 'បើកគណនី'}
                        </Button>
                    </div>
                </Modal>
            )}
        </>
    );
}