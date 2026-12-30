export const ROLE = {
    super_admin: { label: 'Super Admin', tone: 'bad' },
    hr: { label: 'HR', tone: 'info' },
    manager: { label: 'Manager', tone: 'warn' },
    staff: { label: 'Staff', tone: 'default' },
};

export const GROUPS = [
    ['dashboard', 'ផ្ទាំងគ្រប់គ្រង'], ['employees', 'បុគ្គលិក'], ['organization', 'រចនាសម្ព័ន្ធក្រុមហ៊ុន'],
    ['attendance', 'វត្តមាន'], ['leave', 'ច្បាប់ឈប់សម្រាក'], ['payroll', 'ប្រាក់ខែ'], ['payslips', 'ប័ណ្ណប្រាក់ខែ'],
    ['announcements', 'សេចក្ដីជូនដំណឹង'], ['reports', 'របាយការណ៍'], ['audit', 'កំណត់ត្រាសកម្មភាព'],
    ['users', 'អ្នកប្រើ និងសិទ្ធិ'],
];

export const PERM = {
    'dashboard.view_own': 'មើលផ្ទាំងផ្ទាល់ខ្លួន',
    'dashboard.view_team': 'មើលផ្ទាំងក្រុមខ្លួន',
    'dashboard.view_all': 'មើលផ្ទាំងទាំងអស់',
    'employees.view_own': 'មើលប្រវត្តិរូបខ្លួន',
    'employees.view_team': 'មើលបុគ្គលិកក្រុមខ្លួន',
    'employees.view_all': 'មើលបុគ្គលិកទាំងអស់',
    'employees.manage': 'បន្ថែម/កែ/លុបបុគ្គលិក និងមើលប្រាក់ខែ',
    'organization.manage': 'គ្រប់គ្រងផ្នែក មុខតំណែង សាខា ម៉ោងធ្វើការ ប្រភេទច្បាប់ ថ្ងៃឈប់',
    'attendance.check': 'ចុះវត្តមាន (ចូល/ចេញ)',
    'attendance.view_own': 'មើលវត្តមានខ្លួន',
    'attendance.view_team': 'មើលវត្តមានក្រុមខ្លួន',
    'attendance.view_all': 'មើលវត្តមានទាំងអស់',
    'attendance.adjust': 'កែតម្រូវវត្តមាន',
    'leave.request': 'ស្នើច្បាប់',
    'leave.view_all': 'មើលសំណើច្បាប់ទាំងអស់',
    'leave.approve_team': 'អនុម័តច្បាប់ក្រុមខ្លួន (ជំហាន Manager)',
    'leave.approve_all': 'អនុម័តច្បាប់ជំហាន HR និងកែសមតុល្យ',
    'leave.approve_hr': 'អនុម័តជំនួសគ្រប់ជំហាន (Super Admin)',
    'payroll.manage': 'គ្រប់គ្រងប្រាក់ខែ',
    'payslips.view_own': 'មើលប័ណ្ណប្រាក់ខែខ្លួន',
    'announcements.view': 'មើលសេចក្ដីជូនដំណឹង',
    'announcements.create': 'បង្កើតសេចក្ដីជូនដំណឹង',
    'announcements.manage': 'គ្រប់គ្រងសេចក្ដីជូនដំណឹងទាំងអស់',
    'reports.view_team': 'មើលរបាយការណ៍ក្រុមខ្លួន',
    'reports.view_all': 'មើលរបាយការណ៍ទាំងអស់',
    'audit.view': 'មើលកំណត់ត្រាសកម្មភាព',
    'users.manage': 'គ្រប់គ្រងអ្នកប្រើ និងសិទ្ធិ',
};

export const DANGEROUS = ['users.manage', 'employees.manage', 'leave.approve_hr', 'payroll.manage'];

export const isLocked = (u) => Boolean(u.locked_until) && new Date(u.locked_until) > new Date();