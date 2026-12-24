import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';

const list = (path) => api.get(`/${path}`, { params: { limit: 100, sort: 'name' } }).then((r) => r.data.data);

export function useLookups() {
    const opts = { staleTime: 5 * 60_000 };
    const branches = useQuery({ queryKey: ['branches', 'lookup'], queryFn: () => list('branches'), ...opts });
    const departments = useQuery({ queryKey: ['departments', 'lookup'], queryFn: () => list('departments'), ...opts });
    const positions = useQuery({ queryKey: ['positions', 'lookup'], queryFn: () => list('positions'), ...opts });
    const shifts = useQuery({ queryKey: ['shifts', 'lookup'], queryFn: () => list('shifts'), ...opts });

    return {
        branches: branches.data ?? [],
        departments: departments.data ?? [],
        positions: positions.data ?? [],
        shifts: shifts.data ?? [],
        loading: [branches, departments, positions, shifts].some((q) => q.isLoading),
    };
}