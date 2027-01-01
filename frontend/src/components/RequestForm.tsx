import { useId, useState } from "react";
import type { FormEvent } from "react";
import {
  categories,
  categoryLabels,
  priorities,
  priorityLabels,
  statuses,
  statusLabels,
} from "../types/request";
import type { RequestInput } from "../types/request";
import { requestSchema } from "../schemas/request";
import type { ValidRequest } from "../schemas/request";

interface Props {
  value: RequestInput;
  editing: boolean;
  saving: boolean;
  suggesting: boolean;
  suggested: boolean;
  aiMessage: string;
  error: string;
  onChange: (value: RequestInput) => void;
  onSuggest: () => void;
  onSubmit: (data: ValidRequest) => void;
  onCancel: () => void;
  onReviewList?: () => void;
}

export default function RequestForm({
  value,
  editing,
  saving,
  suggesting,
  suggested,
  aiMessage,
  error,
  onChange,
  onSuggest,
  onSubmit,
  onCancel,
  onReviewList,
}: Props) {
  const [submitted, setSubmitted] = useState(false);
  const id = useId();
  const result = requestSchema.safeParse(value);
  const errors = result.success
    ? {}
    : Object.fromEntries(
        result.error.issues.map((issue) => [issue.path[0], issue.message]),
      );
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (!result.success) {
      const field = event.currentTarget.elements.namedItem(
        String(result.error.issues[0]?.path[0] ?? ""),
      );
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    onSubmit(result.data);
  }
  return (
    <form className="request-form" onSubmit={submit} noValidate>
      <p className="demo-notice">
        <strong>Entorno de prueba:</strong> no ingreses datos personales reales.
      </p>
      <fieldset disabled={saving}>
        <div className="form-grid">
          <label className="field field-wide">
            Nombre del huésped
            <input
              name="guestName"
              required
              minLength={2}
              maxLength={60}
              value={value.guestName}
              onChange={(e) =>
                onChange({ ...value, guestName: e.target.value })
              }
              placeholder="Ej. Alex García"
              aria-invalid={submitted && !!errors.guestName}
              aria-describedby={
                submitted && errors.guestName
                  ? `${id}-guestName-error`
                  : undefined
              }
            />
            {submitted && errors.guestName && (
              <span className="field-error" id={`${id}-guestName-error`}>
                {errors.guestName}
              </span>
            )}
          </label>
          <label className="field field-wide">
            Habitación
            <input
              name="room"
              required
              maxLength={8}
              value={value.room}
              onChange={(e) => onChange({ ...value, room: e.target.value })}
              placeholder="Ej. 304"
              aria-invalid={submitted && !!errors.room}
              aria-describedby={
                submitted && errors.room ? `${id}-room-error` : undefined
              }
            />
            {submitted && errors.room && (
              <span className="field-error" id={`${id}-room-error`}>
                {errors.room}
              </span>
            )}
          </label>
          <label className="field field-wide">
            Descripción
            <textarea
              name="description"
              required
              minLength={5}
              maxLength={512}
              rows={4}
              value={value.description}
              onChange={(e) =>
                onChange({ ...value, description: e.target.value })
              }
              placeholder="Describe lo que necesita el huésped..."
              aria-invalid={submitted && !!errors.description}
              aria-describedby={`${submitted && errors.description ? `${id}-description-error ` : ""}${id}-description-hint`}
            />
            {submitted && errors.description && (
              <span className="field-error" id={`${id}-description-error`}>
                {errors.description}
              </span>
            )}
            <span className="field-hint" id={`${id}-description-hint`}>
              {value.description.length}/512 caracteres
            </span>
          </label>
        </div>
        <div className="ai-section">
          <button
            type="button"
            className="button button-ai"
            onClick={onSuggest}
            disabled={suggesting}
          >
            {suggesting ? (
              <>
                <span className="spinner" aria-hidden="true" /> Analizando...
              </>
            ) : (
              <>
                <span aria-hidden="true">✦</span> Sugerir con IA
              </>
            )}
          </button>
          <p className="helper">La IA sugiere; tú decides antes de guardar.</p>
          {aiMessage && (
            <p className="inline-message" role="status">
              {aiMessage}
            </p>
          )}
        </div>
        <div className="form-grid">
          <label className="field">
            Categoría{" "}
            {suggested && <span className="ai-label">Sugerido por IA</span>}
            <select
              name="category"
              required
              value={value.category}
              onChange={(e) =>
                onChange({
                  ...value,
                  category: e.target.value as RequestInput["category"],
                })
              }
              aria-invalid={submitted && !!errors.category}
              aria-describedby={
                submitted && errors.category
                  ? `${id}-category-error`
                  : undefined
              }
            >
              <option value="">Seleccionar</option>
              {categories.map((item) => (
                <option key={item} value={item}>
                  {categoryLabels[item]}
                </option>
              ))}
            </select>
            {submitted && errors.category && (
              <span className="field-error" id={`${id}-category-error`}>
                {errors.category}
              </span>
            )}
          </label>
          <label className="field">
            Prioridad{" "}
            {suggested && <span className="ai-label">Sugerido por IA</span>}
            <select
              name="priority"
              required
              value={value.priority}
              onChange={(e) =>
                onChange({
                  ...value,
                  priority: e.target.value as RequestInput["priority"],
                })
              }
              aria-invalid={submitted && !!errors.priority}
              aria-describedby={
                submitted && errors.priority
                  ? `${id}-priority-error`
                  : undefined
              }
            >
              <option value="">Seleccionar</option>
              {priorities.map((item) => (
                <option key={item} value={item}>
                  {priorityLabels[item]}
                </option>
              ))}
            </select>
            {submitted && errors.priority && (
              <span className="field-error" id={`${id}-priority-error`}>
                {errors.priority}
              </span>
            )}
          </label>
          <label className="field field-wide">
            Estado
            <select
              value={value.status}
              onChange={(e) =>
                onChange({
                  ...value,
                  status: e.target.value as RequestInput["status"],
                })
              }
            >
              {statuses.map((item) => (
                <option key={item} value={item}>
                  {statusLabels[item]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {onReviewList && (
          <button
            type="button"
            className="button button-secondary"
            onClick={onReviewList}
          >
            Consultar listado sin descartar
          </button>
        )}
        <div className="form-actions">
          <button className="button button-primary" type="submit">
            {saving
              ? "Guardando..."
              : editing
                ? "Guardar cambios"
                : "Crear solicitud"}
          </button>
          {editing && (
            <button
              className="button button-secondary"
              type="button"
              onClick={onCancel}
            >
              Cancelar edición
            </button>
          )}
        </div>
      </fieldset>
    </form>
  );
}
