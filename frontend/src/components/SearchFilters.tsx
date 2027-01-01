import {
  categories,
  categoryLabels,
  statuses,
  statusLabels,
} from "../types/request";
import type { Filters } from "../types/request";

interface Props {
  filters: Filters;
  search: string;
  searchError: string;
  onFilters: (filters: Filters) => void;
  onSearch: (search: string) => void;
  onClear: () => void;
}

export default function SearchFilters({
  filters,
  search,
  searchError,
  onFilters,
  onSearch,
  onClear,
}: Props) {
  return (
    <>
      <div className="field search-field">
        <label htmlFor="request-search">Buscar solicitudes</label>
        <input
          id="request-search"
          type="search"
          value={search}
          placeholder="Nombre, habitación o descripción"
          aria-invalid={!!searchError}
          aria-describedby={searchError ? "search-error" : undefined}
          onChange={(e) => onSearch(e.target.value)}
        />
        {searchError && (
          <span id="search-error" className="search-error" role="alert">
            {searchError}
          </span>
        )}
      </div>
      <div className="filters">
        <label className="field">
          Estado
          <select
            value={filters.status}
            onChange={(e) =>
              onFilters({
                ...filters,
                status: e.target.value as Filters["status"],
              })
            }
          >
            <option value="">Todos</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {statusLabels[status]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Categoría
          <select
            value={filters.category}
            onChange={(e) =>
              onFilters({
                ...filters,
                category: e.target.value as Filters["category"],
              })
            }
          >
            <option value="">Todas</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {categoryLabels[category]}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="button button-secondary clear-filters"
          onClick={onClear}
        >
          Limpiar filtros
        </button>
      </div>
    </>
  );
}
