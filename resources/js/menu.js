import { Building2, CalendarDays, Clock, FileText, LayoutDashboard, ShieldCheck, Users } from 'lucide-react';

export const MENU = [
    { path: '/', label: 'ផ្ទាំងគ្រប់គ្រង', icon: LayoutDashboard, perms: null },
    { path: '/employees', label: 'បុគ្គលិក', icon: Users, perms: ['employees.view_all', 'employees.view_team'] },
    { path: '/attendance', label: 'វត្តមាន', icon: Clock, perms: ['attendance.view_all', 'attendance.view_team'] },
    { path: '/leave', label: 'ច្បាប់ឈប់សម្រាក', icon: CalendarDays, perms: ['leave.view_all', 'leave.approve_team'] },
    { path: '/organization', label: 'រចនាសម្ព័ន្ធក្រុមហ៊ុន', icon: Building2, perms: ['organization.manage'] },
    { path: '/reports', label: 'របាយការណ៍', icon: FileText, perms: ['reports.view_all', 'reports.view_team'] },
    { path: '/users', label: 'អ្នកប្រើ និងសិទ្ធិ', icon: ShieldCheck, perms: ['users.manage'] },
];