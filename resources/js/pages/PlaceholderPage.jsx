import { Wrench } from 'lucide-react';
import { Card } from '../components/ui';

export default function PlaceholderPage({ title }) {
    return (
        <>
            <h2 className="mb-4 text-2xl font-semibold">{title}</h2>
            <Card>
                <div className="flex items-center gap-3 text-slate-500">
                    <Wrench className="size-5" /> ទំព័រនេះនឹងត្រូវបង្កើតក្នុងជំហានបន្ទាប់។
                </div>
            </Card>
        </>
    );
}