import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Inbox, RotateCcw, Search } from 'lucide-react';
import { api, errorMessage } from '../api/client';
import { useDebounce } from '../hooks/useDebounce';
import { Alert, Spinner, inputCls } from './ui';

const SIZES = [10, 25, 50];

export default function DataTable({ queryKey, url, columns, rowActions, toolbar, filters, params = {}, onRowClick, pageSizeKey, renderTop, onReset, filtersActive = false }) {
    const firstSortable = columns.find((c) => c.sortable)?.key ?? '';

    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(() => Number(localStorage.getItem(pageSizeKey)) || 10);
    const [search, setSearch] = useState('');
    const [sortKey, setSortKey] = useState(firstSortable);
    const [dir, setDir] = useState('asc');
    const q = useDebounce(search);
    const paramsKey = JSON.stringify(params);
    const sort = sortKey ? (dir === 'desc' ? `-${sortKey}` : sortKey) : '';
    const dirty = search !== '' || sortKey !== firstSortable || dir !== 'asc' || filtersActive;
    const reset = () => {
        setSearch('');
        setSortKey(firstSortable);
        setDir('asc');
        onReset?.();
    };

    useEffect(() => { setPage(1); }, [q, sort, limit, paramsKey]);

    const { data, isLoading, isFetching, error } = useQuery({
        queryKey: [queryKey, { page, limit, q, sort, params }],
        queryFn: () => api.get(url, {
            params: { page, limit, search: q || undefined, sort: sort || undefined, ...params },
        }).then((r) => r.data),
        placeholderData: keepPreviousData,
    });

    const rows = data?.data ?? [];
    const total = data?.meta?.total ?? 0;
    const pages = Math.max(1, Math.ceil(total / limit));
    const from = total === 0 ? 0 : (page - 1) * limit + 1;
    const to = Math.min(page * limit, total);

    const clickHeader = (key) => {
        if (key === sortKey) setDir((d) => (d === 'asc' ? 'desc' : 'asc'));
        else { setSortKey(key); setDir('asc'); }
    };
    const changeSize = (v) => { localStorage.setItem(pageSizeKey, v); setLimit(v); };

    return (
        <div className="rounded-xl border border-app-border bg-surface shadow-sm">
            {renderTop && data && <div className="border-b border-app-border p-4">{renderTop(data)}</div>}

            <div className="flex flex-wrap items-center gap-3 border-b border-app-border p-4">
                <div className="relative w-full max-w-xs">
                    <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-app-muted" />
                    <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ស្វែងរក..."
                        className={`${inputCls} pl-9`} />
                </div>

                {filters}

                {dirty && (
                    <button type="button" onClick={reset}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-app-border bg-surface px-3 py-2 text-sm text-app-muted transition hover:bg-page hover:text-primary">
                        <RotateCcw className="size-4" /> កំណត់ឡើងវិញ
                    </button>
                )}

                {isFetching && !isLoading && <Spinner label="" />}
                <div className="flex-1" />
                {typeof toolbar === 'function' ? toolbar({ search: q }) : toolbar}
            </div>

            {error && <div className="p-4"><Alert>{errorMessage(error)}</Alert></div>}

            <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead className="bg-page text-app-muted">
                        <tr>
                            {columns.map((c) => {
                                const active = c.sortable && sortKey === c.key;
                                const Icon = !active ? ArrowUpDown : dir === 'asc' ? ArrowUp : ArrowDown;

                                return (
                                    <th key={c.key} className="px-4 py-3 font-medium"
                                        aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                                        {c.sortable ? (
                                            <button type="button" onClick={() => clickHeader(c.key)}
                                                className={`inline-flex items-center gap-1.5 hover:text-app-text ${active ? 'text-primary' : ''}`}>
                                                {c.label}
                                                <Icon className={`size-3.5 ${active ? '' : 'opacity-40'}`} />
                                            </button>
                                        ) : c.label}
                                    </th>
                                );
                            })}
                            {rowActions && <th className="px-4 py-3" />}
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading && (
                            <tr><td colSpan={columns.length + 1} className="px-4 py-10 text-center"><Spinner /></td></tr>
                        )}
                        {!isLoading && rows.length === 0 && (
                            <tr>
                                <td colSpan={columns.length + 1} className="px-4 py-12 text-center text-app-muted">
                                    <Inbox className="mx-auto mb-2 size-8" /> គ្មានទិន្នន័យ
                                </td>
                            </tr>
                        )}
                        {rows.map((row) => (
                            <tr key={row.id} onClick={onRowClick ? () => onRowClick(row) : undefined}
                                className={`border-t border-app-border hover:bg-page/60 ${onRowClick ? 'cursor-pointer' : ''}`}>
                                {columns.map((c) => (
                                    <td key={c.key} className="px-4 py-3">{c.render ? c.render(row) : row[c.key] ?? '—'}</td>
                                ))}
                                {rowActions && (
                                    <td className="px-4 py-2" onClick={(e) => e.stopPropagation()}>
                                        <div className="flex justify-end gap-1">{rowActions(row)}</div>
                                    </td>
                                )}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-app-border p-4 text-sm text-app-muted">
                <span>បង្ហាញ {from}–{to} នៃ {total}</span>
                <div className="flex-1" />
                <label className="flex items-center gap-2">
                    ជួរក្នុងមួយទំព័រ
                    <select value={limit} onChange={(e) => changeSize(Number(e.target.value))} className={`${inputCls} !w-auto !py-1`}>
                        {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                </label>
                <div className="flex items-center gap-1">
                    <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="ទំព័រមុន"
                        className="rounded-lg border border-app-border p-1.5 hover:bg-page disabled:opacity-40"><ChevronLeft className="size-4" /></button>
                    <span className="px-2">{page} / {pages}</span>
                    <button disabled={page >= pages} onClick={() => setPage((p) => p + 1)} aria-label="ទំព័របន្ទាប់"
                        className="rounded-lg border border-app-border p-1.5 hover:bg-page disabled:opacity-40"><ChevronRight className="size-4" /></button>
                </div>
            </div>
        </div>
    );
}