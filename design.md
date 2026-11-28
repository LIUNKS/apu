# Design System & Estética Visual — APU: El guardián invisible de la plata

> **Propósito de este documento:** Definir únicamente la identidad visual, sistema de diseño (tokens, colores, tipografía, geometría, componentes, accesibilidad y tono visual) de **APU**. Las especificaciones técnicas, contratos y lógica del motor viven en documentos separados.

---

## 1. Dirección Estética y Principios Visuales

APU adopta la **fluidez humana y cercanía de las billeteras LatAm modernas (como Belo)** —casi nula fricción visual, montos escaneables en un segundo, esquinas generosas y lenguaje cotidiano sin jerga bancaria— pero reemplaza el código cromático cripto/neón por una identidad propia llamada **«Mineral Andino + Petróleo Guardián»** para la app móvil, y **«Obsidiana Forense»** para el panel de control y motor interno.

| Qué tomamos de Belo (ADN UX) | Qué hace único a APU (Identidad propia) |
| :--- | :--- |
| Jerarquía enfocada en el saldo y el `@belotag`. | Paleta cálida **Mineral Andino** (`#F7F7F4` + `#0E5A58`) en lugar de morado eléctrico (`#6B00F9`), azul noche o verde neón. |
| Tarjetas suaves, bordes amplios y aire visual. | Contraste dual intencional: **luz cálida y confiable** en los teléfonos vs. **oscuro forense** en la consola del motor APU. |
| Flujo de envío limpio sin menús burocráticos. | Fricción estética progresiva: invisible en envíos habituales (`VERDE`), inconfundible y protectora cuando hay riesgo. |
| Microcopy directo y cercano (*«tu plata»*). | Señalización multimodal accesible (color + ícono + etiqueta + voz en riesgo) pensada para usuarios como Rosa. |

### Principios rectores
1. **Invisible en calma, inconfundible en riesgo:** En operaciones seguras, la interfaz se siente liviana y rápida. El escudo protector solo toma protagonismo visual cuando detecta una anomalía.
2. **Calidez humana vs. precisión técnica:** La billetera móvil transmite calma, cercanía y resguardo; la **Vista Motor APU** transmite rigor analítico y trazabilidad en tiempo real.
3. **Nunca solo color:** Todo estado de riesgo (`VERDE`, `AMBAR`, `ROJO`, `CRITICO_ATO`) combina fondo tintado, borde definido, ícono vectorial inequívoco y texto claro.
4. **Diseño para Rosa primero:** Legibilidad nativa (mínimo `16px` en móvil), botones amplios (`>= 48px`) y un **Modo Accesible (WCAG 2.2 AAA)** real, no cosmético.

---

## 2. Paleta de Colores y Tokens Semánticos

El sistema utiliza una arquitectura de **3 capas** (Primitivos → Semánticos → Componente) para garantizar consistencia entre la billetera clara, el drawer técnico oscuro y el Modo Accesible.

### A. Billetera Móvil — Modo Claro Cálido («Mineral Andino»)

| Rol | Token CSS | Hex | Uso y contraste |
| :--- | :--- | :--- | :--- |
| Escenario desktop | `--canvas-stage` | `#ECEBE4` | Fondo general donde reposan los dos teléfonos simulados. |
| Fondo de app móvil | `--surface-app` | `#F7F7F4` | Base Alabastro Mineral (evita el blanco clínico frío). |
| Tarjeta elevada | `--surface-card` | `#FFFFFF` | Contenedores de saldo, envío, historial y preguntas llave. |
| Superficie sutil | `--surface-subtle` | `#F0EFEA` | Inputs en reposo, chips informativos y bloques secundarios. |
| Borde sutil | `--border-subtle` | `#E4E2DA` | Separadores suaves de tarjetas y filas. |
| Borde fuerte | `--border-strong` | `#CBC8BC` | Contorno de inputs enfocados o tarjetas delimitadas. |
| Texto primario | `--text-primary` | `#141817` | Obsidiana profunda. Montos, títulos y CTAs de texto (> 16:1). |
| Texto secundario | `--text-secondary` | `#4F5B58` | Subtítulos, etiquetas de `@belotag` y contexto (> 6.5:1). |
| Texto atenuado | `--text-muted` | `#6B7774` | Marcas de tiempo, ayudas y texto terciario (>= 4.5:1). |

### B. Marca APU («Petróleo Guardián» — sin morados ni neones)

| Rol | Token CSS | Hex | Uso |
| :--- | :--- | :--- | :--- |
| Primario | `--brand-primary` | `#0E5A58` | Botón principal (*Enviar*), foco activo y escudo APU (7.9:1 con `#FFFFFF`). |
| Primario Hover | `--brand-primary-hover` | `#094442` | Estado hover en botones principales. |
| Primario Active | `--brand-primary-active` | `#063230` | Estado presionado en móvil y desktop. |
| Tinte suave | `--brand-primary-soft` | `#E4F2F1` | Badges de confianza, avatar de contacto frecuente y chips activos. |
| Acento secundario | `--brand-secondary` | `#2F4858` | Pizarra glaciar para acciones neutras o enlaces secundarios (no compite con `AMBAR`). |

### C. Semántica de Riesgo (4 Niveles con Contraste AA/AAA)

| Nivel | Fondo tintado (`tint`) | Borde (`border`) | Texto (`ink`) | Acento sólido (`solid`) | Ícono obligatorio (`Lucide`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **VERDE** | `#ECFDF3` | `#86EFAC` | `#065F46` | `#059669` | `ShieldCheck` |
| **AMBAR** | `#FFFBEB` | `#FCD34D` | `#92400E` | `#D97706` | `Clock` / `ShieldAlert` |
| **ROJO** | `#FEF2F2` | `#FCA5A5` | `#991B1B` | `#DC2626` | `KeyRound` + `ShieldAlert` |
| **CRITICO_ATO** | `#FFF1F2` | `#BE123C` | `#881337` | `#BE123C` | `OctagonAlert` / `LockKeyhole` |

* **Diferenciación visual crítica:**
  * En **ROJO**, el botón protector de cancelación (*«Recuperar mi plata ahora»*) usa relleno sólido `--risk-red-cta: #B91C1C` con texto `#FFFFFF` para guiar el ojo sin dudas.
  * En **CRITICO_ATO**, la cabecera de alerta usa fondo sólido de emergencia `--risk-critical-banner: #450A0A` con texto `#FFFFFF`, separándolo visualmente de un `ROJO` estándar.

### D. Consola Técnica — Modo Oscuro («Obsidiana Forense»)
Aplicado únicamente a la barra superior `DemoToolbar` y al drawer **Vista Motor APU** (incluyendo el lienzo de React Flow):

| Rol | Token CSS | Hex | Uso |
| :--- | :--- | :--- | :--- |
| Fondo base | `--engine-bg` | `#0E1211` | Fondo principal del drawer y toolbar superior. |
| Tarjeta bento | `--engine-surface` | `#161C1B` | Módulos de métricas, factores de riesgo y leyenda del grafo. |
| Borde técnico | `--engine-border` | `#25302E` | Grilla sutil de contenedores y divisores. |
| Texto primario | `--engine-text` | `#F1F5F4` | Títulos, valores de score y etiquetas de nodos. |
| Texto secundario | `--engine-text-muted` | `#94A39F` | Metadatos, etiquetas de eje y notas de datos sintéticos. |
| Acento guardián | `--engine-accent` | `#2DD4BF` | Indicador de motor activo, nodos sanos destacados y telemetría. |

### E. Variables CSS Listas para Tailwind / shadcn

```css
:root {
  /* Superficies y texto — Mineral Andino */
  --canvas-stage: #ECEBE4;
  --surface-app: #F7F7F4;
  --surface-card: #FFFFFF;
  --surface-subtle: #F0EFEA;
  --border-subtle: #E4E2DA;
  --border-strong: #CBC8BC;
  --text-primary: #141817;
  --text-secondary: #4F5B58;
  --text-muted: #6B7774;

  /* Marca — Petróleo Guardián */
  --brand-primary: #0E5A58;
  --brand-primary-hover: #094442;
  --brand-primary-active: #063230;
  --brand-primary-soft: #E4F2F1;
  --brand-secondary: #2F4858;
  --focus-ring: #0E5A58;

  /* Semántica de riesgo */
  --risk-green-tint: #ECFDF3;
  --risk-green-border: #86EFAC;
  --risk-green-ink: #065F46;
  --risk-green-solid: #059669;

  --risk-amber-tint: #FFFBEB;
  --risk-amber-border: #FCD34D;
  --risk-amber-ink: #92400E;
  --risk-amber-solid: #D97706;

  --risk-red-tint: #FEF2F2;
  --risk-red-border: #FCA5A5;
  --risk-red-ink: #991B1B;
  --risk-red-solid: #DC2626;
  --risk-red-cta: #B91C1C;

  --risk-critical-tint: #FFF1F2;
  --risk-critical-border: #BE123C;
  --risk-critical-ink: #881337;
  --risk-critical-solid: #BE123C;
  --risk-critical-banner: #450A0A;

  /* Consola Oscura — Obsidiana Forense */
  --engine-bg: #0E1211;
  --engine-surface: #161C1B;
  --engine-border: #25302E;
  --engine-text: #F1F5F4;
  --engine-text-muted: #94A39F;
  --engine-accent: #2DD4BF;

  /* Geometría y elevación */
  --radius-device: 36px;
  --radius-card: 20px;
  --radius-alert: 16px;
  --radius-input: 14px;
  --radius-pill: 9999px;
  --shadow-card: 0 1px 2px rgba(20, 24, 23, 0.05), 0 6px 16px rgba(20, 24, 23, 0.04);
  --shadow-device: 0 20px 50px rgba(20, 24, 23, 0.14), 0 2px 8px rgba(20, 24, 23, 0.06);
  --shadow-drawer: -12px 0 40px rgba(0, 0, 0, 0.35);
}

[data-theme="accessible"] {
  --surface-app: #FFFFFF;
  --surface-card: #FFFFFF;
  --surface-subtle: #F3F4F6;
  --border-subtle: #141817;
  --border-strong: #000000;
  --text-primary: #000000;
  --text-secondary: #111827;
  --text-muted: #1F2937;

  --brand-primary: #003B39;
  --brand-primary-hover: #002826;
  --brand-primary-active: #001A19;
  --brand-primary-soft: #D1EAE8;
  --focus-ring: #000000;

  --risk-amber-tint: #FEF3C7;
  --risk-amber-border: #92400E;
  --risk-amber-ink: #451A03;

  --risk-red-tint: #FEE2E2;
  --risk-red-border: #991B1B;
  --risk-red-ink: #450A0A;
  --risk-red-cta: #8C0000;

  --risk-critical-tint: #FFE4E6;
  --risk-critical-border: #881337;
  --risk-critical-ink: #4C0519;
  --risk-critical-banner: #2A030B;

  --shadow-card: none;
}
```

---

## 3. Tipografía y Jerarquía Numérica

### Familias tipográficas
* **Display y Títulos:** `Plus Jakarta Sans` (pesos `600`, `700`, `800`) — geométrica, amigable y moderna sin perder autoridad financiera.
* **Cuerpo e Interfaz:** `Inter` (pesos `400`, `500`, `600`) — máxima legibilidad en pantallas pequeñas y textos de advertencia.
* **Datos Técnicos e Identificadores:** `JetBrains Mono` (pesos `400`, `500`, `600`) — exclusiva para `@belotag`, `device_id`, scores (`0–100`), temporizadores y métricas del motor.

```css
--font-display: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
--font-sans: 'Inter', system-ui, -apple-system, sans-serif;
--font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace;
```

### Escala tipográfica (Modo Estándar vs. Modo Accesible)

| Nivel | Uso | Estándar (Tamaño / Alto línea / Peso) | Modo Accesible | Tracking |
| :--- | :--- | :--- | :--- | :--- |
| `Display Saldo` | Saldo principal y monto a enviar | `36px–40px` / `1.1` / `800` | `44px` / `1.1` / `800` | `-0.03em` |
| `H1` | Cabecera de pantalla o estado crítico | `24px` / `1.2` / `700` | `28px` / `1.2` / `700` | `-0.02em` |
| `H2` | Títulos de tarjeta y Pregunta Llave | `20px` / `1.3` / `700` | `24px` / `1.3` / `700` | `-0.015em` |
| `Title` | Nombres de contacto y botones primarios | `16px–18px` / `1.35` / `600` | `20px` / `1.35` / `700` | `-0.01em` |
| `Body` | Textos explicativos y avisos de seguridad | `16px` / `1.5` / `400–500` | `19px` / `1.55` / `500` | `0` |
| `Caption / Label` | Etiquetas de input, badges y estado | `13px–14px` / `1.4` / `500` | `16px` / `1.45` / `600` | `0.01em` |
| `Mono Tag` | `@belotag`, `device_id`, timers | `13px–14px` / `1.4` / `500` | `16px` / `1.4` / `600` | `0` |

### Reglas numéricas obligatorias
* Aplicar `font-variant-numeric: tabular-nums` en todos los saldos, montos de envío, cuentas regresivas y scores de riesgo para evitar saltos horizontales al actualizar en vivo.
* La respuesta enmascarada de la Pregunta Llave (`••••`) se renderiza en `JetBrains Mono` con `letter-spacing: 0.25em`, tamaño `18px` y contraste completo (`--text-primary`).

---

## 4. Geometría, Espaciado, Elevación y Targets Táctiles

* **Grilla espacial:** Múltiplos de `4px` y `8px`. Margen lateral interno en móvil: `20px`; separación entre tarjetas: `12px–16px`; separación mínima entre botones adyacentes: `10px`.
* **Radios de borde (herencia suave estilo Belo):**
  * Carcasa del teléfono simulado: `36px`
  * Tarjetas principales y de estado: `20px` (`24px` en tarjeta de saldo)
  * Banners de alerta y Pregunta Llave: `16px`
  * Campos de texto (`input`): `14px`
  * Botones de acción en móvil: `9999px` (pill completo) o `16px` para botones de bloque ancho con jerarquía crítica.
  * Badges / chips de estado: `9999px`
* **Elevación limpia:** Superficies delimitadas principalmente por borde `1px solid var(--border-subtle)` y sombras muy suaves (`--shadow-card`), evitando sombras pesadas o borrosas.
* **Áreas táctiles:** Todo elemento interactivo en las vistas móviles tiene altura y ancho mínimo de `48×48px` (`56px` en Modo Accesible).

---

## 5. Estética de Componentes Clave

### A. Jerarquía de Botones (CTAs)
Nunca compiten dos botones sólidos con el mismo peso visual en una misma tarjeta:

1. **Primario (`Enviar`, `Confirmar`):** Relleno `#0E5A58`, texto `#FFFFFF`, peso `600`, radio pill o `16px`. Hover `#094442`, Active scale `0.98`.
2. **Escape Protector (`Recuperar mi plata ahora`):** Relleno `#B91C1C`, texto `#FFFFFF`, ícono `Undo2` o `ShieldAlert` a la izquierda. Ocupa el ancho completo en tarjetas `AMBAR` y `ROJO`.
3. **Confirmación Humana (`Sí, acreditar`):** Relleno `#065F46`, texto `#FFFFFF`, separado al menos `12px` del botón secundario de rechazo/recuperación, precedido por la comparación visual clara de lo que respondió el destinatario.
4. **Secundario / Apelación (`Esto es un error`, `Simular vencimiento`):** Fondo `#FFFFFF` o `#F0EFEA`, borde `1px solid var(--border-strong)`, texto `#141817`.
5. **Estado Deshabilitado:** Opacidad `0.45`, cursor `not-allowed`, sin efecto de presión.

### B. Tarjetas de Estado de Transferencia (Anatomía Visual)

| Estado | Vista Remitente (Rosa — Izquierda) | Vista Destinatario (Derecha) |
| :--- | :--- | :--- |
| **VERDE** | Tarjeta blanca limpia con check `#059669`, monto en `tabular-nums`, sin badges de alerta ni banners técnicos. | Acreditación instantánea con comprobante ligero en `#ECFDF3` suave. |
| **AMBAR** | Tarjeta con borde `#FCD34D` y fondo `#FFFBEB`. Barra de progreso regresiva (`10 min`) + opción biométrica de liberar o botón protector rojo. | Tarjeta en tono neutro/ámbar suave con badge pill `Clock`: *«En verificación — aún no acreditado»* y monto atenuado (no disponible aún). |
| **ROJO** | Banner de advertencia fija arriba (*«Nunca digas esta respuesta por llamada ni por chat...»*), campo Pregunta Llave, badge de intentos restantes (`2 de 2`) y respuesta oculta `••••` tras enviar. **Sin botón de liberar.** | Pantalla enfocada en responder la Pregunta Llave con input claro (`48px`), helper text y feedback inmediato de intentos restantes. |
| **CRITICO_ATO** | Cabecera sólida `#450A0A` con ícono `OctagonAlert`, mensaje de enfriamiento (`30 min`) sin liberación anticipada y tarjeta de notificación al **Círculo de Confianza (Carlos · Madrid)** con acción de congelar en 1 toque. | Bloqueo informativo sobrio indicando operación detenida por verificación de dispositivo y seguridad de cuenta. |

### C. Inputs y Formularios
* **Etiquetas visibles siempre arriba del campo** (prohibido usar solo `placeholder` como etiqueta).
* Altura mínima `48px`, padding horizontal `16px`, fondo `#F0EFEA` en reposo que cambia a `#FFFFFF` con borde `2px solid #0E5A58` al enfocar.
* Mensajes de ayuda en `--text-secondary` (`14px`) debajo del campo; errores inline en `#991B1B` con ícono `AlertCircle`.

---

## 6. Layout Visual y Grafo Forense (React Flow)

### Escenario Dual Sincronizado (Desktop)
* **Barra superior (`DemoToolbar`):** Altura fija `56px`, superficie `#0E1211`, borde inferior `#25302E`. Agrupa selector segmentado de los 4 escenarios, botón ghost *«Simular vencimiento»*, reset en 1 clic y botón destacado **Vista Motor APU** (con acento `#2DD4BF`).
* **Escenario central:** Fondo `#ECEBE4` con dos marcos móviles centrados lado a lado (`max-width: 380px` cada uno, `border-radius: 36px`, marco oscuro discreto `#1C2220` de `8px`).
  * Encima de cada teléfono, una píldora identificadora discreta: **Remitente · Rosa** (con el toggle **Modo Accesible** integrado) y **Destinatario**.
* **Responsive:** En pantallas `< 900px`, los teléfonos se apilan verticalmente manteniendo el toolbar compacto arriba.

### Drawer «Vista Motor APU» y Grafo (`@xyflow/react`)
* Panel lateral deslizante (`480px–560px` en desktop) en superficie `#0E1211` con sombra `--shadow-drawer`.
* **Métricas sintéticas:** Tarjetas bento `#161C1B` en grilla de 3 columnas (`91` sin fricción / `7` verificación ligera / `2` estafas detenidas) acompañadas de un badge visible en `JetBrains Mono`: `DATOS SINTÉTICOS`.
* **Estética de nodos y aristas en React Flow:**
  * **Lienzo del grafo:** Fondo `#0B0E0D` con grilla de puntos `#25302E`.
  * **Nodo Cuenta Sana (`belotag`):** Fondo `#161C1B`, borde `1.5px solid #2DD4BF`, avatar circular pequeño y tag en `JetBrains Mono`.
  * **Nodo Dispositivo (`device_id`):** Forma hexagonal o pill técnico `#1F2927`, borde `#475569`, ícono `Smartphone`.
  * **Nodo Reportado (Estafa confirmada):** Fondo `#2A0D10`, borde `2px solid #EF4444`, glow sutil `0 0 16px rgba(239, 68, 68, 0.35)`, badge `Reportado`.
  * **Nodo Contagiado (Cuenta hermana mismo `device_id`):** Fondo `#291A08`, borde `2px dashed #F59E0B`, badge `Alerta regional` + botón pill sutil `Esto es un error`.
  * **Aristas:** Línea sólida `#334155` para vínculos normales; línea animada punteada `#EF4444` → `#F59E0B` al propagarse el contagio por `device_id`.

---

## 7. Modo Accesible (WCAG 2.2 AAA — Vista de Rosa)

Al activar el toggle **Modo Accesible** en el marco de Rosa, la interfaz aplica el selector `[data-theme="accessible"]` con los siguientes cambios visuales inmediatos:

* **Contraste máximo:** Fondo `#FFFFFF` puro, texto `#000000` (ratio `21:1`), botones primarios `#003B39` (`13:1`) y escape rojo `#8C0000` (`10:1`).
* **Contornos explícitos:** Todas las tarjetas reemplazan sombras suaves por bordes sólidos de `2px` (`#141817` o color de riesgo oscuro) para delimitar claramente cada bloque interactivo.
* **Escala ampliada (+20–25%):** Cuerpo en `19px`, etiquetas en `16px`, botones de altura mínima `56px`.
* **Foco de teclado inequívoco:** Anillo de foco `4px solid #000000` con `outline-offset: 2px`.
* **Cero movimiento decorativo:** Transiciones reducidas al mínimo instantáneo (`0ms` o fade mínimo) sin desplazamientos espaciales.
* **Indicador de audio activo:** Cuando `speechSynthesis` lee una alerta (`AMBAR`, `ROJO` o `CRITICO_ATO`), aparece una píldora visible de alto contraste (`Volume2` + *«Leyendo alerta en voz alta»*). Nunca se muestra ni se activa en operaciones `VERDE`.

---

## 8. Iconografía, Micro-interacciones y Tono de Voz

* **Iconografía:** Exclusivamente **Lucide React** (prohibido usar emojis como íconos de interfaz o botones). Grosor `1.75px` en las vistas móviles y `1.5px` en el drawer técnico.
* **Micro-interacciones:**
  * Tap / presión en botón: `150ms` con `transform: scale(0.98)`.
  * Aparición de tarjeta de resguardo o drawer: `240ms cubic-bezier(0.2, 0.8, 0.2, 1)` animando únicamente `transform` y `opacity`.
  * Respeto estricto a `@media (prefers-reduced-motion: reduce)`.
* **Tono de voz visual (Microcopy):**
  * *En la billetera:* Directo, protector, español rioplatense/latinoamericano cálido (*«plata»*, *«Recuperar mi plata ahora»*, *«Si realmente es tu familiar, ya la sabe»*).
  * *En Vista Motor APU:* Preciso, auditable y neutral (*«Score determinístico»*, *«Propagación por device_id»*, *«Métricas sintéticas»*).

---

## 9. Guardrails Estéticos (Qué evitar)

* **No usar morado eléctrico (`#6B00F9`), azul noche (`#0D1E44`) ni verde neón (`#00FFB2`):** Evita que APU parezca una copia directa o tema reetiquetado de Belo.
* **No usar gradientes «AI purple/pink» ni glassmorphism pesado:** Las interfaces financieras accesibles pierden contraste y credibilidad sobre fondos borrosos.
* **No depender jamás solo del color:** Cada nivel de riesgo exige ícono + texto descriptivo + jerarquía de botón diferenciada.
* **No sobrecargar el flujo `VERDE`:** La confianza del usuario depende de que el 90%+ de las transferencias habituales se sientan instantáneas y libres de ruido visual.
