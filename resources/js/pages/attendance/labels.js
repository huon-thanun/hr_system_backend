export const STATUS = {
    normal: { label: 'ធម្មតា', tone: 'good' },
    late: { label: 'យឺត', tone: 'warn' },
    absent: { label: 'អវត្តមាន', tone: 'bad' },
    on_leave: { label: 'ច្បាប់', tone: 'info' },
};

export const timeOf = (iso) => (iso
    ? new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Phnom_Penh', hour: '2-digit', minute: '2-digit' })
    : '');