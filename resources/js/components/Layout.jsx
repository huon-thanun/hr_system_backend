import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { ChevronRight, LogOut, Menu as MenuIcon } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { MENU } from '../menu';

const ROLE = { super_admin: 'Super Admin', hr: 'HR', manager: 'Manager' };

export default function Layout() {
    const { user, logout, can } = useAuth();
    const [collapsed, setCollapsed] = useState(() => window.innerWidth < 1100);
    const { pathname } = useLocation();

    const items = MENU.filter((m) => !m.perms || can(...m.perms));
    const current = MENU.find((m) => (m.path === '/' ? pathname === '/' : pathname.startsWith(m.path)));

    return (
        <div className="flex min-h-full">
            <aside className={`${collapsed ? 'w-[72px]' : 'w-64'} sticky top-0 h-screen shrink-0 overflow-y-auto bg-slate-900 text-slate-300 transition-[width] duration-200`}>
                <div className="flex h-16 items-center gap-3 px-4 text-white">
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-indigo-500 font-semibold">HR</span>
                    {!collapsed && <span className="font-semibold">HR Admin</span>}
                </div>

                <nav className="space-y-1 px-3 py-2">
                    {items.map(({ path, label, icon: Icon }) => (
                        <NavLink key={path} to={path} end={path === '/'} title={label}
                            className={({ isActive }) =>
                                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                                    isActive ? 'bg-indigo-500 text-white' : 'hover:bg-white/10 hover:text-white'
                                } ${collapsed ? 'justify-center' : ''}`}>
                            <Icon className="size-5 shrink-0" />
                            {!collapsed && <span className="truncate">{label}</span>}
                        </NavLink>
                    ))}
                </nav>
            </aside>

            <div className="flex min-w-0 flex-1 flex-col">
                <header className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b border-slate-200 bg-white px-4">
                    <button onClick={() => setCollapsed((v) => !v)} aria-label="បត់ម៉ឺនុយ"
                        className="rounded-lg p-2 text-slate-600 hover:bg-slate-100">
                        <MenuIcon className="size-5" />
                    </button>

                    <div className="flex-1" />

                    <div className="flex items-center gap-3">
                        <span className="grid size-9 place-items-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-600">
                            {user.email[0].toUpperCase()}
                        </span>
                        <div className="hidden text-right leading-tight sm:block">
                            <p className="text-sm font-medium">{user.email}</p>
                            <p className="text-xs text-slate-500">{ROLE[user.role.name] ?? user.role.name}</p>
                        </div>
                        <button onClick={logout}
                            className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50">
                            <LogOut className="size-4" /> <span className="hidden sm:inline">ចាកចេញ</span>
                        </button>
                    </div>
                </header>

                <nav className="flex items-center gap-1 px-6 pt-4 text-sm text-slate-500">
                    <span>ទំព័រដើម</span>
                    {current && current.path !== '/' && (
                        <>
                            <ChevronRight className="size-4" />
                            <span className="text-slate-700">{current.label}</span>
                        </>
                    )}
                </nav>

                <main className="flex-1 p-6"><Outlet /></main>
            </div>
        </div>
    );
}