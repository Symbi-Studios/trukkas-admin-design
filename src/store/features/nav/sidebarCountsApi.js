import { baseApi, unwrapApiResponseData } from '../../api/baseApi.js';

// How many things wait for an admin in each sidebar area: the small count beside Payouts, Support Tickets and so on.
// Each count comes from the summary endpoint the page itself already uses for its stat cards, so the badge and the
// page agree. A count that can't be read (no access, error, missing field) is left out and that item shows no badge.

const num = (value) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null);
const sum = (...values) => (values.every((v) => v === null) ? null : values.reduce((total, v) => total + (v ?? 0), 0));

/** navId → the endpoint and how to read its count. `label` is read out to screen readers. */
export const SIDEBAR_COUNT_SOURCES = {
  jobs: { url: '/admin/jobs/stats', label: 'awaiting approval', read: (d) => num(d?.tabs?.pendingApproval) },
  documents: { url: '/admin/doc-review/stats', label: 'awaiting review', read: (d) => num(d?.awaiting) },
  verification: { url: '/admin/verification/summary', label: 'pending verification', read: (d) => sum(num(d?.pending), num(d?.inReview)) },
  maintenance: { url: '/admin/maintenance/stats', label: 'awaiting approval', read: (d) => num(d?.cards?.pendingApprovals?.value) },
  payouts: { url: '/admin/payouts/stats', label: 'pending requests', read: (d) => num(d?.stats?.pendingRequests) },
  demurrage: { url: '/admin/demurrage/stats', label: 'open disputes', read: (d) => num(d?.disputes?.count) },
  tickets: { url: '/admin/support/stats', label: 'need a response', read: (d) => num(d?.stats?.needResponseCount) },
  feedback: { url: '/admin/support/feedback/summary', label: 'open', read: (d) => num(d?.allTime?.open?.count) },
};

/** Refresh the badges every minute while the console is open */
export const SIDEBAR_COUNTS_POLL_MS = 60_000;

export const sidebarCountsApi = baseApi.injectEndpoints({
  overrideExisting: process.env.NODE_ENV === 'development',
  endpoints: (builder) => ({
    // navIds: the sidebar items this admin can see, so nothing is asked for a page they can't open
    getSidebarCounts: builder.query({
      async queryFn(navIds, _api, _extra, baseQuery) {
        const ids = (navIds || []).filter((id) => SIDEBAR_COUNT_SOURCES[id]);
        const results = await Promise.all(ids.map(async (id) => {
          const source = SIDEBAR_COUNT_SOURCES[id];
          try {
            const result = await baseQuery(source.url);
            return [id, result.error ? null : source.read(unwrapApiResponseData(result.data))];
          } catch {
            return [id, null];
          }
        }));
        return { data: Object.fromEntries(results.filter(([, count]) => count !== null)) };
      },
    }),
  }),
});

export const { useGetSidebarCountsQuery } = sidebarCountsApi;

/** "1" … "99", then "99+" */
export function countLabel(count) {
  return count > 99 ? '99+' : String(count);
}
