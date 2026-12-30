const num = (v) => (v === '' || v == null ? null : Number(v));

export const leaveTypes = {
    path: 'leave/types', label: 'ប្រភេទច្បាប់', createLabel: 'បន្ថែមប្រភេទច្បាប់',
    columns: [
        { key: 'name', label: 'ឈ្មោះ', sortable: true },
        { key: 'days_per_year', label: 'ថ្ងៃ/ឆ្នាំ', render: (r) => Number(r.days_per_year) },
        { key: 'is_paid', label: 'ប្រាក់ខែ', render: (r) => (r.is_paid ? 'មានប្រាក់ខែ' : 'គ្មានប្រាក់ខែ') },
        { key: 'attachment_after_days', label: 'ត្រូវភ្ជាប់ឯកសារពេលលើស (ថ្ងៃ)',
            render: (r) => (r.attachment_after_days == null ? '—' : Number(r.attachment_after_days)) },
    ],
    fields: [
        { name: 'name', label: 'ឈ្មោះ', type: 'text', maxLength: 100, required: true },
        { name: 'days_per_year', label: 'ចំនួនថ្ងៃក្នុងមួយឆ្នាំ', type: 'number', step: '0.5', min: 0, max: 365, required: true },
        { name: 'is_paid', label: 'ប្រាក់ខែ', type: 'select', required: true,
            options: [['true', 'មានប្រាក់ខែ'], ['false', 'គ្មានប្រាក់ខែ']] },
        { name: 'attachment_after_days', label: 'ត្រូវភ្ជាប់ឯកសារពេលលើស (ថ្ងៃ) ទុកទទេ បើមិនត្រូវការ', type: 'number', step: '0.5', min: 0, max: 365 },
    ],
    defaults: () => ({ name: '', days_per_year: '', is_paid: 'true', attachment_after_days: '' }),
    toForm: (r) => ({
        name: r.name, days_per_year: String(Number(r.days_per_year)), is_paid: String(r.is_paid),
        attachment_after_days: r.attachment_after_days == null ? '' : String(Number(r.attachment_after_days)),
    }),
    toPayload: (v) => ({
        name: v.name.trim(), days_per_year: Number(v.days_per_year), is_paid: v.is_paid === 'true',
        attachment_after_days: num(v.attachment_after_days),
    }),
};

export const holidays = {
    path: 'holidays', label: 'ថ្ងៃឈប់សាធារណៈ', createLabel: 'បន្ថែមថ្ងៃឈប់',
    columns: [
        { key: 'holiday_date', label: 'កាលបរិច្ឆេទ', sortable: true },
        { key: 'weekday', label: 'ថ្ងៃ', render: (r) => ['អាទិត្យ', 'ច័ន្ទ', 'អង្គារ', 'ពុធ', 'ព្រហស្បតិ៍', 'សុក្រ', 'សៅរ៍']
            [new Date(`${r.holiday_date}T00:00:00Z`).getUTCDay()] },
        { key: 'name', label: 'ឈ្មោះ', sortable: true },
    ],
    fields: [
        { name: 'holiday_date', label: 'កាលបរិច្ឆេទ', type: 'date', required: true },
        { name: 'name', label: 'ឈ្មោះ', type: 'text', maxLength: 150, required: true },
    ],
    defaults: () => ({ holiday_date: '', name: '' }),
    toForm: (r) => ({ holiday_date: r.holiday_date, name: r.name }),
    toPayload: (v) => ({ holiday_date: v.holiday_date, name: v.name.trim() }),
};