import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, Minus, Plus, Save, TriangleAlert } from 'lucide-react';
import { api, errorMessage } from '../../api/client';
import { useToast } from '../../components/Toast';
import { Alert, Button, Card, Modal, Spinner } from '../../components/ui';
import { DANGEROUS, GROUPS, PERM, ROLE } from './labels';

const ORDER = Object.keys(ROLE);
const PERM_ORDER = Object.keys(PERM);

export default function RolesMatrix() {
    const qc = useQueryClient();
    const toast = useToast();
    const [draft, setDraft] = useState(null);
    const [confirming, setConfirming] = useState(false);

    const rolesQ = useQuery({ queryKey: ['roles'], queryFn: () => api.get('/roles').then((r) => r.data.data) });
    const permsQ = useQuery({ queryKey: ['permissions'], queryFn: () => api.get('/permissions').then((r) => r.data.data), staleTime: 5 * 60_000 });

    const roles = useMemo(() => [...(rolesQ.data ?? [])].sort((a, b) => {
        const ia = ORDER.indexOf(a.name); const ib = ORDER.indexOf(b.name);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    }), [rolesQ.data]);

    const original = useMemo(
        () => Object.fromEntries(roles.map((r) => [r.id, new Set(r.permissions.map((p) => p.id))])),
        [roles],
    );
    const current = draft ?? original;
    const perms = permsQ.data ?? [];
    const byId = Object.fromEntries(perms.map((p) => [p.id, p.name]));
    const editable = roles.filter((r) => r.name !== 'super_admin');

    const changes = editable.map((r) => {
        const cur = current[r.id] ?? new Set();
        const old = original[r.id] ?? new Set();
        return {
            role: r,
            added: [...cur].filter((id) => !old.has(id)),
            removed: [...old].filter((id) => !cur.has(id)),
        };
    }).filter((c) => c.added.length || c.removed.length);
    const total = changes.reduce((s, c) => s + c.added.length + c.removed.length, 0);
    const risky = changes.flatMap((c) => c.added.filter((id) => DANGEROUS.includes(byId[id])).map((id) => ({ role: c.role, name: byId[id] })));

    const toggle = (roleId, permId) => setDraft((d) => {
        const base = d ?? Object.fromEntries(Object.entries(original).map(([k, v]) => [k, new Set(v)]));
        const next = { ...base, [roleId]: new Set(base[roleId]) };
        if (next[roleId].has(permId)) next[roleId].delete(permId); else next[roleId].add(permId);
        return next;
    });

    const save = useMutation({
        mutationFn: async () => {
            for (const c of changes) {
                // eslint-disable-next-line no-await-in-loop
                await api.put(`/roles/${c.role.id}/permissions`, { permission_ids: [...current[c.role.id]] });
            }
        },
        onSuccess: () => { setDraft(null); setConfirming(false); toast('បានរក្សាទុកសិទ្ធិ'); },
        onError: (e) => { setConfirming(false); toast(errorMessage(e), 'error'); },
        onSettled: () => qc.invalidateQueries({ queryKey: ['roles'] }),
    });

    if (rolesQ.isLoading || permsQ.isLoading) return <Spinner />;
    if (rolesQ.error || permsQ.error) return <Alert>{errorMessage(rolesQ.error ?? permsQ.error)}</Alert>;

    const groups = GROUPS.map(([key, label]) => ({
        key, label,
        items: perms.filter((p) => p.name.startsWith(`${key}.`))
            .sort((a, b) => PERM_ORDER.indexOf(a.name) - PERM_ORDER.indexOf(b.name)),
    }));
    const known = new Set(GROUPS.map(([k]) => k));
    const other = perms.filter((p) => !known.has(p.name.split('.')[0]));
    if (other.length) groups.push({ key: 'other', label: 'ផ្សេងៗ', items: other });

    return (
        <>
            <Card className="!p-0 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-page text-app-muted">
                            <tr>
                                <th className="px-4 py-3 font-medium">សិទ្ធិ</th>
                                {roles.map((r) => (
                                    <th key={r.id} className="px-4 py-3 text-center font-medium">
                                        <div className="flex flex-col items-center gap-1">
                                            <span className="inline-flex items-center gap-1 text-app-text">
                                                {r.name === 'super_admin' && <Lock className="size-3.5" />}
                                                {ROLE[r.name]?.label ?? r.name}
                                            </span>
                                            <span className="text-xs">{(current[r.id] ?? new Set()).size} សិទ្ធិ</span>
                                        </div>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {groups.filter((g) => g.items.length).map((g) => (
                                <FragmentRows key={g.key} group={g} roles={roles} current={current} toggle={toggle} original={original} />
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>

            <p className="mt-3 text-xs text-app-muted">
                Super Admin មានសិទ្ធិទាំងអស់ ហើយកែមិនបានទេ។ ការផ្លាស់ប្តូរមានប្រសិទ្ធភាពលើ API ភ្លាមៗ ប៉ុន្តែម៉ឺនុយរបស់អ្នកប្រើដែលកំពុងចូលនឹងប្តូរបន្ទាប់ពីគាត់ចូលម្តងទៀត។
            </p>

            {total > 0 && (
                <div className="sticky bottom-4 z-10 mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-primary-ring bg-primary-soft p-4 shadow-lg">
                    <span className="text-sm font-medium text-primary-strong">មានការផ្លាស់ប្តូរ {total} ចំណុច ក្នុង {changes.length} តួនាទី</span>
                    <div className="flex-1" />
                    <Button variant="ghost" onClick={() => setDraft(null)}>បោះបង់</Button>
                    <Button icon={Save} onClick={() => setConfirming(true)}>រក្សាទុក</Button>
                </div>
            )}

            {confirming && (
                <Modal wide title="បញ្ជាក់ការផ្លាស់ប្តូរសិទ្ធិ" onClose={() => setConfirming(false)}>
                    {risky.length > 0 && (
                        <div className="mb-4 flex gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-app-text">
                            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
                            <span>
                                អ្នកកំពុងផ្តល់សិទ្ធិសំខាន់៖{' '}
                                {risky.map((x) => `${ROLE[x.role.name]?.label ?? x.role.name}: ${PERM[x.name] ?? x.name}`).join(' · ')}
                            </span>
                        </div>
                    )}
                    <div className="max-h-80 space-y-4 overflow-y-auto">
                        {changes.map((c) => (
                            <div key={c.role.id}>
                                <h4 className="mb-1 font-semibold">{ROLE[c.role.name]?.label ?? c.role.name}</h4>
                                <ul className="space-y-1 text-sm">
                                    {c.added.map((id) => (
                                        <li key={id} className="flex items-center gap-2 text-success"><Plus className="size-4" /> {PERM[byId[id]] ?? byId[id]}</li>
                                    ))}
                                    {c.removed.map((id) => (
                                        <li key={id} className="flex items-center gap-2 text-danger"><Minus className="size-4" /> {PERM[byId[id]] ?? byId[id]}</li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                    <div className="mt-5 flex justify-end gap-2">
                        <Button variant="ghost" onClick={() => setConfirming(false)}>ត្រឡប់ក្រោយ</Button>
                        <Button loading={save.isPending} onClick={() => save.mutate()}>បញ្ជាក់ និងរក្សាទុក</Button>
                    </div>
                </Modal>
            )}
        </>
    );
}

function FragmentRows({ group, roles, current, toggle, original }) {
    return (
        <>
            <tr className="bg-page/70">
                <td colSpan={roles.length + 1} className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-app-muted">{group.label}</td>
            </tr>
            {group.items.map((p) => (
                <tr key={p.id} className="border-t border-app-border">
                    <td className="px-4 py-2.5">
                        <p>{PERM[p.name] ?? p.name}</p>
                        <p className="text-xs text-app-muted">{p.name}</p>
                    </td>
                    {roles.map((r) => {
                        const locked = r.name === 'super_admin';
                        const checked = locked || (current[r.id]?.has(p.id) ?? false);
                        const changed = !locked && checked !== (original[r.id]?.has(p.id) ?? false);
                        return (
                            <td key={r.id} className={`px-4 py-2.5 text-center ${changed ? 'bg-primary-soft' : ''}`}>
                                <input type="checkbox" className="size-4 accent-primary disabled:opacity-50" checked={checked}
                                    disabled={locked} onChange={() => toggle(r.id, p.id)}
                                    aria-label={`${ROLE[r.name]?.label ?? r.name}: ${PERM[p.name] ?? p.name}`} />
                            </td>
                        );
                    })}
                </tr>
            ))}
        </>
    );
}