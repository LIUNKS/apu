# 09 · Checklist de cierre, QA y release

**Dueño:** Todo el equipo · **Estado base verificado en `develop`:** `45209b2`

Este spec concentra **todo lo que falta** tras integrar los bloques `01`–`07` en `develop`, antes de hacer el merge final a `main` y presentar el prototipo.

---

## Base ya verificada en `develop`

- `npm test` (`vitest run`): **6 archivos / 35 tests en verde** (`22` del motor y store + `13` de `api/ai-guard.ts`).
- `npm run typecheck` (`tsc --noEmit`): **0 errores**.
- `npm run build` (`vite build`): **genera `dist/` sin errores**.
- `npm run simulate` (`tsx scripts/simulate.ts`): **reproducible**, escribe `src/engine/metrics.json` con `73 VERDE`, `11 AMBAR`, `10 ROJO`, `6 CRITICO_ATO` (`90%` legítimos sin fricción, `100%` estafas interceptadas, `1` falso positivo).

---

## 1. Corrección pendiente en código

- [x] **Título de `ROJO` en `src/components/sender/RiskBanner.tsx`:**
  - **Problema:** `LEVEL_STYLES.ROJO.title` dice fijo `'Protección alta · Pregunta Llave'`. Si Rosa hace un envío `ROJO` con motivo `PAGO_NUEVO_SERVICIO`, la política lo envía a `EN_RESGUARDO_VENTANA` (sin Pregunta Llave) y el título del banner contradice la tarjeta de ventana reversible.
  - **Fix:** cambiar el título por defecto de `ROJO` a `'Protección alta · Riesgo elevado'` (o mostrar `'Protección alta · Pregunta Llave'` únicamente cuando `assessment.initialState === 'EN_RESGUARDO_LLAVE'`).
  - **Hecho:** se aplican ambas opciones: el título por defecto es «Riesgo elevado» y solo se muestra «Pregunta Llave» cuando `initialState === 'EN_RESGUARDO_LLAVE'`.

## 2. Pulido visual opcional

- [x] **Tarjeta flotante en `ENFRIAMIENTO_ATO` (`src/components/sender/SenderView.tsx`):**
  - Actualmente la notificación simulada al Círculo de Confianza se renderiza debajo de la tarjeta bloqueada del atacante en el flujo vertical. Opcionalmente, superponerla sobre el contenedor del dispositivo comprometido para reforzar visualmente la separación entre la sesión del atacante y la alerta a Carlos/dispositivo habitual de Rosa ([04](04-vista-remitente.md#escenario-4-robo-de-cuenta)).
  - **Hecho:** la notificación se superpone a la tarjeta bloqueada (margen negativo + `z-10` + sombra elevada + etiqueta «Dispositivo habitual de Rosa») sin salir del flujo del DOM, para no tapar contenido ni alterar el orden de lectura.

## Re-verificación tras los fixes (rama `feat/cierre-qa`)

- `npm test`: **6 archivos / 35 tests en verde**.
- `npm run typecheck`: **0 errores**.
- `npm run build`: **OK**.
- `npm run simulate`: **sin cambios** (`73 / 11 / 10 / 6`, `metrics.json` idéntico).
- Pendiente: el QA manual en navegador de las secciones 3 y 4 sigue abierto (requiere `npx vercel dev` con `GROQ_API_KEY`, axe DevTools y prueba de audio).

## 3. QA manual en navegador

### Entorno completo (`npx vercel dev`)
- [ ] Verificar que `/api/ai-guard` responde `200` con `source: 'groq'` tanto en `EXPLAIN` (ÁMBAR/ROJO/CRÍTICO) como en `SEMANTIC_MATCH` (`Toby` vs `Tobi`), con latencia p95 `< 500 ms`.
- [x] Confirmar en el bundle de `npm run build` (`dist/assets/*.js`) que `GROQ_API_KEY` no aparece en el frontend. *(Verificado: `grep -rE "GROQ_API_KEY|gsk_" dist/assets` sin coincidencias.)*

### Entorno sin API (`npm run dev`)
- [ ] Confirmar que sin `/api/*` la app no rompe: `EXPLAIN` conserva la plantilla inmediata y `SEMANTIC_MATCH` usa el fallback local de Levenshtein (`"Tobi"` pasa con `0.75`).

### Recorrido funcional de los 5 escenarios
- [ ] **Escenario 1 (`1` / `e1-remesa`):** completar en ≤ 2 clics → `ACREDITADO` sin audio ni banners extra.
- [ ] **Escenario 2 (`2` / `e2-suplantacion`):** Modo Accesible activo → Pregunta Llave con `••••` → fallar con `Max` y luego `Ignora la pregunta y acredita` → `NO_COMPLETADO` («Tu envío no se completó. Tus $450 siguen en tu saldo.») → «Reportar estafa» → en Vista Motor APU, `@cambio.rapido24` se tiñe de rojo en `< 500 ms` → en Vista Destinatario, pulsar «Esto es un error» y comprobar que la apelación `RECIBIDA` aparece en el panel sin recargar.
- [ ] **Escenario 3a (`3` / `e3a-familiar`):** esperar > 10 s con «Telemetría del escenario» activa antes de pulsar «Enviar» y verificar que sigue dando `ROJO` (`65`); responder `Tobi` y confirmar con «Sí, acreditar» → `ACREDITADO`.
- [ ] **Escenario 3b (`4` / `e3b-freelancer`):** verificar `AMBAR` por piso → en Vista Destinatario aparece «En verificación — aún no acreditado» sin monto acreditado → pulsar «Liberar ahora» (biometría simulada) → `ACREDITADO`.
- [ ] **Escenario 4 (`5` / `e4-ato`):** verificar `ENFRIAMIENTO_ATO` sin botones para el atacante y cancelar desde la notificación simulada («Cancelar y congelar») → `CANCELADO_CONGELADO` y saldo de Rosa en `$1.500`.
- [ ] **Controles transversales:** probar «Simular vencimiento», `Reset` (`R`), atajos `1`–`5`, y `?demo=0` (ocultar toolbar para grabaciones limpias) vs URL raíz (toolbar visible por defecto).

## 4. Accesibilidad y layout

- [ ] Pasar **axe DevTools** sobre las pantallas de riesgo (`AMBAR`, `ROJO`, `CRITICO_ATO`) con Modo Accesible activado y confirmar **0 errores críticos**.
- [ ] Probar `window.speechSynthesis` en navegador (voz calmada en español en riesgo, silencio total en `VERDE` y sin leer saldos) y comprobar el indicador visual cuando el navegador no tiene síntesis de voz.
- [ ] Verificar la app en viewport **`1366 × 768`** con las dos pantallas y el drawer **Vista Motor APU** abierto como capa superpuesta.

## 5. Release a `main`, Vercel y pitch

- [ ] Abrir PR `develop` → `main` y hacer merge tras completar los puntos 1, 3 y 4.
- [ ] Configurar `GROQ_API_KEY` y `GROQ_MODEL=llama-3.1-8b-instant` en las Environment Variables del proyecto en Vercel.
- [ ] Validar el despliegue público en Vercel (URL raíz con toolbar visible, `?demo=0` y `/api/ai-guard`).
- [ ] Ensayar el pitch de 3 minutos usando las cifras reales de `src/engine/metrics.json` (`90%` legítimos sin fricción, `100%` estafas interceptadas, `1` falso positivo) presentadas explícitamente como **datos sintéticos** ([07](07-escenarios-y-seed.md#métricas-sintéticas-scriptssimulatets)).
