---
description: Revisa los cambios actuales buscando bugs, fallos de seguridad y deuda técnica
---
Actúa como un Senior Software Engineer haciendo Code Review estricto. Analiza los cambios actuales del repositorio:

!`git diff`

Busca específicamente:

1. Posibles bugs lógicos, condiciones de carrera o manejo faltante de `null`/`undefined`.
2. Vulnerabilidades de seguridad (inyecciones, secretos expuestos, falta de validación de inputs).
3. Violaciones a los principios SOLID o código innecesariamente complejo.

No modifiques archivos todavía. Entrega una lista priorizada por severidad (Crítico, Mejora, Nitpick) con archivo y línea exacta.
