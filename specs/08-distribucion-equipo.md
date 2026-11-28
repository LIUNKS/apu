# 08 · Distribución del equipo (4 integrantes)

**Dueños:** Todo el equipo (**Johann, Pablo, Gonzalo y Ander**) · **Depende de:** [01](01-contratos.md)–[07](07-escenarios-y-seed.md)

Plan de ejecución en paralelo adaptado para **4 integrantes** (originalmente redactado para 5 roles), diseñado para evitar conflictos de Git, sobrescrituras y bloqueos entre frontend, motor e IA.

> **Regla de oro:** cada archivo del repositorio tiene **un único dueño**. Nadie edita archivos fuera de su bloque sin avisar al equipo antes. Si prefieren intercambiar bloques completos entre ustedes, háganlo **antes** de iniciar la Fase 0.

---

## Asignación de specs, ramas y archivos exclusivos

| Integrante | Rol / Equiv. en specs | Specs | Rama | Archivos exclusivos (nadie más los toca) |
|---|---|---|---|---|
| **Johann** | Motor & Store *(Dev 4)* | [01](01-contratos.md) + [02](02-motor.md) | `feat/motor` | `src/shared/*`, `src/engine/*` *(salvo `seed.ts` y `metrics.json`)*, `src/store/useDemoStore.ts`, `package.json`, `tsconfig.json` |
| **Pablo** | Vista Remitente + WCAG *(Dev 1)* | [04](04-vista-remitente.md) | `feat/sender` | `src/components/sender/*`, `src/hooks/useTelemetry.ts`, `src/index.css` |
| **Gonzalo** | Destinatario + Seed/Sim *(Dev 2 + datos Dev 5)* | [05](05-vista-destinatario.md) + [07](07-escenarios-y-seed.md) | `feat/receiver-seed` | `src/components/receiver/*`, `src/components/DemoToolbar.tsx`, `src/engine/seed.ts`, `scripts/simulate.ts`, `src/engine/metrics.json` |
| **Ander** | Monitor + Adaptador IA *(Dev 3 + IA Dev 5)* | [03](03-ai-guard.md) + [06](06-vista-motor.md) | `feat/monitor-ai` | `api/ai-guard.ts`, `.env.example`, `src/components/monitor/*`, `README.md` (raíz) |

---

## Flujo de trabajo por fases

La única etapa secuencial es un arranque corto de **30–45 min (Fase 0)** para congelar tipos y firmas en `main`. A partir de ahí, los 4 trabajan **100% en paralelo**.

```text
Hora 0:00 ──► Fase 0 en main (Johann congela src/shared/ + esqueleto de useDemoStore; Gonzalo sube seed.ts)
                  │
Hora 0:45 ────────┼──────────────────────────────────────────────────────────────────────┐
                  │  FASE 1 · TRABAJO 100% EN PARALELO (0 archivos compartidos)          │
                  ├── Johann  (feat/motor):         score, policy, ledger, grafo, store real, Vitest
                  ├── Pablo   (feat/sender):        SenderView, useTelemetry, Modo Accesible, audio
                  ├── Gonzalo (feat/receiver-seed): ReceiverView, DemoToolbar, scripts/simulate.ts
                  └── Ander   (feat/monitor-ai):    api/ai-guard.ts (Groq), EngineMonitorDrawer, README
                  │                                                                      │
Final      ───────┴── Fase 2 · Merge ordenado: Johann → Gonzalo (corre simulate) → Pablo y Ander
```

### Fase 0 — Cimiento en `main` (30–45 min, antes de abrir ramas)

1. **Johann** sube a `main`:
   - `package.json` con `vitest`, `zod`, `tsx` y los scripts `"test": "vitest run"` y `"simulate": "tsx scripts/simulate.ts"`.
   - `tsconfig.json` incluyendo `"scripts"` en `"include"`.
   - `src/shared/contracts.ts`, `src/shared/inputGuard.ts` y `src/shared/explain.ts` según [01](01-contratos.md).
   - Esqueleto tipado de `src/store/useDemoStore.ts` con toda la interfaz `DemoStore` (acciones stub temporalmente) y ajuste mínimo de los placeholders existentes para que `npm run typecheck` pase en `main`.
2. **Gonzalo** sube enseguida a `main`:
   - `src/engine/seed.ts` (`createSeedWorld(now)` y `DEMO_PRESETS`) importando tipos exclusivamente desde `@/shared/contracts`.
3. **Control de salida de Fase 0:** todos verifican `npm run typecheck` en verde sobre `main`. A partir de ese commit se congelan `src/shared/` y las firmas de `DemoStore`, y cada integrante abre su rama desde `main`.

### Fase 1 — Desarrollo en paralelo (4 ramas independientes)

- **Johann (`feat/motor`):** no necesita ninguna pantalla para trabajar; prueba todo con `npm test` (Vitest) sobre escenarios, transiciones, guardas, deltas e invariantes.
- **Pablo (`feat/sender`):** no espera al motor; consume el estado y acciones tipadas de `useDemoStore` desde el minuto 1 y aplica los ajustes de `src/index.css` (`--apu-body-size: 20px` y `button:not([role="switch"])` en Modo Accesible).
- **Gonzalo (`feat/receiver-seed`):** construye `ReceiverView`, `DemoToolbar` (visible por defecto, `?demo=0`, atajos `1`–`5` y `R`) y deja listo `scripts/simulate.ts` contra la firma `assess()` de `src/engine/index.ts`.
- **Ander (`feat/monitor-ai`):** implementa `api/ai-guard.ts` importando `../src/shared/inputGuard.ts` y `../src/shared/explain.ts` (ya congelados en Fase 0), construye `EngineMonitorDrawer` con React Flow y redacta el `README.md` raíz.

### Fase 2 — Orden de merge a `main` y cierre

1. **Johann** mergea `feat/motor` primero → activa el motor real detrás de `useDemoStore` sin romper firmas.
2. **Gonzalo** actualiza su rama desde `main` (`git merge main` o `rebase`), ejecuta `npm run simulate` para generar el `src/engine/metrics.json` real con el motor y mergea `feat/receiver-seed`.
3. **Pablo** (`feat/sender`) y **Ander** (`feat/monitor-ai`) mergean en cualquier orden (sus archivos no colisionan entre sí).
4. **Cierre conjunto:** prueba end-to-end de los 5 escenarios (`e1-remesa`, `e2-suplantacion`, `e3a-familiar`, `e3b-freelancer`, `e4-ato`) con `npx vercel dev`, verificación de `npm test`, `npm run typecheck`, `npm run build` y despliegue en Vercel.

---

## Checklist por integrante

### Johann — `feat/motor` ([01](01-contratos.md) + [02](02-motor.md))
- [ ] **Fase 0:** publicar `src/shared/contracts.ts`, `src/shared/inputGuard.ts`, `src/shared/explain.ts`, esqueleto de `useDemoStore.ts`, `package.json` y `tsconfig.json` con `tsc --noEmit` verde.
- [ ] Implementar `score.ts`, `policy.ts`, `reputation.ts`, `graphStore.ts` (`report` + `evaluateGraphFlag`), `ledger.ts`, `keyQuestion.ts`, `appeals.ts`, `riskEngine.ts` e `index.ts`.
- [ ] Conectar `useDemoStore.ts` real (inyección de `demoNow`, `loadScenario` reiniciando `world`, llamada async a `/api/ai-guard` para `EXPLAIN` con guarda de `requestId` y fallback cliente de `SEMANTIC_MATCH`).
- [ ] Pasar todos los tests de [02](02-motor.md#criterios-de-aceptación) (`npm test` + `npm run typecheck`).
- [ ] **No tocar:** `src/components/*`, `src/hooks/*`, `src/engine/seed.ts`, `src/engine/metrics.json`, `api/*`.

### Pablo — `feat/sender` ([04](04-vista-remitente.md))
- [ ] Reemplazar `src/hooks/useTelemetry.ts` por `TelemetrySnapshot` (`live` vs `preset` según `usePresetTelemetry`).
- [ ] Implementar `SenderView` (o subcomponentes dentro de `src/components/sender/`): inicio, ficha de destinatario con `publicHint`, renderizado por `transfer.state` (y `pendingAssessment.initialState` antes de crear Pregunta Llave), pregunta de contexto ÁMBAR/ROJO y tarjeta flotante ATO (`cancelAndFreeze('@carlos.madrid')`).
- [ ] Implementar Modo Accesible WCAG 2.2 AA, `speechSynthesis` solo en riesgo (nunca saldos ni `VERDE`) y actualizar `src/index.css` (`--apu-body-size: 20px` y `button:not([role="switch"])`).
- [ ] Pasar `npm run typecheck` y revisión `axe DevTools` sin errores críticos.
- [ ] **No tocar:** `src/engine/*`, `src/shared/*`, `src/store/*`, `src/components/receiver/*`, `src/components/monitor/*`, `api/*`.

### Gonzalo — `feat/receiver-seed` ([05](05-vista-destinatario.md) + [07](07-escenarios-y-seed.md))
- [ ] **Fase 0:** publicar `src/engine/seed.ts` (`createSeedWorld`, `DEMO_PRESETS` con los 5 escenarios, las 7 cuentas y los 2 envíos previos).
- [ ] Implementar `ReceiverView` (o subcomponentes dentro de `src/components/receiver/`): estados sincronizados, formulario de Pregunta Llave (máx. 40 caracteres, mensaje unificado de error) y banner discreto «Esto es un error» (`submitAppeal(target)`).
- [ ] Ampliar `src/components/DemoToolbar.tsx`: visible por defecto (ocultable con `?demo=0`), presets `e1-remesa`..`e4-ato`, toggle de telemetría de escenario, «Simular vencimiento», Reset y atajos `1`–`5` + `R`.
- [ ] Implementar `scripts/simulate.ts` (semilla fija `SEED=42`, 100 envíos sintéticos) y generar `src/engine/metrics.json` tras el merge de Johann.
- [ ] **No tocar:** `src/shared/*`, `src/store/*`, `src/engine/*` (salvo `seed.ts` y `metrics.json`), `src/components/sender/*`, `src/components/monitor/*`, `api/*`.

### Ander — `feat/monitor-ai` ([03](03-ai-guard.md) + [06](06-vista-motor.md))
- [ ] Implementar `api/ai-guard.ts` con SDK `openai` hacia Groq (`GROQ_MODEL`, timeout `1500 ms`, validación `zod`, importando `../src/shared/inputGuard.ts` y `../src/shared/explain.ts`, sin loguear `expected`/`candidate`).
- [ ] Actualizar `.env.example` añadiendo `GROQ_MODEL=llama-3.1-8b-instant`.
- [ ] Implementar `EngineMonitorDrawer` (o subcomponentes en `src/components/monitor/`): score auditable + factores + pisos + `policyVersion` + `explanationSource`, reputación + `world.alerts` + `world.appeals`, grafo React Flow con animación de contagio, historial `transfer.history` con `deltas` y métricas desde `metrics.json`.
- [ ] Crear `README.md` en la raíz con instrucciones para levantar con `npx vercel dev`, `npm run dev`, `npm test` y `npm run simulate`.
- [ ] **No tocar:** `src/shared/*`, `src/engine/*`, `src/store/*`, `src/components/sender/*`, `src/components/receiver/*`, `src/components/DemoToolbar.tsx`.

---

## Reglas anti-colisiones

1. **Archivos congelados para todo el equipo:** nadie modifica `src/App.tsx` ni edita primitivos existentes en `src/components/ui/*`. Si alguien necesita un componente UI nuevo (por ejemplo `input.tsx`), crea ese archivo nuevo sin tocar los existentes.
2. **Cambios de emergencia en contratos:** si durante Fase 1 hace falta ajustar un tipo en `src/shared/contracts.ts` o una acción en `DemoStore`, se acuerda en el chat del equipo y **solo Johann** lo aplica en un PR chico a `main`, tras lo cual los demás hacen `git pull` / `rebase`.
3. **Verificación previa al PR:** ningún PR se abre a `main` sin `npm run typecheck` y `npm run build` en verde.
