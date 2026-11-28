# 11 · Rediseño sereno de `CRITICO_ATO` y separación del Círculo de Confianza

**Estado:** Implementado (rama `feat/critico-ato-sereno`; QA visual pendiente) · **Depende de:** [01-contratos](01-contratos.md), store de [02-motor](02-motor.md), [04-vista-remitente](04-vista-remitente.md), [05-vista-destinatario](05-vista-destinatario.md)

Reemplaza la pila de tarjetas rojas superpuestas en `ENFRIAMIENTO_ATO` (Escenario 4) por una jerarquía visual serena con **un solo acento rojo**, menos texto y **separación física** entre la sesión comprometida del atacante y la alerta al Círculo de Confianza.

---

## Problema actual

1. **Saturación roja (~70% de la vista):** 3 bloques rojos/rosados apilados generan alarma visual en lugar de transmitir que APU ya protegió los fondos.
2. **Texto duplicado:** `RiskBanner` (párrafo + lista de motivos) repite la misma información que la tarjeta inferior de enfriamiento de 30 min, y la tarjeta superpuesta (`-mt-8`) corta el contenido anterior.
3. **Confusión de dispositivos:** el botón **«Cancelar y congelar»** del Círculo de Confianza aparece dentro del mismo celular del atacante, mientras debajo de `@retiro.rapido` queda un espacio vacío.
4. **Sensación de pérdida de saldo:** se muestra `$120` en grande sin destacar que los `$1.380` restantes siguen **protegidos en resguardo**.

---

## Principios de diseño del rediseño

- **Regla de un solo acento rojo:** el rojo sólido se reserva **únicamente** para la acción crítica **«Cancelar y congelar»**. El resto usa superficies limpias (`#FFFFFF` / `Mineral Andino`), cabecera carbón (`#1C2220`) para el bloqueo pasivo y petróleo/verde suave (`#0E5A58` / `--brand-primary-soft`) para el dinero protegido.
- **Menos texto, cero MAYÚSCULAS sostenidas:** máximo 2–3 líneas por tarjeta, sin repetir explicaciones.
- **Separación física de los 3 actores en pantalla:**
  - **Izquierda:** sesión comprometida del atacante (`dev-unknown-77`), completamente bloqueada y sin botones.
  - **Derecha arriba:** cuenta destino (`@retiro.rapido`), en espera neutra.
  - **Derecha abajo:** alerta externa al Círculo de Confianza (**Carlos / dispositivo habitual de Rosa**), fuera del marco del teléfono del atacante.
- **Sin cambios en `src/engine/`:** la máquina de estados, `cancelAndFreeze()` y los 39 tests actuales permanecen intactos.

---

## Especificación por bloque

### 1. Teléfono izquierdo — Sesión comprometida (`src/components/sender/SenderView.tsx`)

En `activeTransfer.state === 'ENFRIAMIENTO_ATO'`:

- **Badge superior:** cambia de `APU activo` a **`Sesión bloqueada · dev-unknown-77`** (en carbón/neutro con ícono de candado).
- **Tarjeta de saldo:**
  - Muestra el saldo disponible actual (`$120`).
  - Añade un pill sereno en tono petróleo/verde suave: **`$1.380 protegidos en resguardo`**.
- **Una sola tarjeta de bloqueo compacta** (reemplaza `RiskBanner` + tarjeta de 30 min en este estado):
  - Cabecera en carbón oscuro (`#1C2220`) con texto blanco e ícono de candado: *«Envío pausado · 30 min»* y la cuenta regresiva (`30 min restantes`).
  - **1 frase clara** (`assessment.explanation`), sin lista de bullets duplicada.
  - Motivos en **chips grises suaves** (máximo 2–3, ej. `Dispositivo no reconocido`, `Monto > 90% del saldo`).
  - Pie breve: *«Esta sesión no puede liberar ni confirmar el envío.»*
  - **Cero botones** de acción para el atacante.
  - Accesibilidad: mantiene `role="alert" aria-live="assertive"`, `useRiskSpeech` en Modo Accesible y el botón «Repetir audio» cuando esté activado.

### 2. Teléfono derecho arriba — Destinatario (`src/components/receiver/ReceiverView.tsx`)

En `transfer.state === 'ENFRIAMIENTO_ATO'`:

- Pasa de tono `critical` (rosado/rojo) a tono **`neutral`** (gris/blanco limpio):
  - Badge superior: `En verificación` (neutro/ámbar discreto).
  - Título: *«Pendiente de verificación»*
  - Subtítulo: *«Aún no acreditado.»*

### 3. Columna derecha abajo — Alerta externa al Círculo de Confianza (`src/components/sender/TrustCircleAlertCard.tsx` + `src/App.tsx`)

Se renderiza debajo de `ReceiverView` cuando `activeTransfer?.state === 'ENFRIAMIENTO_ATO'` o `'CANCELADO_CONGELADO'` (solo mientras dura el Escenario 4):

- Tarjeta blanca limpia con borde sutil y sombra ligera, **fuera** del marco del dispositivo del atacante.
- **Cabecera** en petróleo APU (`#0E5A58`) con `/apu-logo.svg`:
  - Título: *«Alerta al Círculo de Confianza»*
  - Subtítulo (sin mayúsculas sostenidas): *«Notificación a Carlos (Madrid) y dispositivo habitual de Rosa»*
- **Cuerpo** (máximo 2 líneas):
  - *«Intento de envío de **$1.380** desde `dev-unknown-77`»*
- **Único botón rojo sólido de toda la pantalla:**
  - **«Cancelar y congelar»** → ejecuta `cancelAndFreeze('@carlos.madrid')`.

### 4. Estado posterior tras cancelar (`CANCELADO_CONGELADO`)

- **Teléfono izquierdo (`SenderView.tsx`):** tarjeta limpia *«Sesión congelada · Operación cancelada»*, saldo restaurado a **`$1.500`** con pill **`Saldo intacto`** y botón «Volver al inicio».
- **Teléfono derecho arriba (`ReceiverView.tsx`):** aviso neutro *«Operación cancelada por seguridad.»*.
- **Tarjeta externa (`TrustCircleAlertCard.tsx`):** reemplaza el botón rojo por confirmación en tono petróleo/verde suave: *«Operación cancelada. El saldo de Rosa está intacto.»*.

---

## Archivos afectados

| Archivo | Cambio |
|---|---|
| `src/components/sender/TrustCircleAlertCard.tsx` | Nuevo componente para la alerta externa al Círculo de Confianza |
| `src/App.tsx` | Monta `TrustCircleAlertCard` en la columna derecha debajo de `ReceiverView` |
| `src/components/sender/SenderView.tsx` | Badge `Sesión bloqueada`, pill de resguardo, tarjeta única carbón en `ENFRIAMIENTO_ATO` y estado limpio en `CANCELADO_CONGELADO` |
| `src/components/receiver/ReceiverView.tsx` | Tono neutro en `ENFRIAMIENTO_ATO` y `CANCELADO_CONGELADO` |

---

## Criterios de aceptación

- [x] En `ENFRIAMIENTO_ATO`, el teléfono izquierdo tiene **0 botones** de acción (salvo «Repetir audio» si Modo Accesible está activo).
- [x] La alerta de Carlos está físicamente fuera del marco del teléfono del atacante (columna derecha debajo de `ReceiverView`).
- [x] El único CTA rojo sólido visible en `ENFRIAMIENTO_ATO` es **«Cancelar y congelar»**.
- [x] No hay textos en mayúsculas sostenidas ni mensajes duplicados de «Operación retenida...».
- [ ] En viewport `1366 × 768`, ambos teléfonos + la tarjeta externa caben de forma equilibrada y legible.
- [ ] Cumple WCAG 2.2 AA (contraste ≥ 4.5:1 en modo normal y ≥ 7:1 en Modo Accesible) y `src/engine/` no se modifica (`39/39` tests en verde).

> **Notas de implementación:** el teléfono izquierdo usa el nuevo `src/components/sender/AtoLockCard.tsx` (cabecera carbón, explicación de 1 frase, chips de motivos y audio en Modo Accesible). Los montos salen de `activeTransfer.request.amount` y `rosa.balance`, no están fijos. `src/engine/` no se modificó y `npm test` da **45/45** (los 39 del spec más los tests añadidos por el spec 10). Sigue pendiente la QA manual en navegador del layout a `1366 × 768` y del contraste WCAG (axe).
