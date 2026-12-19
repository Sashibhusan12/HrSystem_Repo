import { useEffect, useState } from "react";
import { useApi } from "../../components/hrms";

export const PAGE_SIZE = 25;

/** Filters, paging and loading shared by both log pages. */
export default function useLog(fetcher, initial) {
  const [filters, setFilters] = useState({ search: "", from: "", to: "", ...initial });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // Wait for a pause in typing before searching.
  useEffect(() => {
    const t = setTimeout(() => { setSearch(filters.search.trim()); setPage(1); }, 400);
    return () => clearTimeout(t);
  }, [filters.search]);

  const query = { ...filters, search, page, pageSize: PAGE_SIZE };
  const api = useApi(() => fetcher(query), [JSON.stringify(query)], { silent: true });

  const set = (name) => (e) => {
    const { value } = e.target;
    setFilters((f) => ({ ...f, [name]: value }));
    if (name !== "search") setPage(1);
  };
  const filtered = Object.values(filters).some(Boolean);
  return { ...api, filters, set, setPage, filtered };
}
