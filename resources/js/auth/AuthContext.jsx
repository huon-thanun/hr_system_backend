import { createContext, useContext, useEffect, useState } from 'react';
import { api, tokens } from '../api/client';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(Boolean(tokens.access));

    useEffect(() => {
        if (!tokens.access) return;
        api.get('/auth/me')
            .then((r) => setUser(r.data.data))
            .catch(() => tokens.clear())
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        const onLogout = () => setUser(null);
        window.addEventListener('auth:logout', onLogout);
        return () => window.removeEventListener('auth:logout', onLogout);
    }, []);

    const logout = async () => {
        try { await api.post('/auth/logout'); } catch { /* ignore */ }
        tokens.clear();
        setUser(null);
    };

    const login = async (email, password) => {
        const { data } = await api.post('/auth/login', { email, password });
        tokens.set(data.data.access_token, data.data.refresh_token);

        if (data.data.user.role.name === 'staff') {
            await logout();
            throw new Error('គណនីបុគ្គលិកប្រើបានតែលើកម្មវិធីទូរស័ព្ទប៉ុណ្ណោះ');
        }
        setUser(data.data.user);
    };

    const can = (...perms) => perms.some((p) => user?.permissions?.includes(p));

    return (
        <AuthContext.Provider value={{ user, loading, login, logout, can }}>
            {children}
        </AuthContext.Provider>
    );
}