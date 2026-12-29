---
description: Propone un commit semántico basado en los cambios en stage y pide confirmación
---

Revisa los siguientes cambios preparados en Git y propón un mensaje breve usando Conventional Commits (`feat`, `fix`, `refactor`, `docs`, `chore`, `test`) en español. El título debe resumir únicamente lo más relevante de los cambios (sin enumerar cada detalle).

Cambios en stage:
!`git diff --staged`

Historial reciente (si existe):
!`git log -n 5 --oneline 2>/dev/null || echo "(Sin commits previos)"`

Si hay historial previo, mantén su estilo; si no, usa el formato estándar de Conventional Commits.

Si no hay cambios en stage, avísame y muestra `git status`. Si los hay, muéstrame el mensaje propuesto y **espera mi confirmación** antes de ejecutar `git commit -m "..."`.
