import { useCallback, useEffect, useState } from "react";
import { api } from "../services/api";
import { useDebouncedSearch } from "./useDebouncedSearch";
import type { Filters } from "../types/request";

interface Query {
  filters: Filters;
  search: string;
  page: number;
  revision: number;
}

type ListData = Awaited<ReturnType<typeof api.list>>;
interface Result {
  query: Query;
  data: ListData | null;
  error: string;
}

export function useRequests() {
  const [query, setQuery] = useState<Query>({
    filters: { status: "", category: "" },
    search: "",
    page: 1,
    revision: 0,
  });
  const [result, setResult] = useState<Result | null>(null);
  const [lastData, setLastData] = useState<ListData | null>(null);
  const applySearch = useCallback((search: string) => {
    setQuery((current) => ({ ...current, search, page: 1 }));
  }, []);
  const { search, searchError, pending, changeSearch, resetSearch } =
    useDebouncedSearch(query.search, applySearch);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    api
      .list(query.filters, query.search, query.page, controller.signal)
      .then((data) => {
        if (!active) return;
        const lastPage = Math.max(1, data.totalPages);
        if (query.page > lastPage) {
          setQuery((current) =>
            current === query ? { ...current, page: lastPage } : current,
          );
          return;
        }
        setLastData(data);
        setResult({ query, data, error: "" });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setResult({
          query,
          data: null,
          error:
            error instanceof Error
              ? error.message
              : "No se pudieron cargar las solicitudes.",
        });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [query]);

  const loading = pending || result?.query !== query;
  const listError = !loading && result ? result.error : "";
  const data = result?.query === query && result.data ? result.data : lastData;

  function refresh(options: { firstPage?: boolean } = {}) {
    setQuery((current) => ({
      ...current,
      page: options.firstPage ? 1 : current.page,
      revision: current.revision + 1,
    }));
  }

  function changeFilters(filters: Filters) {
    if (
      filters.status === query.filters.status &&
      filters.category === query.filters.category
    ) {
      return;
    }
    setQuery((current) => ({ ...current, filters, page: 1 }));
  }

  function clearFilters() {
    resetSearch();
    setQuery((current) => ({
      ...current,
      filters: { status: "", category: "" },
      search: "",
      page: 1,
      revision: current.revision + 1,
    }));
  }

  function changePage(page: number) {
    if (
      loading ||
      searchError ||
      page < 1 ||
      page > (data?.totalPages ?? 0) ||
      page === query.page
    ) {
      return;
    }
    setQuery((current) => ({ ...current, page }));
  }

  return {
    filters: query.filters,
    search,
    searchError,
    page: loading && data ? data.page : query.page,
    total: data?.total ?? 0,
    totalPages: data?.totalPages ?? 0,
    requests: data?.items ?? [],
    hasData: data !== null,
    loading,
    listError,
    refresh,
    changeFilters,
    changeSearch,
    clearFilters,
    changePage,
  };
}
