---
description: Revisa los cambios actuales buscando bugs, fallos de seguridad y deuda técnica
agent: plan
---
Actúa como un Senior Software Engineer haciendo Code Review estricto. Analiza los cambios actuales del repositorio:

Archivos con cambios en stage:
!`git diff --cached --name-status`

Archivos con cambios sin stage:
!`git diff --name-status`

Archivos nuevos (untracked):
!`git ls-files --others --exclude-standard`

Antes de leer contenidos, excluye cualquier archivo sensible o ruidoso: `.env` y `.env.*` (salvo `.env.example`), bases de datos (`*.db`, `*.sqlite*`), credenciales/claves y `package-lock.json`. Si ves alguno de esos archivos en las listas, **no lo leas ni imprimas**; solo repórtalo como excluido.

Para el resto de los archivos relevantes, revisa sus cambios en stage (`git diff --cached -- <ruta>`), sin stage (`git diff -- <ruta>`) y lee los archivos nuevos para incluirlos en la revisión.

Busca específicamente:

1. Posibles bugs lógicos, condiciones de carrera o manejo faltante de `null`/`undefined`.
2. Vulnerabilidades de seguridad (inyecciones, secretos expuestos, falta de validación de inputs).
3. Violaciones a los principios SOLID o código innecesariamente complejo.

No modifiques archivos todavía. Entrega una lista priorizada por severidad (Crítico, Mejora, Nitpick) con archivo y línea exacta.
