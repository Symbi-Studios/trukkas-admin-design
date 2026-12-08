import { baseApi, unwrapApiResponseData } from '../../api/baseApi.js';

// What each Trukkas admin level (SUPER_ADMIN / OPS_ADMIN / FINANCE_ADMIN) can see and do, per console module.
// The levels are fixed by the backend's route guards; GET /admin/roles/access-levels publishes every admin
// route and the levels allowed to call it. The console groups those routes into the modules people know.
// This only shapes what the console shows. The backend stays the authority and refuses anything else.

export const ADMIN_LEVELS = [
  { code: 'SUPER_ADMIN', label: 'Super Admin' },
  { code: 'OPS_ADMIN', label: 'Operations Admin' },
  { code: 'FINANCE_ADMIN', label: 'Finance Admin' },
];

export const ACCESS_AREAS = [
  { key: 'dashboard', label: 'Dashboard', icon: 'layout-dashboard', modules: ['overview'], navIds: ['dashboard'] },
  { key: 'operations', label: 'Jobs, trips & bids', icon: 'package', modules: ['jobs', 'trips', 'bids', 'tracking', 'triangulation'], navIds: ['operations-overview', 'jobs', 'trips', 'bids', 'triangulation', 'tracking'] },
  { key: 'documents', label: 'Documents', icon: 'file-text', modules: ['doc-review', 'company-documents', 'exporter-licenses', 'kyb'], navIds: ['documents'] },
  { key: 'users', label: 'Drivers, companies & forwarders', icon: 'users', modules: ['users', 'truckers', 'drivers'], navIds: ['users-overview', 'drivers', 'companies', 'forwarders'] },
  { key: 'fleet', label: 'Trucks & maintenance', icon: 'truck', modules: ['trucks', 'maintenance'], navIds: ['fleet', 'maintenance'] },
  { key: 'finance', label: 'Escrow, wallets & payouts', icon: 'wallet', modules: ['escrow', 'payments', 'payouts', 'payout-requests', 'withdrawals', 'settlements', 'disputes'], navIds: ['finance-overview', 'wallets', 'user-wallets', 'payouts', 'transactions'] },
  { key: 'demurrage', label: 'Demurrage', icon: 'hourglass', modules: ['demurrage'], navIds: ['demurrage'] },
  { key: 'pricing', label: 'Pricing, fees & rates', icon: 'tag', modules: ['pricing', 'fees'], navIds: ['pricing', 'revenue', 'rates', 'fees'] },
  { key: 'verification', label: 'Verification', icon: 'shield-check', modules: ['verification'], navIds: ['verification'] },
  { key: 'audit', label: 'Audit logs', icon: 'scroll-text', modules: ['audit-logs', 'system-events'], navIds: ['audit'] },
  { key: 'reports', label: 'Reports & analytics', icon: 'chart-column', modules: ['reports'], navIds: ['reports'] },
  { key: 'support', label: 'Support, help center & ratings', icon: 'ticket', modules: ['support', 'faq', 'knowledge-base', 'feedback', 'notifications'], navIds: ['tickets', 'knowledge-base', 'faq', 'announcements', 'feedback', 'reviews', 'notifications'] },
  { key: 'admins', label: 'User management', icon: 'users-round', modules: ['user-management', 'admins', 'team-members'], navIds: ['users'] },
  { key: 'roles', label: 'Roles & permissions', icon: 'key-round', modules: ['roles', 'permissions'], navIds: ['roles'] },
  { key: 'settings', label: 'System settings', icon: 'settings', modules: ['settings', 'config', 'reference', 'security', 'sessions', 'platform', 'data-protection', 'data-export-requests', 'system'], navIds: ['settings'] },
];

// Sign-in, your own profile and the test push belong to every admin and aren't a module.
const ACCOUNT_MODULES = new Set(['auth', 'profile', 'test-push']);
const CODES = ADMIN_LEVELS.map((level) => level.code);
const text = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null);

export const ACCESS_LABELS = {
  full: { label: 'Full access', tone: 'success' },
  most: { label: 'Limited', tone: 'info' },
  view: { label: 'View only', tone: 'neutral' },
  none: { label: 'No access', tone: 'danger' },
};

function accessFor(routes, code) {
  const allowed = routes.filter((route) => route.roles === null || route.roles.includes(code));
  const reads = allowed.filter((route) => route.method === 'GET').length;
  const writes = allowed.length - reads;
  const totalWrites = routes.filter((route) => route.method !== 'GET').length;
  const level = !routes.length ? null : !reads ? 'none' : allowed.length === routes.length ? 'full' : writes === 0 && totalWrites > 0 ? 'view' : 'most';
  return { level, allowed: allowed.length, total: routes.length, blocked: routes.filter((route) => !allowed.includes(route)) };
}

export function adaptAdminAccess(response) {
  const dto = unwrapApiResponseData(response);
  if (!Array.isArray(dto?.routes) || !Array.isArray(dto.levels)) return null;
  const routes = [];
  for (const route of dto.routes) {
    const module = text(route?.module), method = text(route?.method)?.toUpperCase(), path = text(route?.path);
    if (!module || !method || !path || !(route.roles === null || Array.isArray(route.roles))) return null;
    routes.push({ module, method, path: path.replace(/^\/api\/v1(?=\/)/, ''), roles: route.roles === null ? null : route.roles.filter((role) => CODES.includes(role)) });
  }
  const labels = Object.fromEntries(dto.levels.filter((level) => CODES.includes(level?.code)).map((level) => [level.code, text(level.label)]));
  const mapped = new Set(ACCESS_AREAS.flatMap((area) => area.modules));
  // A module the console doesn't know yet still shows, under its own name, so nothing is hidden by accident.
  const extra = [...new Set(routes.map((route) => route.module))].filter((module) => !mapped.has(module) && !ACCOUNT_MODULES.has(module))
    .map((module) => ({ key: module, label: module.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase()), icon: 'box', modules: [module], navIds: [] }));
  const areas = [...ACCESS_AREAS, ...extra].map((area) => {
    const areaRoutes = routes.filter((route) => area.modules.includes(route.module));
    return { ...area, routes: areaRoutes.length, byLevel: Object.fromEntries(CODES.map((code) => [code, accessFor(areaRoutes, code)])) };
  }).filter((area) => area.routes > 0);
  return { levels: ADMIN_LEVELS.map((level) => ({ ...level, apiLabel: labels[level.code] || level.label })), areas };
}

export const adminAccessApi = baseApi.enhanceEndpoints({ addTagTypes: ['AdminAccess'] }).injectEndpoints({
  overrideExisting: process.env.NODE_ENV === 'development',
  endpoints: (builder) => ({
    getAdminAccess: builder.query({
      query: () => ({ url: '/admin/roles/access-levels' }),
      transformResponse: (response) => {
        const access = adaptAdminAccess(response);
        if (!access) throw new Error('The admin access levels could not be read.');
        return access;
      },
      providesTags: ['AdminAccess'],
      keepUnusedDataFor: 3600,
    }),
  }),
});

export const { useGetAdminAccessQuery } = adminAccessApi;

/** The signed-in admin's access to the page at `navId`: 'full' | 'most' | 'view' | 'none', or null while unknown. */
export function areaAccess(access, role, navId) {
  if (!access || !CODES.includes(role)) return null;
  const area = access.areas.find((item) => item.navIds.includes(navId));
  return area ? area.byLevel[role]?.level ?? null : null;
}

export const levelLabel = (role) => ADMIN_LEVELS.find((level) => level.code === role)?.label || 'Admin';
