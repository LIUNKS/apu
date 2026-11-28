# 06 · Panel «Vista Motor APU»

**Dueño:** Dev 3 · **Carpeta:** `src/components/monitor/` · **Depende de:** [01](01-contratos.md), store de [02](02-motor.md), métricas de [07](07-escenarios-y-seed.md)

Panel desplegable que muestra **por qué** decidió el motor. Es la prueba de que la decisión es auditable y de que la IA no decide. Se abre unos segundos en la demo; no es el centro.

## Secciones

1. **Score auditable** del último envío:
   - Score 0–100 y nivel con color + ícono + texto.
   - Lista de factores con sus puntos (de [02](02-motor.md#capa-2--score-scorets)) y los pisos aplicados («Pago a alguien nuevo → mínimo ÁMBAR»).
   - `policyVersion` visible.
   - Etiqueta fija: «Decidió: política determinística. IA: solo explicación y similitud.»
2. **Reputación comunitaria** del destinatario: peso efectivo, reporteros fuertes, lista de reportes (reportero enmascarado, tipo, peso, antigüedad) y alertas internas generadas con su prioridad. Aquí sí se ven números: es la vista interna de Belo.
3. **Grafo en vivo** (React Flow): nodos de cuenta (con país) y de dispositivo; las cuentas marcadas en rojo. Al marcar una cuenta, animación breve del contagio hacia las cuentas hermanas.
4. **Historial del transfer:** la tabla `history` (estado anterior → nuevo, quién lo disparó y cuándo). Las transiciones hechas por `'sender'` se resaltan para mostrar el control humano.
5. **Métricas sintéticas:** las cifras salen de `src/seed/metrics.json`, generado por `scripts/simulate.ts` ([07](07-escenarios-y-seed.md)). Siempre con la leyenda «Datos sintéticos».

## Criterios de aceptación

- [ ] Ningún número del panel está escrito a mano en el código: todo sale del store o de `metrics.json`.
- [ ] El grafo actualiza el nodo de `@cambio.rapido24` a rojo en < 500 ms tras «Reportar estafa» en el escenario 2.
- [ ] El panel se puede abrir y cerrar sin perder el estado de la demo.
- [ ] Usable en una pantalla de 1366 × 768 junto con las dos vistas (panel como capa superpuesta).
