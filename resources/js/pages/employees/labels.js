export const STATUS = {
    active: { label: 'កំពុងធ្វើការ', tone: 'good' },
    probation: { label: 'សាកល្បង', tone: 'info' },
    suspended: { label: 'ព្យួរ', tone: 'warn' },
    resigned: { label: 'លាឈប់', tone: 'default' },
};
export const GENDER = { male: 'ប្រុស', female: 'ស្រី', other: 'ផ្សេងៗ' };
export const CATEGORY = { photo: 'រូបថត', document: 'ឯកសារ', leave: 'ឯកសារច្បាប់' };

export const FIELD = {
    code: 'លេខកូដ', name_km: 'ឈ្មោះ (ខ្មែរ)', name_en: 'ឈ្មោះ (អង់គ្លេស)', gender: 'ភេទ',
    birth_date: 'ថ្ងៃកំណើត', phone: 'ទូរស័ព្ទ', address: 'អាសយដ្ឋាន', branch_id: 'សាខា',
    department_id: 'ផ្នែក', position_id: 'មុខតំណែង', shift_id: 'ម៉ោងធ្វើការ', manager_id: 'អ្នកគ្រប់គ្រង',
    join_date: 'ថ្ងៃចូលធ្វើការ', base_salary: 'ប្រាក់ខែគោល', status: 'ស្ថានភាព',
};

export const dateTime = (s) => (s
    ? new Date(s.includes('T') ? s : `${s.replace(' ', 'T')}Z`)
        .toLocaleString('en-GB', { timeZone: 'Asia/Phnom_Penh', dateStyle: 'medium', timeStyle: 'short' })
    : '—');

export const fileSize = (n) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
export const money = (v) => (v == null ? '—' : Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export const personLabel = (e) => `${e.code} · ${e.name_km || e.name_en}`;