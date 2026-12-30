const pad = (n) => String(n).padStart(2, '0');
const parse = (d) => new Date(`${d}T00:00:00Z`);

export const todayPP = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

export const addDays = (d, n) => {
    const t = parse(d);
    t.setUTCDate(t.getUTCDate() + n);
    return t.toISOString().slice(0, 10);
};

export const diffDays = (from, to) => Math.round((parse(to) - parse(from)) / 86400000);

export const monthRange = (ym) => {
    const [y, m] = ym.split('-').map(Number);
    return { from: `${ym}-01`, to: `${ym}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}` };
};

export const addMonths = (ym, n) => {
    const [y, m] = ym.split('-').map(Number);
    const t = new Date(Date.UTC(y, m - 1 + n, 1));
    return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}`;
};