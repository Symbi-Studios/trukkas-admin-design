"use client";

import React from "react";
import { usePathname, useRouter } from "next/navigation.js";
import { useDispatch, useSelector } from "react-redux";
import {
  AppShell,
  Sidebar,
  SidebarNavItem,
  SidebarSectionLabel,
  TopBar,
  Button,
  CountBadge,
  EmptyState,
} from "./ds.js";
import { NAV, SEARCH_PLACEHOLDER } from "./nav";
import { logoutAction } from "./lib/auth/actions";
import { useGetAdminNotificationsQuery } from "./store/features/notifications/notificationsApi.js";
import { SIDEBAR_COUNT_SOURCES, SIDEBAR_COUNTS_POLL_MS, countLabel, useGetSidebarCountsQuery } from "./store/features/nav/sidebarCountsApi.js";
import { clearSession } from "./store/features/auth/authSlice.js";
import { baseApi } from "./store/api/baseApi.js";
import { AppLoadingScreen } from "./components/AppLoadingScreen.jsx";
import { ToastHost } from './components/ActionToast.jsx';
import { PageSearchProvider, usePageSearch } from './components/PageSearch.jsx';
import { useGetAdminWorkspaceSearchQuery } from './store/features/search/workspaceSearchApi.js';
import { areaAccess, levelLabel, useGetAdminAccessQuery } from './store/features/roles/adminAccess.js';
import "./mock/api.js";

const PUBLIC_ROUTES = new Set([
  "/login",
  "/forgot-password",
  "/reset-password",
  "/signed-out",
]);

export function AdminShell({ children }) {
  return <PageSearchProvider><AdminShellContent>{children}</AdminShellContent></PageSearchProvider>;
}

function AdminShellContent({ children }) {
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const pageSearch = usePageSearch();
  const [searchTerm, setSearchTerm] = React.useState('');
  const [mounted, setMounted] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);
  const admin = useSelector((state) => state.auth.admin);
  const dispatch = useDispatch();
  const { data: notificationData } = useGetAdminNotificationsQuery(
    { page: 1, limit: 20, tab: "all" },
    { skip: !mounted || !admin || loggingOut },
  );
  const router = useRouter();
  const pathname = usePathname();
  // Which modules this admin's level can reach. Until it loads (or if it fails) every page shows and the backend decides.
  const { currentData: access } = useGetAdminAccessQuery(undefined, { skip: !mounted || !admin || loggingOut });
  // Counts for the sidebar badges, only for the items this admin can open
  const countIds = admin ? NAV.flatMap((group) => group.items.map((item) => item.id)).filter((id) => SIDEBAR_COUNT_SOURCES[id] && areaAccess(access, admin.role, id) !== "none") : [];
  const { currentData: sidebarCounts } = useGetSidebarCountsQuery(countIds, { skip: !mounted || !admin || loggingOut || !countIds.length, pollingInterval: SIDEBAR_COUNTS_POLL_MS, skipPollingIfUnfocused: true });
  // FAQs live inside the help center, so /faq highlights its nav item.
  const segment = pathname.split("/")[1] || "dashboard";
  const activeId = segment === "faq" ? "knowledge-base" : segment;
  const requestedSearch = pageSearch.query.trim();
  React.useEffect(() => {
    const timer = setTimeout(() => setSearchTerm(requestedSearch), 300);
    return () => clearTimeout(timer);
  }, [requestedSearch]);
  const search = useGetAdminWorkspaceSearchQuery({ owner: admin?.id, role: admin?.role, search: searchTerm }, {
    skip: !mounted || !admin?.id || loggingOut || PUBLIC_ROUTES.has(pathname) || !searchTerm || searchTerm !== requestedSearch,
  });

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!mounted || PUBLIC_ROUTES.has(pathname) || admin || loggingOut) return;
    const target = pathname + window.location.search;
    router.replace("/login?next=" + encodeURIComponent(target));
  }, [admin, loggingOut, mounted, pathname, router]);

  React.useEffect(() => {
    if (pathname === "/signed-out") setLoggingOut(false);
  }, [pathname]);

  React.useLayoutEffect(() => {
    pageSearch.change('');
    document.querySelector('.tk-global-search input')?.setCustomValidity('');
    setMobileNavOpen(false);
  }, [pathname, admin?.id, pageSearch.change]);

  React.useEffect(() => {
    const focusSearch = event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        const input = document.querySelector('.tk-global-search input');
        if (input) { event.preventDefault(); input.focus(); input.select(); }
      }
    };
    document.addEventListener('keydown', focusSearch);
    return () => document.removeEventListener('keydown', focusSearch);
  }, []);

  function toggleNavigation() {
    if (window.matchMedia("(max-width: 1023px)").matches) setMobileNavOpen((open) => !open);
    else setCollapsed((current) => !current);
  }

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    let confirmedByServer = false;
    try {
      // runs on the Next.js server: tells the backend, then clears the session cookies
      confirmedByServer = (await logoutAction()).serverConfirmed;
    } catch {
      // Clear this device's session even when server logout cannot be confirmed.
    } finally {
      dispatch(clearSession());
      dispatch(baseApi.util.resetApiState());
    }
    router.replace(confirmedByServer ? "/signed-out" : "/signed-out?server=unconfirmed");
  }

  if (!mounted) {
    return <AppLoadingScreen mode="startup" />;
  }
  if (PUBLIC_ROUTES.has(pathname)) return children;
  if (!admin || loggingOut) {
    return <AppLoadingScreen mode={loggingOut ? "logout" : "session"} />;
  }
  const blocked = areaAccess(access, admin.role, activeId) === "none";
  const nav = NAV.map((group) => ({ ...group, items: group.items.filter((item) => areaAccess(access, admin.role, item.id) !== "none") }))
    .filter((group) => group.items.length);
  const counts = { ...sidebarCounts, notifications: notificationData?.unreadCount };
  const countBadge = (id) => {
    const count = counts[id];
    if (typeof count !== "number" || count <= 0) return undefined;
    const label = id === "notifications" ? "unread" : SIDEBAR_COUNT_SOURCES[id]?.label ?? "waiting";
    return <span className="tk-nav-count" title={`${count} ${label}`}><CountBadge count={countLabel(count)} tone="soft" /><span className="tk-sr-only">{label}</span></span>;
  };

  const sidebar = (
    <Sidebar
      collapsed={collapsed}
      onCollapse={toggleNavigation}
    >
      {nav.map((group) => (
        <React.Fragment key={group.section}>
          {!collapsed && (
            <SidebarSectionLabel>{group.section}</SidebarSectionLabel>
          )}
          {group.items.map((item, index) => (
            <SidebarNavItem
              key={item.id + index}
              collapsed={collapsed}
              icon={item.icon}
              label={item.label}
              active={item.id === activeId}
              badge={countBadge(item.id)}
              href={"/" + item.id}
            />
          ))}
        </React.Fragment>
      ))}
    </Sidebar>
  );

  return (
    <AppShell
      sidebar={sidebar}
      mobileNavOpen={mobileNavOpen}
      onMobileNavClose={() => setMobileNavOpen(false)}
      topbar={
        <TopBar
          onMenu={toggleNavigation}
          notifications={notificationData?.unreadCount ?? 0}
          searchPlaceholder={SEARCH_PLACEHOLDER[segment] ?? SEARCH_PLACEHOLDER[activeId]}
          searchValue={pageSearch.query}
          onSearch={(event) => pageSearch.change(event.target.value)}
          searchResults={searchTerm === requestedSearch ? search.currentData?.groups : []}
          searchLoading={Boolean(requestedSearch) && (searchTerm !== requestedSearch || search.isFetching || search.isUninitialized)}
          searchUnavailable={Boolean(search.error || search.currentData?.unavailable)}
          onSearchSelect={item => { pageSearch.change(''); if (item.section === 'Trips' && pathname === '/trips') window.dispatchEvent(new CustomEvent('trukkas:select-trip', { detail: item.id })); else router.push(item.to); }}
          onNotifications={() => router.push("/notifications")}
          onViewProfile={() => router.push("/profile")}
          onLogout={handleLogout}
          user={admin.name || admin.email || "Trukkas Admin"}
          role={levelLabel(admin.role)}
        />
      }
    >
      {blocked ? (
        <EmptyState
          icon="lock-keyhole"
          title="You don't have access to this page"
          description={`${levelLabel(admin.role)} accounts can't open this part of the console. Ask a Super Admin if you need it.`}
          action={<Button variant="outline" onClick={() => router.push("/dashboard")}>Go to Dashboard</Button>}
          style={{ marginTop: 80 }}
        />
      ) : children}
      <ToastHost />
    </AppShell>
  );
}