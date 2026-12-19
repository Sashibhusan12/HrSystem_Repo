/**
 * Helpers for the server-side paging contract:
 *   request  → pageNumber (≥1), pageSize (1..100)
 *   response → { data: T[], pageNumber, pageSize, totalRecords, totalPages }
 */

export const MAX_PAGE_SIZE = 100;

/**
 * Normalise any list response into the paged shape. Tolerates a plain array
 * (treated as a single page) and the legacy { items, totalCount, page } shape
 * so nothing breaks while the backend rolls out.
 */
export const toPaged = (res, { pageNumber = 1, pageSize } = {}) => {
  if (Array.isArray(res)) {
    return { data: res, pageNumber: 1, pageSize: res.length, totalRecords: res.length, totalPages: 1 };
  }
  const data = (Array.isArray(res?.data) && res.data) || (Array.isArray(res?.items) && res.items) || [];
  const size = Number(res?.pageSize) || pageSize || data.length || 1;
  const totalRecords = Number(res?.totalRecords ?? res?.totalCount ?? data.length) || 0;
  const totalPages = Number(res?.totalPages) || Math.max(1, Math.ceil(totalRecords / size));
  return {
    data,
    pageNumber: Number(res?.pageNumber ?? res?.page) || pageNumber,
    pageSize: size,
    totalRecords,
    totalPages,
  };
};

/**
 * Fetch every page of a paged endpoint and concatenate the rows (in order).
 * Page 1 is fetched first to learn the total; the remaining pages are then
 * requested in small parallel batches (`concurrency`) instead of one by one.
 * fetchPage(params) must resolve to a paged response (see toPaged).
 * Resolves to { data, totalRecords, truncated }.
 */
export async function fetchAllPages(
  fetchPage,
  params = {},
  { pageSize = MAX_PAGE_SIZE, maxRecords = 10000, concurrency = 6 } = {}
) {
  const size = Math.min(Math.max(1, pageSize), MAX_PAGE_SIZE);
  const load = async (pageNumber) =>
    toPaged(await fetchPage({ ...params, pageNumber, pageSize: size }), { pageNumber, pageSize: size });

  const first = await load(1);
  const totalRecords = first.totalRecords;
  const lastPage = Math.min(first.totalPages, Math.ceil(maxRecords / size));
  const pages = [first.data];

  for (let next = 2; next <= lastPage && first.data.length > 0; next += concurrency) {
    const batch = [];
    for (let p = next; p < next + concurrency && p <= lastPage; p++) batch.push(load(p));
    const results = await Promise.all(batch);
    results.forEach((r) => pages.push(r.data));
    if (results.some((r) => r.data.length === 0)) break; // data shrank while paging
  }

  const rows = pages.flat();
  const truncated = totalRecords > maxRecords || rows.length > maxRecords;
  return { data: rows.slice(0, maxRecords), totalRecords, truncated };
}
