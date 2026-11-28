import type {
  Belotag,
  CommunityReport,
  DeviceId,
  ReportKind,
  ReportResult,
  World,
} from '@/shared/contracts';
import {
  buildInternalAlert,
  computeReportWeight,
  hasRealRelation,
} from './reputation';

const DAY_MS = 86_400_000;

function hasMuleFanIn(target: Belotag, world: World, now: Date): boolean {
  const nowMs = now.getTime();
  const senders = new Set(
    world.transfers
      .filter(
        (t) =>
          t.request.to === target &&
          t.state !== 'NO_COMPLETADO' &&
          t.state !== 'CANCELADO_CONGELADO' &&
          nowMs - Date.parse(t.request.createdAt) >= 0 &&
          nowMs - Date.parse(t.request.createdAt) <= DAY_MS,
      )
      .map((t) => t.request.from),
  );
  return senders.size >= 5;
}

function propagateContagion(
  target: Belotag,
  world: World,
  now: Date,
  reportIndexStart: number,
): { contagionReports: CommunityReport[]; flagged: Belotag[] } {
  const targetDevices = new Set<DeviceId>(
    world.graph.edges.filter((e) => e.from === target).map((e) => e.to),
  );

  const alreadyFlagged = new Set(
    world.graph.nodes
      .filter((n) => n.type === 'ACCOUNT' && n.flagged)
      .map((n) => n.id as Belotag),
  );

  const siblings = new Set<Belotag>();
  for (const edge of world.graph.edges) {
    if (edge.from !== target && targetDevices.has(edge.to)) {
      siblings.add(edge.from);
    }
  }

  const flagged: Belotag[] = [];
  if (!alreadyFlagged.has(target)) {
    flagged.push(target);
  }

  const contagionReports: CommunityReport[] = [];
  let idx = reportIndexStart;

  for (const sibling of siblings) {
    if (alreadyFlagged.has(sibling)) continue;
    flagged.push(sibling);
    contagionReports.push({
      id: `rep-${now.getTime()}-${idx++}`,
      reporter: 'apu-graph',
      target: sibling,
      kind: 'REPORTE_ESTAFA',
      weight: 1.0,
      createdAt: now.toISOString(),
    });
  }

  return { contagionReports, flagged };
}

/**
 * Registra un reporte comunitario, emite alerta interna y propaga contagio por
 * device_id compartido cuando es REPORTE_ESTAFA de peso >= 1.0 tras intento real.
 */
export function report(
  input: { reporter: Belotag; target: Belotag; kind: ReportKind },
  world: World,
  now: Date,
): ReportResult {
  const { reporter, target, kind } = input;
  const weight = computeReportWeight(reporter, target, world, now);

  const communityReport: CommunityReport = {
    id: `rep-${now.getTime()}-${world.reports.length}`,
    reporter,
    target,
    kind,
    weight,
    createdAt: now.toISOString(),
  };

  const alert = buildInternalAlert(
    target,
    weight,
    kind,
    hasMuleFanIn(target, world, now),
    now,
    world.alerts.length,
  );

  const shouldFlag =
    kind === 'REPORTE_ESTAFA' &&
    weight >= 1.0 &&
    hasRealRelation(reporter, target, world);

  if (!shouldFlag) {
    return {
      report: communityReport,
      alert,
      contagionReports: [],
      flagged: [],
    };
  }

  const { contagionReports, flagged } = propagateContagion(
    target,
    world,
    now,
    world.reports.length + 1,
  );

  return {
    report: communityReport,
    alert,
    contagionReports,
    flagged,
  };
}

/**
 * Segunda condición de marcado: acumular intentos fallidos de Pregunta Llave
 * frente a >= 2 remitentes distintos. Fallar 2 intentos con 1 solo remitente no marca.
 */
export function evaluateGraphFlag(
  target: Belotag,
  world: World,
  now: Date,
): { contagionReports: CommunityReport[]; flagged: Belotag[] } {
  const failedSenders = new Set<Belotag>();

  for (const t of world.transfers) {
    if (
      t.request.to === target &&
      t.keyQuestion &&
      t.keyQuestion.attemptsLeft < 2
    ) {
      failedSenders.add(t.request.from);
    }
  }

  if (failedSenders.size < 2) {
    return { contagionReports: [], flagged: [] };
  }

  return propagateContagion(target, world, now, world.reports.length);
}
