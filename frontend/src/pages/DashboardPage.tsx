import { useState } from "react";
import Modal from "../components/Modal";
import RequestForm from "../components/RequestForm";
import RequestList from "../components/RequestList";
import SearchFilters from "../components/SearchFilters";
import Pagination from "../components/Pagination";
import { api, ApiError } from "../services/api";
import { useMobile } from "../hooks/useMobile";
import { useRequests } from "../hooks/useRequests";
import { useAiSuggestion } from "../hooks/useAiSuggestion";
import type { RequestChanges, ValidRequest } from "../schemas/request";
import { emptyRequest, requestToInput } from "../types/request";
import type { RequestInput, RequestRecord } from "../types/request";

type Confirmation =
  | { kind: "discard"; action: () => void }
  | { kind: "save"; data: ValidRequest; id: number }
  | { kind: "delete"; request: RequestRecord };

export default function DashboardPage() {
  const mobile = useMobile();
  const [mobileFormOpen, setMobileFormOpen] = useState(false);
  const [reviewingList, setReviewingList] = useState(false);
  const [uncertainSave, setUncertainSave] = useState(false);
  const [form, setForm] = useState<RequestInput>(emptyRequest);
  const [initialForm, setInitialForm] = useState<RequestInput>(emptyRequest);
  const [editing, setEditing] = useState<RequestRecord | null>(null);
  const {
    filters,
    search,
    searchError,
    page,
    total,
    totalPages,
    requests,
    hasData,
    loading,
    listError,
    refresh,
    changeFilters,
    changeSearch,
    clearFilters,
    changePage,
  } = useRequests();
  const { suggesting, suggested, aiMessage, suggest, invalidateSuggestion } =
    useAiSuggestion(setForm);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [formVersion, setFormVersion] = useState(0);
  const dirty = JSON.stringify(form) !== JSON.stringify(initialForm);

  function resetForm(
    next: RequestInput = emptyRequest(),
    selected: RequestRecord | null = null,
  ) {
    invalidateSuggestion();
    setFormVersion((version) => version + 1);
    setForm(next);
    setInitialForm(next);
    setEditing(selected);
    setFormError("");
    setReviewingList(false);
    setUncertainSave(false);
  }

  function confirmDiscard(action: () => void) {
    if (dirty) setConfirmation({ kind: "discard", action });
    else action();
  }

  function startNew() {
    confirmDiscard(() => {
      resetForm();
      setMobileFormOpen(true);
    });
  }

  function startEdit(item: RequestRecord) {
    confirmDiscard(() => {
      resetForm(requestToInput(item), item);
      setMobileFormOpen(true);
      if (!mobile) document.getElementById("form-heading")?.focus();
    });
  }

  function closeForm() {
    if (saving) return;
    confirmDiscard(() => {
      resetForm();
      setMobileFormOpen(false);
      if (!mobile) document.getElementById("form-heading")?.focus();
    });
  }

  function changeForm(next: RequestInput) {
    if (
      next.description !== form.description ||
      next.category !== form.category ||
      next.priority !== form.priority
    )
      invalidateSuggestion();
    setForm(next);
    if (!uncertainSave) setFormError("");
  }

  function submit(data: ValidRequest) {
    invalidateSuggestion();
    if (editing) setConfirmation({ kind: "save", data, id: editing.id });
    else void save(data);
  }

  async function save(data: ValidRequest, id?: number) {
    invalidateSuggestion();
    setSaving(true);
    setFormError("");
    setUncertainSave(false);
    setNotice(null);
    try {
      if (id !== undefined) {
        const changes: RequestChanges = {
          ...(data.guestName !== initialForm.guestName && {
            guestName: data.guestName,
          }),
          ...(data.room !== initialForm.room && { room: data.room }),
          ...(data.description !== initialForm.description && {
            description: data.description,
          }),
          ...(data.category !== initialForm.category && {
            category: data.category,
          }),
          ...(data.priority !== initialForm.priority && {
            priority: data.priority,
          }),
          ...(data.status !== initialForm.status && { status: data.status }),
        };
        if (Object.keys(changes).length === 0) {
          resetForm();
          setMobileFormOpen(false);
          setNotice({
            type: "success",
            text: "No había cambios para guardar.",
          });
          return;
        }
        await api.update(id, changes);
      } else await api.create(data);
      resetForm();
      setMobileFormOpen(false);
      setNotice({
        type: "success",
        text:
          id !== undefined
            ? "Solicitud actualizada correctamente."
            : "Solicitud creada correctamente.",
      });
      refresh({ firstPage: id === undefined });
    } catch (error) {
      if (error instanceof ApiError && (error.status === 404 || error.timedOut))
        refresh();
      if (error instanceof ApiError && error.timedOut) setUncertainSave(true);
      setFormError(
        error instanceof ApiError && error.timedOut
          ? "Se agotó el tiempo de espera. La operación podría completarse más tarde; revisa el listado y los filtros antes de volver a intentarlo."
          : error instanceof ApiError && error.status === 404
            ? "Esta solicitud ya no existe. Puedes copiar sus datos antes de cancelar la edición."
            : error instanceof Error
              ? error.message
              : "No se pudo guardar la solicitud.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: RequestRecord) {
    setSaving(true);
    setNotice(null);
    try {
      await api.delete(item.id);
      if (editing?.id === item.id) {
        resetForm();
        setMobileFormOpen(false);
      }
      setNotice({
        type: "success",
        text: "Solicitud eliminada correctamente.",
      });
      refresh();
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 404 &&
        editing?.id === item.id
      ) {
        resetForm();
        setMobileFormOpen(false);
      }
      setNotice({
        type: "error",
        text:
          error instanceof ApiError && error.timedOut
            ? "Se agotó el tiempo de espera. La eliminación podría completarse más tarde; revisa el listado y los filtros antes de volver a intentarlo."
            : error instanceof ApiError && error.status === 404
              ? "La solicitud ya no existe."
              : error instanceof Error
                ? error.message
                : "No se pudo eliminar la solicitud.",
      });
      if (error instanceof ApiError && (error.status === 404 || error.timedOut))
        refresh();
    } finally {
      setSaving(false);
    }
  }

  function confirm() {
    const current = confirmation;
    setConfirmation(null);
    if (!current) return;
    if (current.kind === "discard") current.action();
    if (current.kind === "save") void save(current.data, current.id);
    if (current.kind === "delete") void remove(current.request);
  }

  const formContent = (
    <RequestForm
      key={formVersion}
      value={form}
      editing={!!editing}
      saving={saving}
      suggesting={suggesting}
      suggested={suggested}
      aiMessage={aiMessage}
      error={formError}
      onChange={changeForm}
      onSuggest={() => void suggest(form.description)}
      onSubmit={submit}
      onCancel={closeForm}
      onReviewList={
        mobile && uncertainSave ? () => setReviewingList(true) : undefined
      }
    />
  );
  const editingContext = editing && (
    <div className="editing-context">
      <p>
        Editando a <strong>{editing.guestName}</strong> · Habitación{" "}
        {editing.room}
      </p>
      <span className="unsaved-indicator" role="status">
        {dirty ? "Cambios sin guardar" : ""}
      </span>
    </div>
  );
  const confirmationTitle =
    confirmation?.kind === "save"
      ? "¿Guardar los cambios?"
      : confirmation?.kind === "delete"
        ? "¿Eliminar solicitud?"
        : "¿Descartar cambios?";

  return (
    <>
      <header className="site-header">
        <h1>Asistente de Recepción</h1>
      </header>
      <main className="dashboard">
        <section className="form-column" aria-labelledby="form-heading">
          <div className="section-heading">
            <div>
              <span className="eyebrow">RECEPCIÓN</span>
              <div className="form-heading-row">
                <h2 id="form-heading" tabIndex={-1}>
                  {editing ? "Editar solicitud" : "Nueva solicitud"}
                </h2>
                {editing && (
                  <button
                    type="button"
                    className="cancel-edit-top"
                    disabled={saving}
                    onClick={closeForm}
                  >
                    Cancelar edición
                  </button>
                )}
              </div>
              {editing ? (
                editingContext
              ) : (
                <p>Registra y organiza las solicitudes de tus huéspedes.</p>
              )}
            </div>
          </div>
          {!mobile && <div className="form-card">{formContent}</div>}
        </section>
        <section className="list-column" aria-labelledby="list-heading">
          <div className="section-heading list-heading">
            <div>
              <span className="eyebrow">PANEL DE SOLICITUDES</span>
              <h2 id="list-heading" tabIndex={-1}>
                Solicitudes
              </h2>
              <p>Consulta y gestiona las solicitudes registradas.</p>
            </div>
            {mobile && (
              <button
                type="button"
                className="button button-primary new-button"
                disabled={saving}
                onClick={
                  reviewingList ? () => setReviewingList(false) : startNew
                }
              >
                {reviewingList ? (
                  "Volver al formulario"
                ) : (
                  <>
                    <span aria-hidden="true">+</span> Crear solicitud
                  </>
                )}
              </button>
            )}
          </div>
          {notice && (
            <div
              className={`notice${notice.type === "error" ? " notice-error" : ""}`}
            >
              <span role={notice.type === "error" ? "alert" : "status"}>
                {notice.text}
              </span>
              {notice.type === "success" && (
                <button
                  type="button"
                  className="notice-close"
                  aria-label="Cerrar notificación"
                  onClick={() => {
                    setNotice(null);
                    document.getElementById("list-heading")?.focus();
                  }}
                >
                  <span aria-hidden="true">×</span>
                </button>
              )}
            </div>
          )}
          <SearchFilters
            filters={filters}
            search={search}
            searchError={searchError}
            onFilters={changeFilters}
            onSearch={changeSearch}
            onClear={clearFilters}
          />
          {!searchError && (
            <>
              <div className="list-update-status" role="status">
                {loading && hasData ? "Actualizando resultados..." : ""}
              </div>
              <RequestList
                requests={requests}
                total={total}
                hasData={hasData}
                loading={loading}
                error={listError}
                busy={saving}
                editingId={editing?.id}
                onEdit={startEdit}
                onDelete={(request) => setConfirmation({ kind: "delete", request })}
                onRetry={() => refresh()}
              />
              {(loading || !listError) && (
                <Pagination
                  page={page}
                  total={total}
                  totalPages={totalPages}
                  loading={loading}
                  onPage={changePage}
                />
              )}
            </>
          )}
        </section>
      </main>
      {mobile && !reviewingList && (mobileFormOpen || dirty || !!editing) && (
        <Modal
          title={editing ? "Editar solicitud" : "Nueva solicitud"}
          className="form-modal"
          onClose={closeForm}
        >
          {editingContext}
          {formContent}
        </Modal>
      )}
      {confirmation && (
        <Modal title={confirmationTitle} onClose={() => setConfirmation(null)}>
          <p className="modal-description">
            {confirmation.kind === "save"
              ? "Se actualizarán los datos de esta solicitud."
              : confirmation.kind === "delete"
                ? `Se eliminará la solicitud de ${confirmation.request.guestName}. Esta acción no se puede deshacer.${editing?.id === confirmation.request.id && dirty ? " También se descartarán los cambios sin guardar." : ""}`
                : "Los cambios que no hayas guardado se perderán."}
          </p>
          <div className="modal-actions">
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setConfirmation(null)}
              autoFocus
            >
              Cancelar
            </button>
            <button
              type="button"
              className={`button ${confirmation.kind === "delete" ? "button-danger" : "button-primary"}`}
              onClick={confirm}
            >
              {confirmation.kind === "save"
                ? "Guardar cambios"
                : confirmation.kind === "delete"
                  ? "Eliminar"
                  : "Descartar cambios"}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
