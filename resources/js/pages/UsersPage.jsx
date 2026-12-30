import { useSearchParams } from 'react-router';
import { Shield, Users } from 'lucide-react';
import UsersTab from './users/UsersTab';
import RolesMatrix from './users/RolesMatrix';

const TABS = [
    { key: 'users', label: 'អ្នកប្រើ', icon: Users, render: () => <UsersTab /> },
    { key: 'roles', label: 'តួនាទី និងសិទ្ធិ', icon: Shield, render: () => <RolesMatrix /> },
];

export default function UsersPage() {
    const [params, setParams] = useSearchParams();
    const active = TABS.find((t) => t.key === params.get('tab')) ?? TABS[0];

    return (
        <>
            <h2 className="mb-4 text-2xl font-semibold">អ្នកប្រើ និងសិទ្ធិ</h2>

            <div className="mb-4 flex flex-wrap gap-2 border-b border-app-border">
                {TABS.map(({ key, label, icon: Icon }) => (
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