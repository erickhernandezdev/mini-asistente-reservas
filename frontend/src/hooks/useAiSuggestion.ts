import { useEffect, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { descriptionSchema } from "../schemas/request";
import { api } from "../services/api";
import type { RequestInput } from "../types/request";

export function useAiSuggestion(
  setForm: Dispatch<SetStateAction<RequestInput>>,
) {
  const [suggesting, setSuggesting] = useState(false);
  const [suggested, setSuggested] = useState(false);
  const [aiMessage, setAiMessage] = useState("");
  const current = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      current.current?.abort();
      current.current = null;
    },
    [],
  );

  function invalidateSuggestion() {
    current.current?.abort();
    current.current = null;
    setSuggesting(false);
    setSuggested(false);
    setAiMessage("");
  }

  async function suggest(description: string) {
    const parsed = descriptionSchema.safeParse(description);
    if (!parsed.success) {
      setAiMessage(
        "La descripción debe tener entre 5 y 512 caracteres para solicitar una sugerencia.",
      );
      return;
    }
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    setSuggesting(true);
    setSuggested(false);
    setAiMessage("");
    try {
      const result = await api.classify(parsed.data, controller.signal);
      if (current.current !== controller) return;
      setForm((value) => ({ ...value, ...result }));
      setSuggested(true);
    } catch {
      if (current.current === controller)
        setAiMessage(
          "No se pudo obtener la sugerencia. Puedes completar los campos manualmente.",
        );
    } finally {
      if (current.current === controller) {
        current.current = null;
        setSuggesting(false);
      }
    }
  }

  return { suggesting, suggested, aiMessage, suggest, invalidateSuggestion };
}
