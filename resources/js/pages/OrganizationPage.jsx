import { useSearchParams } from 'react-router';
import { Briefcase, Clock, MapPin, Network } from 'lucide-react';
import ResourceCrud from '../components/ResourceCrud';
import { branches, departments, positions, shifts } from './organization/configs';

const TABS = [
    { key: 'departments', label: 'ផ្នែក', icon: Network, cfg: departments },
    { key: 'positions', label: 'មុខតំណែង', icon: Briefcase, cfg: positions },
    { key: 'branches', label: 'សាខា', icon: MapPin, cfg: branches },
    { key: 'shifts', label: 'ម៉ោងធ្វើការ', icon: Clock, cfg: shifts },
];

export default function OrganizationPage() {
    const [params, setParams] = useSearchParams();
    const active = TABS.find((t) => t.key === params.get('tab')) ?? TABS[0];

    return (
        <>
            <h2 className="mb-4 text-2xl font-semibold">រចនាសម្ព័ន្ធក្រុមហ៊ុន</h2>

            <div className="mb-4 flex flex-wrap gap-2 border-b border-slate-200">
                {TABS.map(({ key, label, icon: Icon }) => (
                    <button key={key} onClick={() => setParams({ tab: key })}
                        className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
                            active.key === key ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
                        <Icon className="size-4" /> {label}
                    </button>
                ))}
            </div>

            <ResourceCrud key={active.key} cfg={active.cfg} />
        </>
    );
}