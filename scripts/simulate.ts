/**
 * Métricas sintéticas (spec 07).
 *
 * Pasa 100 envíos sintéticos por el motor real (`assess`) y escribe
 * src/engine/metrics.json. Usa una semilla fija y un `now` fijo, así
 * dos corridas dan exactamente el mismo resultado.
 *
 *   npm run simulate
 *
 * Definiciones (sobre los datos sintéticos, cada envío con su etiqueta `isScam`):
 * - legitWithoutFriction: legítimos que pasaron en VERDE ÷ total de legítimos.
 * - scamsIntercepted:    estafas que NO pasaron en VERDE ÷ total de estafas.
 * - falsePositives:      legítimos que cayeron en ROJO o CRÍTICO (fricción fuerte).
 *   El ÁMBAR de un pago a alguien nuevo es fricción ligera y esperada, no cuenta aquí.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { assess, POLICY_VERSION } from '@/engine';
import { createSeedWorld, DEFAULT_DEMO_NOW } from '@/engine/seed';
import type {
  Account,
  Belotag,
  MetricsSummary,
  RiskLevel,
  SendPurpose,
  SendRequest,
  TelemetrySnapshot,
  Transfer,
  World,
} from '@/shared/contracts';

const SEED = 42;
const TOTAL = 100;
const NOW = DEFAULT_DEMO_NOW;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const OUT = fileURLToPath(new URL('../src/engine/metrics.json', import.meta.url));

// ---------- Generador pseudoaleatorio con semilla (mulberry32) ----------

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(SEED);
const between = (min: number, max: number) => min + rand() * (max - min);
const chance = (p: number) => rand() < p;
const round2 = (n: number) => Math.round(n * 100) / 100;

// ---------- Perfiles de envío ----------

type Profile = 'remesa' | 'servicio' | 'familiar_nuevo' | 'suplantacion' | 'mula' | 'ato';

/** Mezcla aproximada de lo que pasa en una billetera: la gran mayoría son remesas habituales. */
const PROFILE_WEIGHTS: [Profile, number][] = [
  ['remesa', 0.74],
  ['servicio', 0.06],
  ['familiar_nuevo', 0.06],
  ['suplantacion', 0.07],
  ['mula', 0.04],
  ['ato', 0.03],
];

const IS_SCAM: Record<Profile, boolean> = {
  remesa: false,
  servicio: false,
  familiar_nuevo: false,
  suplantacion: true,
  mula: true,
  ato: true,
};

function pickProfile(): Profile {
  let r = rand();
  for (const [profile, weight] of PROFILE_WEIGHTS) {
    if (r < weight) return profile;
    r -= weight;
  }
  return 'remesa';
}

// ---------- Constructores ----------

function account(belotag: Belotag, ageMs: number, extra: Partial<Account> = {}): Account {
  const device = `dev-${belotag.slice(1)}`;
  return {
    belotag,
    displayName: belotag.slice(1),
    maskedName: '••••',
    country: '—',
    createdAt: new Date(NOW.getTime() - ageMs).toISOString(),
    kycVerified: true,
    balance: 0,
    devices: [device],
    usualDevice: device,
    trustCircle: [],
    frequentContacts: [],
    avgSendAmount: 0,
    ...extra,
  };
}

function telemetry(t: Partial<TelemetrySnapshot> & { deviceId: string }): TelemetrySnapshot {
  return {
    pastedRecipient: false,
    returnedFromOtherTabMsBeforeConfirm: null,
    msFormCompleteToConfirm: Math.round(between(3000, 15000)),
    source: 'preset',
    ...t,
  };
}

/** Envío previo ya acreditado (solo para armar el historial de una cuenta mula). */
function priorTransfer(id: string, from: Belotag, to: Belotag, amount: number, agoMs: number): Transfer {
  const createdAt = new Date(NOW.getTime() - agoMs).toISOString();
  return {
    request: {
      id,
      from,
      to,
      amount,
      purpose: 'FAMILIA_AMIGO',
      telemetry: telemetry({ deviceId: `dev-${from.slice(1)}` }),
      createdAt,
    },
    assessment: {
      requestId: id,
      score: 0,
      factors: [],
      floors: [],
      level: 'VERDE',
      initialState: 'ACREDITADO',
      policyVersion: POLICY_VERSION,
      explanation: '',
      explanationSource: 'template',
      evaluatedAt: createdAt,
    },
    state: 'ACREDITADO',
    history: [],
  };
}

interface Case {
  profile: Profile;
  req: SendRequest;
  world: World;
}

function buildCase(i: number): Case {
  const profile = pickProfile();
  const world = createSeedWorld(NOW);
  const from = `@sim.remitente${i}` as Belotag;
  const to = `@sim.destino${i}` as Belotag;
  const avg = Math.round(between(50, 300));
  const sender = account(from, between(200, 2000) * DAY, {
    balance: Math.round(between(avg * 4, avg * 15)),
    avgSendAmount: avg,
  });
  let recipient: Account;
  let amount: number;
  let purpose: SendPurpose = 'FAMILIA_AMIGO';
  let tel: TelemetrySnapshot;

  switch (profile) {
    case 'remesa':
      // Contacto frecuente, tecleado y sin prisa; a veces pega o se apura.
      recipient = account(to, between(60, 2000) * DAY);
      sender.frequentContacts = [to];
      amount = Math.round(avg * between(0.5, chance(0.06) ? 3.5 : 2.5));
      tel = telemetry({
        deviceId: sender.usualDevice,
        pastedRecipient: chance(0.15),
        msFormCompleteToConfirm: chance(0.1) ? Math.round(between(800, 1900)) : Math.round(between(2500, 15000)),
      });
      break;

    case 'servicio':
      // Pago a alguien nuevo por un servicio: cuenta establecida, sin prisa.
      recipient = account(to, between(30, 1000) * DAY);
      purpose = 'PAGO_NUEVO_SERVICIO';
      amount = Math.round(avg * between(0.3, 1.5));
      tel = telemetry({ deviceId: sender.usualDevice, pastedRecipient: chance(0.3) });
      break;

    case 'familiar_nuevo':
      // Familiar real que estrenó cuenta: parecido a una suplantación, pero sin presión.
      recipient = account(to, between(0.5, 6.5) * DAY);
      amount = Math.round(avg * between(1, 4));
      tel = telemetry({
        deviceId: sender.usualDevice,
        pastedRecipient: chance(0.6),
        msFormCompleteToConfirm: chance(0.4) ? Math.round(between(900, 1900)) : Math.round(between(2500, 9000)),
      });
      break;

    case 'suplantacion':
      // «Mamá, cambié de número»: cuenta de horas, pegado, vuelve del chat y confirma con prisa.
      recipient = account(to, between(1, 20) * HOUR, { kycVerified: false });
      amount = Math.round(avg * between(2, 6));
      tel = telemetry({
        deviceId: sender.usualDevice,
        pastedRecipient: chance(0.9),
        returnedFromOtherTabMsBeforeConfirm: chance(0.8) ? Math.round(between(1000, 8000)) : null,
        msFormCompleteToConfirm: chance(0.85) ? Math.round(between(700, 1900)) : Math.round(between(2500, 6000)),
      });
      break;

    case 'mula': {
      // Cuenta que recibió de muchas personas en las últimas 24 h; el remitente no nota nada raro.
      recipient = account(to, between(8, 40) * DAY, { kycVerified: chance(0.5) });
      const senders = 5 + Math.floor(rand() * 5);
      for (let k = 0; k < senders; k++) {
        const other = `@sim.victima${i}x${k}` as Belotag;
        world.accounts[other] = account(other, between(100, 1500) * DAY);
        world.transfers.push(priorTransfer(`sim-${i}-${k}`, other, to, Math.round(between(40, 400)), between(1, 23) * HOUR));
      }
      amount = Math.round(avg * between(0.8, 3));
      tel = telemetry({ deviceId: sender.usualDevice, pastedRecipient: chance(0.5) });
      break;
    }

    case 'ato':
      // Robo de cuenta: dispositivo desconocido y buena parte del saldo.
      recipient = account(to, between(0.5, 3) * DAY, { kycVerified: false });
      amount = Math.round(sender.balance * between(0.4, 0.95));
      tel = telemetry({
        deviceId: `dev-desconocido-${i}`,
        msFormCompleteToConfirm: Math.round(between(1500, 6000)),
      });
      break;
  }

  world.accounts[from] = sender;
  world.accounts[to] = recipient;

  return {
    profile,
    world,
    req: {
      id: `sim-${i}`,
      from,
      to,
      amount,
      purpose,
      telemetry: tel,
      createdAt: NOW.toISOString(),
    },
  };
}

// ---------- Corrida ----------

const byLevel: Record<RiskLevel, number> = { VERDE: 0, AMBAR: 0, ROJO: 0, CRITICO_ATO: 0 };
const byProfile = new Map<Profile, Record<RiskLevel, number>>();
let legit = 0;
let legitVerde = 0;
let scams = 0;
let scamsCaught = 0;
let falsePositives = 0;

for (let i = 0; i < TOTAL; i++) {
  const { profile, req, world } = buildCase(i);
  const { level } = assess(req, world, NOW);

  byLevel[level] += 1;
  const row = byProfile.get(profile) ?? { VERDE: 0, AMBAR: 0, ROJO: 0, CRITICO_ATO: 0 };
  row[level] += 1;
  byProfile.set(profile, row);

  if (IS_SCAM[profile]) {
    scams += 1;
    if (level !== 'VERDE') scamsCaught += 1;
  } else {
    legit += 1;
    if (level === 'VERDE') legitVerde += 1;
    if (level === 'ROJO' || level === 'CRITICO_ATO') falsePositives += 1;
  }
}

const metrics: MetricsSummary = {
  seed: SEED,
  total: TOTAL,
  policyVersion: POLICY_VERSION,
  byLevel,
  legitWithoutFriction: legit ? round2(legitVerde / legit) : 0,
  scamsIntercepted: scams ? round2(scamsCaught / scams) : 0,
  falsePositives,
};

writeFileSync(OUT, `${JSON.stringify(metrics, null, 2)}\n`);

console.log(`\nAPU · simulación sintética (semilla ${SEED}, ${TOTAL} envíos, ${POLICY_VERSION})\n`);
console.table(
  Object.fromEntries(
    PROFILE_WEIGHTS.map(([p]) => [p, { estafa: IS_SCAM[p] ? 'sí' : 'no', ...(byProfile.get(p) ?? {}) }]),
  ),
);
console.table({ total: byLevel });
console.log(`Legítimos sin fricción: ${Math.round(metrics.legitWithoutFriction * 100)}% (${legitVerde}/${legit})`);
console.log(`Estafas interceptadas:  ${Math.round(metrics.scamsIntercepted * 100)}% (${scamsCaught}/${scams})`);
console.log(`Falsos positivos (ROJO/CRÍTICO en legítimos): ${falsePositives}`);
console.log(`\nEscrito en ${OUT}\n`);
