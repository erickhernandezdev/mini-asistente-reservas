import { useEffect, useRef, useState } from "react";

export function useDebouncedSearch(
  appliedSearch: string,
  onApply: (search: string) => void,
) {
  const [search, setSearch] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const normalized = search.trim().normalize("NFC");
  const searchError =
    normalized.length > 60
      ? "La búsqueda no puede superar los 60 caracteres."
      : "";

  useEffect(() => {
    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, []);

  function changeSearch(value: string) {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    setSearch(value);
    const next = value.trim().normalize("NFC");
    if (next === appliedSearch || next.length > 60) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      onApply(next);
    }, 300);
  }

  function resetSearch() {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    setSearch("");
  }

  return {
    search,
    searchError,
    pending: normalized !== appliedSearch,
    changeSearch,
    resetSearch,
  };
}
