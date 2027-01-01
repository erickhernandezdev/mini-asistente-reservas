interface Props {
  page: number;
  total: number;
  totalPages: number;
  loading: boolean;
  onPage: (page: number) => void;
}

export default function Pagination({
  page,
  total,
  totalPages,
  loading,
  onPage,
}: Props) {
  const previousDisabled = loading || page <= 1;
  const nextDisabled = loading || page >= totalPages;
  return (
    <nav className="pagination" aria-label="Paginación de solicitudes">
      <p>
        Página {page}{totalPages > 0 ? ` de ${totalPages}` : ""} · {total}{" "}
        {total === 1 ? "resultado" : "resultados"}
      </p>
      <div className="pagination-actions">
        <button
          type="button"
          className="button button-secondary"
          aria-disabled={previousDisabled}
          onClick={() => {
            if (!previousDisabled) onPage(page - 1);
          }}
        >
          Anterior
        </button>
        <button
          type="button"
          className="button button-secondary"
          aria-disabled={nextDisabled}
          onClick={() => {
            if (!nextDisabled) onPage(page + 1);
          }}
        >
          Siguiente
        </button>
      </div>
    </nav>
  );
}
