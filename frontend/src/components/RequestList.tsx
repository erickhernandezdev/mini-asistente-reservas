import { categoryLabels, priorityLabels, statusLabels } from "../types/request";
import type { RequestRecord } from "../types/request";

interface Props {
  requests: RequestRecord[];
  total: number;
  hasData: boolean;
  loading: boolean;
  error: string;
  busy: boolean;
  editingId?: number;
  onEdit: (request: RequestRecord) => void;
  onDelete: (request: RequestRecord) => void;
  onRetry: () => void;
}

export default function RequestList({
  requests,
  total,
  hasData,
  loading,
  error,
  busy,
  editingId,
  onEdit,
  onDelete,
  onRetry,
}: Props) {
  return (
    <div aria-busy={loading}>
      {loading && !hasData ? (
        <div className="list-state" role="status">
          <span className="spinner" aria-hidden="true" /> Cargando
          solicitudes...
        </div>
      ) : error && !loading ? (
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
          {total === 0 ? (
            <>
              <strong>No hay solicitudes para mostrar</strong>
              <p>
                Prueba con otra búsqueda o filtros, o crea una nueva solicitud.
              </p>
            </>
          ) : (
            <>
              <strong>No se pudieron mostrar solicitudes en esta página</strong>
              <p>El listado puede haber cambiado. Intenta actualizarlo.</p>
              <button
                className="button button-secondary"
                type="button"
                onClick={onRetry}
              >
                Actualizar listado
              </button>
            </>
          )}
        </div>
      ) : (
        <div
          className={`request-list${loading ? " request-list-updating" : ""}`}
        >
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
                      aria-disabled={busy || loading}
                      onClick={() => {
                        if (!busy && !loading) onEdit(item);
                      }}
                      aria-label={`Editar solicitud de ${item.guestName}`}
                    >
                      Editar
                    </button>
                  )}
                  <button
                    type="button"
                    className="delete-action"
                    aria-disabled={busy || loading}
                    onClick={() => {
                      if (!busy && !loading) onDelete(item);
                    }}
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
    </div>
  );
}
