# 06 · Panel «Vista Motor APU»

**Dueño:** Dev 3 · **Carpeta:** `src/components/monitor/` (hoy `EngineMonitorDrawer.tsx`) · **Depende de:** [01](01-contratos.md), store de [02](02-motor.md), métricas de [07](07-escenarios-y-seed.md)

Panel desplegable que muestra **por qué** decidió el motor. Es la prueba de que la decisión es auditable y de que la IA no decide. Se abre unos segundos en la demo; no es el centro.

## Secciones

1. **Score auditable** del último envío:
   - Score 0–100 y nivel con color + ícono + texto.
   - Lista de factores con sus puntos (de [02](02-motor.md#capa-2--score-scorets)) y los pisos aplicados («Pago a alguien nuevo → mínimo ÁMBAR»).
   - `policyVersion` visible.
   - Origen de la explicación (`template` o `groq`).
   - Etiqueta fija: «Decidió: política determinística. IA: solo explicación y similitud.»
2. **Reputación comunitaria** del destinatario:
   - Peso efectivo y reporteros fuertes.
   - Lista de reportes (reportero enmascarado o «APU · contagio» si es `'apu-graph'`, tipo, peso y antigüedad).
   - Alertas internas generadas (`world.alerts` del destinatario) con su prioridad.
   - **Apelaciones recibidas** (`world.appeals` del destinatario): fecha y estado `RECIBIDA`.

   Aquí sí se ven números: es la vista interna de Belo.
3. **Grafo en vivo** (React Flow): nodos de cuenta (con país) y de dispositivo; las cuentas marcadas en rojo. Al marcar una cuenta, animación breve del contagio hacia las cuentas hermanas (las de `lastReportResult.flagged` / `ReportResult.flagged`).
4. **Historial del transfer:** la tabla `transfer.history` (estado anterior → nuevo, quién lo disparó, cuándo y sus `deltas` embebidos). Las transiciones hechas por `'sender'` o `'trust-circle'` se resaltan para mostrar el control humano.
5. **Métricas sintéticas:** las cifras salen de `src/engine/metrics.json` (tipado como `MetricsSummary` de [01](01-contratos.md)), generado por `scripts/simulate.ts` ([07](07-escenarios-y-seed.md)). Siempre con la leyenda «Datos sintéticos».

## Criterios de aceptación

- [ ] Ningún número del panel está escrito a mano en el código: todo sale del store o de `metrics.json`.
- [ ] El grafo actualiza el nodo de `@cambio.rapido24` a rojo en < 500 ms tras «Reportar estafa» en el escenario 2.
- [ ] Una apelación enviada desde la vista del destinatario aparece en la sección 2 sin recargar.
- [ ] El panel se puede abrir y cerrar sin perder el estado de la demo.
- [ ] Usable en una pantalla de 1366 × 768 junto con las dos vistas (panel como capa superpuesta).
