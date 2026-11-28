import { create } from 'zustand';
import {
  assess,
  cancelAndFreeze as engineCancelAndFreeze,
  approveFromUsualDevice as engineApproveFromUsualDevice,
  confirmSemanticMatch as engineConfirmSemanticMatch,
  createTransfer,
  evaluateGraphFlag,
  recoverNow as engineRecoverNow,
  releaseEarly as engineReleaseEarly,
  report as engineReport,
  submitAnswer as engineSubmitAnswer,
  submitAppeal as engineSubmitAppeal,
  tick as engineTick,
  type SemanticChecker,
} from '@/engine';
import { roundMoney } from '@/engine/ledger';
import {
  createSeedWorld,
  DEFAULT_DEMO_NOW,
  DEMO_PRESETS,
} from '@/engine/seed';
import type {
  AiGuardRequest,
  AiGuardResponse,
  AnswerOutcome,
  BalanceDelta,
  ApuTag,
  CommunityReport,
  DemoScenarioId,
  DeviceId,
  HoldHours,
  LedgerResult,
  ReportKind,
  ReportResult,
  RiskAssessment,
  SendRequest,
  Transfer,
  World,
} from '@/shared/contracts';
import { fallbackSemanticMatch } from '@/shared/inputGuard';

const ACCESSIBLE_STORAGE_KEY = 'apu:accessible-mode';

function readAccessiblePreference(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      window.localStorage.getItem(ACCESSIBLE_STORAGE_KEY) === 'true'
    );
  } catch {
    return false;
  }
}

function writeAccessiblePreference(enabled: boolean): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(
        ACCESSIBLE_STORAGE_KEY,
        enabled ? 'true' : 'false',
      );
    }
  } catch {
    // Ignorar errores de almacenamiento en modo privado o entornos sin DOM
  }
}

function applyDeltasToWorld(world: World, deltas: BalanceDelta[]): World {
  if (deltas.length === 0) return world;
  const accounts = { ...world.accounts };
  for (const { aputag, delta } of deltas) {
    const acc = accounts[aputag];
    if (acc) {
      accounts[aputag] = {
        ...acc,
        balance: roundMoney(acc.balance + delta),
      };
    }
  }
  return { ...world, accounts };
}

function applyLedgerResultToWorld(world: World, result: LedgerResult): World {
  let nextWorld = applyDeltasToWorld(world, result.deltas);
  const existingIdx = nextWorld.transfers.findIndex(
    (t) => t.request.id === result.transfer.request.id,
  );
  const transfers =
    existingIdx >= 0
      ? nextWorld.transfers.map((t, i) =>
          i === existingIdx ? result.transfer : t,
        )
      : [...nextWorld.transfers, result.transfer];

  nextWorld = { ...nextWorld, transfers };

  if (result.alert) {
    nextWorld = {
      ...nextWorld,
      alerts: [...nextWorld.alerts, result.alert],
    };
  }
  return nextWorld;
}

function applyGraphContagion(
  world: World,
  contagionReports: CommunityReport[],
  flagged: ApuTag[],
): World {
  if (contagionReports.length === 0 && flagged.length === 0) return world;
  const flaggedSet = new Set<string>(flagged);
  return {
    ...world,
    reports: [...world.reports, ...contagionReports],
    graph: {
      ...world.graph,
      nodes: world.graph.nodes.map((node) =>
        flaggedSet.has(node.id) ? { ...node, flagged: true } : node,
      ),
    },
  };
}

const semanticChecker: SemanticChecker = async (req) => {
  if (typeof fetch === 'undefined') {
    return fallbackSemanticMatch(req.expected, req.candidate);
  }
  try {
    const res = await fetch('/api/ai-guard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req satisfies AiGuardRequest),
    });
    if (!res.ok) {
      return fallbackSemanticMatch(req.expected, req.candidate);
    }
    const data = (await res.json()) as AiGuardResponse;
    if (data.task === 'SEMANTIC_MATCH' && typeof data.similar === 'boolean') {
      return data;
    }
  } catch {
    // Fallback local determinístico cuando /api no está disponible
  }
  return fallbackSemanticMatch(req.expected, req.candidate);
};

async function fetchExplainInBackground(
  requestId: string,
  assessment: RiskAssessment,
  onResult: (requestId: string, text: string) => void,
): Promise<void> {
  if (assessment.level === 'VERDE' || typeof fetch === 'undefined') return;
  try {
    const factorLabels = [
      ...assessment.floors
        .filter(
          (f) => f.level === assessment.level || assessment.level === 'CRITICO_ATO',
        )
        .map((f) => f.reason),
      ...assessment.factors.map((f) => f.label),
    ].slice(0, 3);

    const payload: AiGuardRequest = {
      task: 'EXPLAIN',
      level: assessment.level,
      factors: factorLabels,
      locale: 'es',
    };
    const res = await fetch('/api/ai-guard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return;
    const data = (await res.json()) as AiGuardResponse;
    if (data.task === 'EXPLAIN' && data.source === 'groq' && data.text.trim()) {
      onResult(requestId, data.text.trim());
    }
  } catch {
    // Mantiene la explicación determinística de plantilla
  }
}

export interface DemoStore {
  world: World;
  activeScenario: DemoScenarioId;
  activeTransfer: Transfer | null;
  pendingRequest: SendRequest | null;
  pendingAssessment: RiskAssessment | null;
  usePresetTelemetry: boolean;
  demoNow: Date;
  lastReportResult: ReportResult | null;
  isMonitorOpen: boolean;
  isAccessibleMode: boolean;
  resetVersion: number;
  /** Spec 10: false = billetera tradicional sin protección (solo para el contraste de la demo). */
  apuEnabled: boolean;
  /** Spec 13: Círculo de Confianza opcional de la usuaria de la demo (Rosa). */
  trustCircleEnabled: boolean;

  loadScenario: (id: DemoScenarioId) => void;
  reset: () => void;
  togglePresetTelemetry: () => void;
  toggleMonitor: () => void;
  setMonitorOpen: (open: boolean) => void;
  toggleAccessibleMode: () => void;
  setAccessibleMode: (enabled: boolean) => void;
  startSend: (req: Omit<SendRequest, 'id' | 'createdAt'>) => void;
  confirmKeyQuestion: (opts: {
    question: string;
    answer: string;
    holdHours: HoldHours;
  }) => void;
  submitAnswer: (candidate: string) => Promise<AnswerOutcome>;
  confirmSemanticMatch: (accept: boolean) => void;
  releaseEarly: () => void;
  recoverNow: () => void;
  cancelAndFreeze: (by: ApuTag, deviceId?: DeviceId) => void;
  /** Spec 12: la dueña aprueba desde su celular habitual el envío retenido por celular nuevo. */
  approveFromUsualDevice: () => void;
  reportScam: (target: ApuTag, kind?: ReportKind) => void;
  submitAppeal: (target: ApuTag, reason?: string) => void;
  advanceClock: (ms: number) => void;
  simulateNextExpiry: () => void;
  toggleApuEnabled: () => void;
  setApuEnabled: (enabled: boolean) => void;
  /** Activa APU y reinicia el escenario activo para repetir el mismo envío con protección. */
  retryWithApu: () => void;
  setTrustCircleEnabled: (enabled: boolean) => void;
}

/** Marca de los envíos hechos con APU apagado (spec 10). */
export const APU_DISABLED_POLICY = 'apu-disabled';

/**
 * Evaluación «sin APU»: no pasa por assess() ni por la IA. Imita una billetera
 * tradicional que acredita todo al instante. Vive solo en el store de demo.
 */
function buildBypassAssessment(requestId: string, demoNow: Date): RiskAssessment {
  return {
    requestId,
    score: 0,
    factors: [],
    floors: [],
    level: 'VERDE',
    initialState: 'ACREDITADO',
    policyVersion: APU_DISABLED_POLICY,
    explanation: 'Envío procesado sin protección APU.',
    explanationSource: 'template',
    evaluatedAt: demoNow.toISOString(),
  };
}

/** Usuaria de la demo, dueña del Círculo de Confianza que se activa o desactiva. */
const DEMO_USER: ApuTag = '@rosa.lima';

/**
 * Aplica la preferencia del Círculo de Confianza al mundo: activado = el círculo
 * del seed; desactivado = vacío (nadie más recibe alertas ni puede congelar).
 */
function withTrustCircle(world: World, enabled: boolean): World {
  const user = world.accounts[DEMO_USER];
  if (!user) return world;
  const trustCircle = enabled ? createSeedWorld(DEFAULT_DEMO_NOW).accounts[DEMO_USER].trustCircle : [];
  return {
    ...world,
    accounts: { ...world.accounts, [DEMO_USER]: { ...user, trustCircle: [...trustCircle] } },
  };
}

function buildScenarioState(
  id: DemoScenarioId,
): Pick<
  DemoStore,
  | 'world'
  | 'activeScenario'
  | 'activeTransfer'
  | 'pendingRequest'
  | 'pendingAssessment'
  | 'usePresetTelemetry'
  | 'demoNow'
  | 'lastReportResult'
> {
  const demoNow = new Date(DEFAULT_DEMO_NOW.getTime());
  const preset = DEMO_PRESETS[id];

  return {
    world: createSeedWorld(demoNow),
    activeScenario: id,
    activeTransfer: null,
    pendingRequest: null,
    pendingAssessment: null,
    usePresetTelemetry: preset.defaultPresetTelemetry,
    demoNow,
    lastReportResult: null,
  };
}

export const useDemoStore = create<DemoStore>((set, get) => ({
  ...buildScenarioState('e1-remesa'),
  isAccessibleMode: readAccessiblePreference(),
  isMonitorOpen: false,
  resetVersion: 0,
  apuEnabled: true,
  trustCircleEnabled: true,

  loadScenario: (id) => {
    const next = buildScenarioState(id);
    set({
      ...next,
      world: withTrustCircle(next.world, get().trustCircleEnabled),
      resetVersion: get().resetVersion + 1,
    });
  },

  reset: () => {
    const {
      activeScenario,
      resetVersion,
      trustCircleEnabled,
      usePresetTelemetry,
    } = get();
    const next = buildScenarioState(activeScenario);
    set({
      ...next,
      usePresetTelemetry,
      world: withTrustCircle(next.world, trustCircleEnabled),
      resetVersion: resetVersion + 1,
    });
  },

  togglePresetTelemetry: () =>
    set((state) => ({ usePresetTelemetry: !state.usePresetTelemetry })),

  toggleMonitor: () =>
    set((state) => ({ isMonitorOpen: !state.isMonitorOpen })),

  setMonitorOpen: (isMonitorOpen) => set({ isMonitorOpen }),

  toggleAccessibleMode: () =>
    set((state) => {
      const next = !state.isAccessibleMode;
      writeAccessiblePreference(next);
      return { isAccessibleMode: next };
    }),

  setAccessibleMode: (isAccessibleMode) => {
    writeAccessiblePreference(isAccessibleMode);
    set({ isAccessibleMode });
  },

  startSend: (req) => {
    const { world, demoNow } = get();
    const requestId = `tx-${demoNow.getTime()}-${world.transfers.length}`;
    const fullRequest: SendRequest = {
      ...req,
      id: requestId,
      createdAt: demoNow.toISOString(),
    };

    if (!get().apuEnabled) {
      // Sin APU: acredita al instante, sin motor ni /api/ai-guard.
      const bypass = buildBypassAssessment(requestId, demoNow);
      const ledgerResult = createTransfer(fullRequest, bypass, {}, demoNow);
      set({
        world: applyLedgerResultToWorld(world, ledgerResult),
        activeTransfer: ledgerResult.transfer,
        pendingRequest: null,
        pendingAssessment: null,
      });
      return;
    }

    const assessment = assess(fullRequest, world, demoNow);

    if (assessment.initialState === 'EN_RESGUARDO_LLAVE') {
      set({
        pendingRequest: fullRequest,
        pendingAssessment: assessment,
        activeTransfer: null,
      });
    } else {
      const ledgerResult = createTransfer(fullRequest, assessment, {}, demoNow);
      set({
        world: applyLedgerResultToWorld(world, ledgerResult),
        activeTransfer: ledgerResult.transfer,
        pendingRequest: null,
        pendingAssessment: null,
      });
    }

    void fetchExplainInBackground(requestId, assessment, (id, text) => {
      set((state) => {
        if (state.pendingAssessment?.requestId === id) {
          return {
            pendingAssessment: {
              ...state.pendingAssessment,
              explanation: text,
              explanationSource: 'groq',
            },
          };
        }
        if (state.activeTransfer?.request.id === id) {
          const updatedTransfer: Transfer = {
            ...state.activeTransfer,
            assessment: {
              ...state.activeTransfer.assessment,
              explanation: text,
              explanationSource: 'groq',
            },
          };
          return {
            activeTransfer: updatedTransfer,
            world: {
              ...state.world,
              transfers: state.world.transfers.map((t) =>
                t.request.id === id ? updatedTransfer : t,
              ),
            },
          };
        }
        return state;
      });
    });
  },

  confirmKeyQuestion: (opts) => {
    const { pendingRequest, pendingAssessment, world, demoNow } = get();
    if (!pendingRequest || !pendingAssessment) {
      throw new Error('No hay una solicitud pendiente para Pregunta Llave');
    }
    const result = createTransfer(pendingRequest, pendingAssessment, opts, demoNow);
    set({
      world: applyLedgerResultToWorld(world, result),
      activeTransfer: result.transfer,
      pendingRequest: null,
      pendingAssessment: null,
    });
  },

  submitAnswer: async (candidate) => {
    const { activeTransfer, demoNow } = get();
    if (!activeTransfer) {
      throw new Error('No hay un envío activo');
    }
    const result = await engineSubmitAnswer(
      activeTransfer,
      candidate,
      semanticChecker,
      demoNow,
    );

    const stateAfterAnswer = get();
    if (stateAfterAnswer.activeTransfer?.request.id !== activeTransfer.request.id) {
      return result.outcome;
    }

    let nextWorld = applyLedgerResultToWorld(stateAfterAnswer.world, result);

    if (result.outcome === 'WRONG' || result.outcome === 'REJECTED_INPUT') {
      const flagCheck = evaluateGraphFlag(
        result.transfer.request.to,
        nextWorld,
        stateAfterAnswer.demoNow,
      );
      nextWorld = applyGraphContagion(
        nextWorld,
        flagCheck.contagionReports,
        flagCheck.flagged,
      );
    }

    set({
      world: nextWorld,
      activeTransfer: result.transfer,
    });
    return result.outcome;
  },

  confirmSemanticMatch: (accept) => {
    const { activeTransfer, world, demoNow } = get();
    if (!activeTransfer) return;
    const result = engineConfirmSemanticMatch(activeTransfer, accept, demoNow);
    set({
      world: applyLedgerResultToWorld(world, result),
      activeTransfer: result.transfer,
    });
  },

  releaseEarly: () => {
    const { activeTransfer, world, demoNow } = get();
    if (!activeTransfer) return;
    const result = engineReleaseEarly(activeTransfer, demoNow);
    set({
      world: applyLedgerResultToWorld(world, result),
      activeTransfer: result.transfer,
    });
  },

  recoverNow: () => {
    const { activeTransfer, world, demoNow } = get();
    if (!activeTransfer) return;
    const result = engineRecoverNow(activeTransfer, demoNow);
    set({
      world: applyLedgerResultToWorld(world, result),
      activeTransfer: result.transfer,
    });
  },

  cancelAndFreeze: (by, deviceId) => {
    const { activeTransfer, world, demoNow } = get();
    if (!activeTransfer) return;
    const senderAccount = world.accounts[activeTransfer.request.from];
    if (!senderAccount) return;
    const result = engineCancelAndFreeze(
      activeTransfer,
      by,
      senderAccount,
      demoNow,
      deviceId,
    );
    set({
      world: applyLedgerResultToWorld(world, result),
      activeTransfer: result.transfer,
    });
  },

  approveFromUsualDevice: () => {
    const { activeTransfer, world, demoNow } = get();
    if (!activeTransfer) return;
    const senderAccount = world.accounts[activeTransfer.request.from];
    if (!senderAccount) return;
    const result = engineApproveFromUsualDevice(
      activeTransfer,
      senderAccount,
      senderAccount.usualDevice,
      demoNow,
    );
    let nextWorld = applyLedgerResultToWorld(world, result);
    const newDevice = result.registerDevice;
    if (newDevice) {
      // El celular nuevo queda vinculado: su próximo envío ya no se retiene.
      const owner = nextWorld.accounts[senderAccount.aputag];
      nextWorld = {
        ...nextWorld,
        accounts: {
          ...nextWorld.accounts,
          [owner.aputag]: { ...owner, devices: [...owner.devices, newDevice] },
        },
        graph: {
          nodes: nextWorld.graph.nodes.some((n) => n.id === newDevice)
            ? nextWorld.graph.nodes
            : [...nextWorld.graph.nodes, { id: newDevice, type: 'DEVICE', flagged: false }],
          edges: [...nextWorld.graph.edges, { from: owner.aputag, to: newDevice }],
        },
      };
    }
    set({ world: nextWorld, activeTransfer: result.transfer });
  },

  reportScam: (target, kind = 'REPORTE_ESTAFA') => {
    const { activeTransfer, world, demoNow } = get();
    const reporter: ApuTag = activeTransfer?.request.from ?? '@rosa.lima';
    const result = engineReport({ reporter, target, kind }, world, demoNow);
    let nextWorld: World = {
      ...world,
      reports: [...world.reports, result.report],
      alerts: [...world.alerts, result.alert],
    };
    nextWorld = applyGraphContagion(
      nextWorld,
      result.contagionReports,
      result.flagged,
    );
    set({
      world: nextWorld,
      lastReportResult: result,
    });
  },

  submitAppeal: (target, reason) => {
    const { world, demoNow } = get();
    const appeal = engineSubmitAppeal(
      target,
      demoNow,
      reason,
      world.appeals.length,
    );
    set({
      world: {
        ...world,
        appeals: [...world.appeals, appeal],
      },
    });
  },

  advanceClock: (ms) => {
    const { demoNow, activeTransfer, world } = get();
    const nextNow = new Date(demoNow.getTime() + Math.max(0, ms));
    if (!activeTransfer) {
      set({ demoNow: nextNow });
      return;
    }
    const result = engineTick(activeTransfer, nextNow);
    set({
      demoNow: nextNow,
      world:
        result.deltas.length > 0 || result.alert || result.transfer !== activeTransfer
          ? applyLedgerResultToWorld(world, result)
          : world,
      activeTransfer: result.transfer,
    });
  },

  simulateNextExpiry: () => {
    const { activeTransfer, demoNow, advanceClock } = get();
    if (!activeTransfer) return;
    const expiryIso =
      activeTransfer.windowEndsAt ??
      activeTransfer.keyQuestion?.expiresAt ??
      activeTransfer.cooldownEndsAt;
    if (!expiryIso) return;
    const deltaMs = Math.max(0, Date.parse(expiryIso) - demoNow.getTime());
    advanceClock(deltaMs);
  },

  toggleApuEnabled: () => set((state) => ({ apuEnabled: !state.apuEnabled })),

  setApuEnabled: (apuEnabled) => set({ apuEnabled }),

  retryWithApu: () => {
    set({ apuEnabled: true });
    get().reset();
  },

  setTrustCircleEnabled: (enabled) =>
    set((state) => ({
      trustCircleEnabled: enabled,
      world: withTrustCircle(state.world, enabled),
    })),
}));
