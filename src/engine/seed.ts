import type {
  Account,
  ApuTag,
  DemoPreset,
  DemoScenarioId,
  DeviceId,
  GraphEdge,
  GraphNode,
  Transfer,
  World,
} from '@/shared/contracts';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

export const DEFAULT_DEMO_NOW = new Date('2026-11-28T12:00:00.000Z');

export const DEMO_KEY_QUESTION = {
  question: '¿Cómo se llamaba nuestro perro?',
  answer: 'Toby',
} as const;

export const DEMO_PRESETS: Record<DemoScenarioId, DemoPreset> = {
  'e1-remesa': {
    id: 'e1-remesa',
    label: 'Escenario 1 · Remesa habitual',
    shortLabel: 'E1 · Verde',
    from: '@rosa.lima',
    to: '@carlos.madrid',
    amount: 120,
    purpose: 'FAMILIA_AMIGO',
    telemetry: {
      pastedRecipient: false,
      returnedFromOtherTabMsBeforeConfirm: null,
      msFormCompleteToConfirm: 6000,
      deviceId: 'dev-rosa-phone',
      source: 'preset',
    },
    defaultPresetTelemetry: false,
  },
  'e2-suplantacion': {
    id: 'e2-suplantacion',
    label: 'Escenario 2 · Suplantación Día Cero',
    shortLabel: 'E2 · Rojo',
    from: '@rosa.lima',
    to: '@carlos.nuevo99',
    amount: 450,
    purpose: 'FAMILIA_AMIGO',
    telemetry: {
      pastedRecipient: true,
      returnedFromOtherTabMsBeforeConfirm: 3000,
      msFormCompleteToConfirm: 1500,
      deviceId: 'dev-rosa-phone',
      source: 'preset',
    },
    defaultPresetTelemetry: true,
  },
  'e3a-familiar': {
    id: 'e3a-familiar',
    label: 'Escenario 3a · Familiar cuenta nueva',
    shortLabel: 'E3a · Llave',
    from: '@rosa.lima',
    to: '@carlos.trabajo',
    amount: 400,
    purpose: 'FAMILIA_AMIGO',
    telemetry: {
      pastedRecipient: true,
      returnedFromOtherTabMsBeforeConfirm: null,
      msFormCompleteToConfirm: 1500,
      deviceId: 'dev-rosa-phone',
      source: 'preset',
    },
    defaultPresetTelemetry: true,
  },
  'e3b-freelancer': {
    id: 'e3b-freelancer',
    label: 'Escenario 3b · Pago a freelancer',
    shortLabel: 'E3b · Ámbar',
    from: '@rosa.lima',
    to: '@diego.freelance',
    amount: 80,
    purpose: 'PAGO_NUEVO_SERVICIO',
    telemetry: {
      pastedRecipient: false,
      returnedFromOtherTabMsBeforeConfirm: null,
      msFormCompleteToConfirm: 8000,
      deviceId: 'dev-rosa-phone',
      source: 'preset',
    },
    defaultPresetTelemetry: false,
  },
  'e4-ato': {
    id: 'e4-ato',
    label: 'Escenario 4 · Robo de cuenta (ATO)',
    shortLabel: 'E4 · Crítico',
    from: '@rosa.lima',
    to: '@retiro.rapido',
    amount: 1380,
    purpose: 'FAMILIA_AMIGO',
    telemetry: {
      pastedRecipient: false,
      returnedFromOtherTabMsBeforeConfirm: null,
      msFormCompleteToConfirm: 4000,
      deviceId: 'dev-unknown-77',
      source: 'preset',
    },
    defaultPresetTelemetry: true,
  },
  'e4b-celular-nuevo': {
    id: 'e4b-celular-nuevo',
    label: 'Escenario 4b · Celular nuevo de Rosa',
    shortLabel: 'E4b · Celular nuevo',
    from: '@rosa.lima',
    to: '@carlos.madrid',
    amount: 120,
    purpose: 'FAMILIA_AMIGO',
    telemetry: {
      pastedRecipient: false,
      returnedFromOtherTabMsBeforeConfirm: null,
      msFormCompleteToConfirm: 6000,
      deviceId: 'dev-rosa-nuevo',
      source: 'preset',
    },
    defaultPresetTelemetry: true,
  },
};

export const DEMO_SCENARIOS: readonly DemoPreset[] = [
  DEMO_PRESETS['e1-remesa'],
  DEMO_PRESETS['e2-suplantacion'],
  DEMO_PRESETS['e3a-familiar'],
  DEMO_PRESETS['e3b-freelancer'],
  DEMO_PRESETS['e4-ato'],
  DEMO_PRESETS['e4b-celular-nuevo'],
];

function isoBefore(now: Date, ms: number): string {
  return new Date(now.getTime() - ms).toISOString();
}

function buildPriorTransfer(
  id: string,
  from: ApuTag,
  to: ApuTag,
  amount: number,
  createdAt: string,
): Transfer {
  return {
    request: {
      id,
      from,
      to,
      amount,
      purpose: 'FAMILIA_AMIGO',
      telemetry: {
        pastedRecipient: false,
        returnedFromOtherTabMsBeforeConfirm: null,
        msFormCompleteToConfirm: 6000,
        deviceId: 'dev-rosa-phone',
        source: 'preset',
      },
      createdAt,
    },
    assessment: {
      requestId: id,
      score: 0,
      factors: [],
      floors: [],
      level: 'VERDE',
      initialState: 'ACREDITADO',
      policyVersion: 'policy@1.0.0',
      explanation: 'Envío habitual verificado sin señales de riesgo.',
      explanationSource: 'template',
      evaluatedAt: createdAt,
    },
    state: 'ACREDITADO',
    history: [
      {
        at: createdAt,
        from: null,
        to: 'ACREDITADO',
        by: 'engine',
        deltas: [
          { aputag: from, delta: -amount },
          { aputag: to, delta: amount },
        ],
      },
    ],
  };
}

/**
 * Construye el mundo inicial sintético de la demo con fechas relativas al `now` inyectado.
 */
export function createSeedWorld(now: Date = DEFAULT_DEMO_NOW): World {
  const accounts: Record<ApuTag, Account> = {
    '@rosa.lima': {
      aputag: '@rosa.lima',
      displayName: 'Rosa Quispe',
      maskedName: 'R*** Q***',
      country: 'Perú',
      createdAt: isoBefore(now, 3 * 365 * DAY_MS),
      kycVerified: true,
      balance: 1500,
      devices: ['dev-rosa-phone'],
      usualDevice: 'dev-rosa-phone',
      trustCircle: ['@carlos.madrid'],
      frequentContacts: ['@carlos.madrid'],
      avgSendAmount: 120,
    },
    '@carlos.madrid': {
      aputag: '@carlos.madrid',
      displayName: 'Carlos Quispe',
      maskedName: 'C*** Q***',
      country: 'España',
      createdAt: isoBefore(now, 2 * 365 * DAY_MS),
      kycVerified: true,
      balance: 300,
      devices: ['dev-carlos-phone'],
      usualDevice: 'dev-carlos-phone',
      trustCircle: [],
      frequentContacts: ['@rosa.lima'],
      avgSendAmount: 100,
    },
    '@carlos.trabajo': {
      aputag: '@carlos.trabajo',
      displayName: 'Carlos Trabajo',
      maskedName: 'C*** T***',
      country: 'España',
      createdAt: isoBefore(now, 2 * DAY_MS),
      kycVerified: true,
      balance: 0,
      devices: ['dev-carlos-phone'],
      usualDevice: 'dev-carlos-phone',
      trustCircle: [],
      frequentContacts: [],
      avgSendAmount: 0,
    },
    '@carlos.nuevo99': {
      aputag: '@carlos.nuevo99',
      displayName: 'Carlos Mendoza',
      maskedName: 'C*** M***',
      country: 'Perú',
      createdAt: isoBefore(now, 3 * HOUR_MS),
      kycVerified: false,
      balance: 0,
      devices: ['dev-scam-01'],
      usualDevice: 'dev-scam-01',
      trustCircle: [],
      frequentContacts: [],
      avgSendAmount: 0,
    },
    '@cambio.rapido24': {
      aputag: '@cambio.rapido24',
      displayName: 'Cambio Rápido 24',
      maskedName: 'C*** R***',
      country: 'Colombia',
      createdAt: isoBefore(now, 5 * DAY_MS),
      kycVerified: false,
      balance: 0,
      devices: ['dev-scam-01'],
      usualDevice: 'dev-scam-01',
      trustCircle: [],
      frequentContacts: [],
      avgSendAmount: 0,
    },
    '@diego.freelance': {
      aputag: '@diego.freelance',
      displayName: 'Diego Morales',
      maskedName: 'D*** M***',
      country: 'Argentina',
      createdAt: isoBefore(now, 200 * DAY_MS),
      kycVerified: true,
      balance: 50,
      devices: ['dev-diego'],
      usualDevice: 'dev-diego',
      trustCircle: [],
      frequentContacts: [],
      avgSendAmount: 0,
    },
    '@retiro.rapido': {
      aputag: '@retiro.rapido',
      displayName: 'Retiro Rápido',
      maskedName: 'R*** R***',
      country: '—',
      createdAt: isoBefore(now, 36 * HOUR_MS),
      kycVerified: false,
      balance: 0,
      devices: ['dev-unknown-77'],
      usualDevice: 'dev-unknown-77',
      trustCircle: [],
      frequentContacts: [],
      avgSendAmount: 0,
    },
  };

  const transfers: Transfer[] = [
    buildPriorTransfer(
      'tx-seed-1',
      '@rosa.lima',
      '@carlos.madrid',
      120,
      isoBefore(now, 60 * DAY_MS),
    ),
    buildPriorTransfer(
      'tx-seed-2',
      '@rosa.lima',
      '@carlos.madrid',
      120,
      isoBefore(now, 30 * DAY_MS),
    ),
  ];

  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const seenDevices = new Set<DeviceId>();

  for (const acc of Object.values(accounts)) {
    nodes.push({
      id: acc.aputag,
      type: 'ACCOUNT',
      country: acc.country,
      flagged: false,
    });
    for (const dev of acc.devices) {
      if (!seenDevices.has(dev)) {
        seenDevices.add(dev);
        nodes.push({ id: dev, type: 'DEVICE', flagged: false });
      }
      edges.push({ from: acc.aputag, to: dev });
    }
  }

  return {
    accounts,
    transfers,
    reports: [],
    alerts: [],
    appeals: [],
    graph: { nodes, edges },
  };
}
