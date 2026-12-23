import axios from 'axios';

const KEY = { access: 'hr_access', refresh: 'hr_refresh' };

export const tokens = {
    get access() { return sessionStorage.getItem(KEY.access); },
    get refresh() { return sessionStorage.getItem(KEY.refresh); },
    set(access, refresh) {
        sessionStorage.setItem(KEY.access, access);
        sessionStorage.setItem(KEY.refresh, refresh);
    },
    clear() {
        sessionStorage.removeItem(KEY.access);
        sessionStorage.removeItem(KEY.refresh);
    },
};

export const api = axios.create({ baseURL: '/api/v1', headers: { Accept: 'application/json' } });

api.interceptors.request.use((cfg) => {
    if (tokens.access) cfg.headers.Authorization = `Bearer ${tokens.access}`;
    return cfg;
});

let refreshing = null; // request ច្រើនដែលជាប់ 401 ព្រមគ្នា ចែករំលែក refresh តែមួយ

api.interceptors.response.use(
    (res) => res,
    async (error) => {
        const { response, config } = error;
        const skip = ['/auth/login', '/auth/refresh'].some((p) => config?.url?.startsWith(p));

        if (response?.status !== 401 || !config || config._retry || skip || !tokens.refresh) {
            return Promise.reject(error);
        }
        config._retry = true;

        try {
            refreshing ??= axios
                .post('/api/v1/auth/refresh', { refresh_token: tokens.refresh }, { headers: { Accept: 'application/json' } })
                .finally(() => { refreshing = null; });

            const { data } = await refreshing;
            tokens.set(data.data.access_token, data.data.refresh_token);
            config.headers.Authorization = `Bearer ${data.data.access_token}`;
            return api(config);
        } catch {
            tokens.clear();
            window.dispatchEvent(new Event('auth:logout'));
            return Promise.reject(error);
        }
    },
);

export const errorMessage = (e) => e?.response?.data?.message || e?.message || 'មានបញ្ហាក្នុងការតភ្ជាប់';
export const fieldErrors = (e) => e?.response?.data?.errors || {};