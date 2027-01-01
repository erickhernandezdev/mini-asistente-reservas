import { useEffect, useState } from "react";
import { api } from "../services/api";
import type { Filters, RequestRecord } from "../types/request";

export function useRequests() {
  const [filters, setFilters] = useState<Filters>({ status: "", category: "" });
  const [requests, setRequests] = useState<RequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    api
      .list(filters, controller.signal)
      .then((data) => {
        if (active) {
          setRequests(data);
          setListError("");
          setLoading(false);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setListError(
            error instanceof Error
              ? error.message
              : "No se pudieron cargar las solicitudes.",
          );
          setLoading(false);
        }
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [filters, revision]);

  function refresh() {
    setLoading(true);
    setRevision((value) => value + 1);
  }
  function changeFilters(next: Filters) {
    if (next.status === filters.status && next.category === filters.category)
      return;
    setLoading(true);
    setFilters(next);
  }
  return { filters, requests, loading, listError, refresh, changeFilters };
}
