import {
  categories,
  categoryLabels,
  priorityLabels,
  statuses,
  statusLabels,
} from "../types/request";
import type { Filters, RequestRecord } from "../types/request";

interface Props {
  requests: RequestRecord[];
  filters: Filters;
  loading: boolean;
  error: string;
  busy: boolean;
  editingId?: number;
  onFilters: (filters: Filters) => void;
  onEdit: (request: RequestRecord) => void;
  onDelete: (request: RequestRecord) => void;
  onRetry: () => void;
}

export default function RequestList({
  requests,
  filters,
  loading,
  error,
  busy,
  editingId,
  onFilters,
  onEdit,
  onDelete,
  onRetry,
}: Props) {
  return (
    <>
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
      </div>
      {loading ? (
        <div className="list-state" role="status">
          <span className="spinner" aria-hidden="true" /> Cargando
          solicitudes...
        </div>
      ) : error ? (
        <div className="list-state" role="alert">
          <p>{error}</p>
          <button
            className="button button-secondary"
            type="button"
            onClick={onRetry}
          >
            Reintentar
          </button>
        </div>
      ) : requests.length === 0 ? (
        <div className="list-state">
          <span className="empty-icon" aria-hidden="true">
            ◇
          </span>
          <strong>No hay solicitudes para mostrar</strong>
          <p>Prueba con otros filtros o crea una nueva solicitud.</p>
        </div>
      ) : (
        <div className="request-list">
          {requests.map((item) => (
            <article
              className={`request-card${editingId === item.id ? " request-card-editing" : ""}`}
              key={item.id}
            >
              <div className="card-top">
                <div>
                  <h3>{item.guestName}</h3>
                  <p className="room">Habitación {item.room}</p>
                </div>
                <span className={`badge priority-${item.priority}`}>
                  <span className="priority-dot" aria-hidden="true" /> Prioridad{" "}
                  {priorityLabels[item.priority]}
                </span>
              </div>
              <p className="description">{item.description}</p>
              <div className="card-tags">
                <span className="badge badge-neutral">
                  {categoryLabels[item.category]}
                </span>
                <span className="badge badge-status">
                  {statusLabels[item.status]}
                </span>
              </div>
              <div className="card-footer">
                <time dateTime={item.createdAt}>
                  {new Intl.DateTimeFormat("es", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  }).format(new Date(item.createdAt))}
                </time>
                <div className="card-actions">
                  {editingId === item.id ? (
                    <span
                      className="editing-label"
                      aria-label={`Editando solicitud de ${item.guestName}`}
                    >
                      Editando...
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onEdit(item)}
                      aria-label={`Editar solicitud de ${item.guestName}`}
                    >
                      Editar
                    </button>
                  )}
                  <button
                    type="button"
                    className="delete-action"
                    disabled={busy}
                    onClick={() => onDelete(item)}
                    aria-label={`Eliminar solicitud de ${item.guestName}`}
                  >
                    Eliminar
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
