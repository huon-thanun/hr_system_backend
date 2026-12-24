const t = (v) => (v ? v.slice(0, 5) : '');
const num = (v) => (v === '' || v == null ? null : Number(v));
const DAYS = [[1, 'ច'], [2, 'អ'], [3, 'ពុ'], [4, 'ព្រ'], [5, 'សុ'], [6, 'សៅ'], [7, 'អា']];
const DAY = Object.fromEntries(DAYS);

const codeName = {
    columns: [
        { key: 'code', label: 'កូដ', sortable: true },
        { key: 'name', label: 'ឈ្មោះ', sortable: true },
    ],
    sortOptions: [{ key: 'name', label: 'ឈ្មោះ' }, { key: 'code', label: 'កូដ' }],
    defaultSort: 'name',
    fields: [
        { name: 'code', label: 'កូដ', type: 'text', maxLength: 20, required: true },
        { name: 'name', label: 'ឈ្មោះ', type: 'text', maxLength: 150, required: true },
    ],
    defaults: () => ({ code: '', name: '' }),
    toForm: (r) => ({ code: r.code, name: r.name }),
    toPayload: (v) => ({ code: v.code.trim(), name: v.name.trim() }),
};

export const departments = { ...codeName, path: 'departments', label: 'ផ្នែក', createLabel: 'បន្ថែមផ្នែក' };
export const positions = { ...codeName, path: 'positions', label: 'មុខតំណែង', createLabel: 'បន្ថែមមុខតំណែង' };

export const branches = {
    path: 'branches', label: 'សាខា', createLabel: 'បន្ថែមសាខា',
    columns: [
        { key: 'code', label: 'កូដ', sortable: true },
        { key: 'name', label: 'ឈ្មោះ', sortable: true },
        { key: 'gps', label: 'ទីតាំង GPS', render: (r) => (r.latitude != null && r.longitude != null
            ? `${Number(r.latitude)}, ${Number(r.longitude)}` : 'មិនទាន់កំណត់') },
        { key: 'radius_m', label: 'កាំចុះវត្តមាន (ម៉ែត្រ)' },
    ],
    sortOptions: [{ key: 'name', label: 'ឈ្មោះ' }, { key: 'code', label: 'កូដ' }],
    defaultSort: 'name',
    fields: [
        { name: 'code', label: 'កូដ', type: 'text', maxLength: 20, required: true },
        { name: 'name', label: 'ឈ្មោះ', type: 'text', maxLength: 150, required: true },
        { name: 'latitude', label: 'រយៈទទឹង (Latitude)', type: 'number', step: 'any', min: -90, max: 90 },
        { name: 'longitude', label: 'រយៈបណ្តោយ (Longitude)', type: 'number', step: 'any', min: -180, max: 180 },
        { name: 'radius_m', label: 'កាំអនុញ្ញាតចុះវត្តមាន (ម៉ែត្រ)', type: 'number', min: 10, max: 5000, required: true },
    ],
    defaults: () => ({ code: '', name: '', latitude: '', longitude: '', radius_m: 100 }),
    toForm: (r) => ({
        code: r.code, name: r.name,
        latitude: r.latitude == null ? '' : String(Number(r.latitude)),
        longitude: r.longitude == null ? '' : String(Number(r.longitude)),
        radius_m: r.radius_m,
    }),
    toPayload: (v) => ({
        code: v.code.trim(), name: v.name.trim(),
        latitude: num(v.latitude), longitude: num(v.longitude), radius_m: Number(v.radius_m),
    }),
};

export const shifts = {
    path: 'shifts', label: 'ម៉ោងធ្វើការ', createLabel: 'បន្ថែមម៉ោងធ្វើការ',
    columns: [
        { key: 'name', label: 'ឈ្មោះ', sortable: true },
        { key: 'hours', label: 'ម៉ោង', render: (r) => `${t(r.start_time)} – ${t(r.end_time)}` },
        { key: 'late_after', label: 'យឺតក្រោយម៉ោង', render: (r) => t(r.late_after) },
        { key: 'work_days', label: 'ថ្ងៃធ្វើការ', render: (r) => (r.work_days ?? []).map((d) => DAY[d]).join(' · ') },
    ],
    sortOptions: [{ key: 'name', label: 'ឈ្មោះ' }],
    defaultSort: 'name',
    fields: [
        { name: 'name', label: 'ឈ្មោះ', type: 'text', maxLength: 100, required: true },
        { name: 'start_time', label: 'ម៉ោងចូល', type: 'time', required: true },
        { name: 'end_time', label: 'ម៉ោងចេញ', type: 'time', required: true },
        { name: 'late_after', label: 'ចូលក្រោយម៉ោងនេះចាត់ទុកថាយឺត', type: 'time', required: true },
        { name: 'work_days', label: 'ថ្ងៃធ្វើការ', type: 'weekdays', days: DAYS, required: true },
    ],
    defaults: () => ({ name: '', start_time: '08:00', end_time: '17:00', late_after: '08:15', work_days: [1, 2, 3, 4, 5] }),
    toForm: (r) => ({
        name: r.name, start_time: t(r.start_time), end_time: t(r.end_time),
        late_after: t(r.late_after), work_days: r.work_days ?? [],
    }),
    // រក្សា day_overrides ដែលមានស្រាប់ មិនឱ្យបាត់ពេលកែ
    toPayload: (v, row) => ({
        name: v.name.trim(), start_time: v.start_time, end_time: v.end_time, late_after: v.late_after,
        work_days: v.work_days, day_overrides: row?.day_overrides ?? null,
    }),
};