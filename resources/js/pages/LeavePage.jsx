import { useSearchParams } from 'react-router';
import { CalendarDays, ClipboardList, Scale, Tags } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import ResourceCrud from '../components/ResourceCrud';
import RequestsTab from './leave/RequestsTab';
import BalancesTab from './leave/BalancesTab';
import { holidays, leaveTypes } from './leave/configs';

const TABS = [
    { key: 'requests', label: 'សំណើច្បាប់', icon: ClipboardList, perms: null, render: () => <RequestsTab /> },
    { key: 'balances', label: 'សមតុល្យច្បាប់', icon: Scale, perms: ['leave.approve_all'], render: () => <BalancesTab /> },
    { key: 'types', label: 'ប្រភេទច្បាប់', icon: Tags, perms: ['organization.manage'], render: () => <ResourceCrud cfg={leaveTypes} /> },
    { key: 'holidays', label: 'ថ្ងៃឈប់សាធារណៈ', icon: CalendarDays, perms: ['organization.manage'], render: () => <ResourceCrud cfg={holidays} /> },
];

export default function LeavePage() {
    const { can } = useAuth();
    const [params, setParams] = useSearchParams();
    const tabs = TABS.filter((t) => !t.perms || can(...t.perms));
    const active = tabs.find((t) => t.key === params.get('tab')) ?? tabs[0];

    return (
        <>
            <h2 className="mb-4 text-2xl font-semibold">ច្បាប់ឈប់សម្រាក</h2>

            <div className="mb-4 flex flex-wrap gap-2 border-b border-app-border">
                {tabs.map(({ key, label, icon: Icon }) => (
                    <button key={key} onClick={() => setParams({ tab: key })}
                        className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
                            active.key === key ? 'border-primary text-primary' : 'border-transparent text-app-muted hover:text-app-text'}`}>
                        <Icon className="size-4" /> {label}
                    </button>
                ))}
            </div>

            <div key={active.key}>{active.render()}</div>
        </>
    );
}