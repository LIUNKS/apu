import type {
  Belotag,
  CommunityReport,
  CommunityReputation,
  InternalAlert,
  ReportActor,
  ReportKind,
  World,
} from '@/shared/contracts';

const DAY_MS = 86_400_000;
const HALF_LIFE_DAYS = 30;

export function hasRealRelation(
  a: Belotag,
  b: Belotag,
  world: World,
): boolean {
  return world.transfers.some(
    (t) =>
      (t.request.from === a && t.request.to === b) ||
      (t.request.from === b && t.request.to === a),
  );
}

/**
 * Calcula el peso base de un reporte según el perfil y relación del reportero.
 */
export function computeReportWeight(
  reporter: ReportActor,
  target: Belotag,
  world: World,
  now: Date,
): number {
  if (reporter === 'apu-graph') return 1.0;

  const account = world.accounts[reporter];
  if (!account) return 0.1;

  const relation = hasRealRelation(reporter, target, world);
  const ageDays = Math.max(0, now.getTime() - Date.parse(account.createdAt)) / DAY_MS;

  if (ageDays >= 90 && account.kycVerified && relation) return 1.5;
  if (relation) return 1.0;
  if (account.kycVerified) return 0.3;
  return 0.1;
}

/**
 * Aplica la mitad de peso en BLOQUEO y decaimiento exponencial (vida media 30 días).
 */
export function computeDecayedContribution(
  report: CommunityReport,
  now: Date,
): number {
  const kindFactor = report.kind === 'BLOQUEO' ? 0.5 : 1.0;
  const elapsedDays = Math.max(
    0,
    (now.getTime() - Date.parse(report.createdAt)) / DAY_MS,
  );
  const decay = Math.pow(0.5, elapsedDays / HALF_LIFE_DAYS);
  return report.weight * kindFactor * decay;
}

function formatCountriesList(countries: string[]): string {
  if (countries.length === 1) return countries[0];
  if (countries.length === 2) return `${countries[0]} y ${countries[1]}`;
  return `${countries.slice(0, -1).join(', ')} y ${countries[countries.length - 1]}`;
}

/**
 * Construye una pista pública sin exponer conteos numéricos ni consultar 'apu-graph' como cuenta.
 */
export function buildPublicHint(
  target: Belotag,
  targetReports: CommunityReport[],
  world: World,
  now: Date,
): string | null {
  if (targetReports.length === 0) return null;

  const targetAccount = world.accounts[target];
  const ageDays = targetAccount
    ? Math.max(0, now.getTime() - Date.parse(targetAccount.createdAt)) / DAY_MS
    : 0;
  const prefix = ageDays < 7 ? 'Cuenta reciente' : 'Actividad bajo revisión';

  const countries = new Set<string>();
  if (targetAccount?.country && targetAccount.country !== '—') {
    countries.add(targetAccount.country);
  }
  for (const r of targetReports) {
    if (r.reporter === 'apu-graph') continue;
    const reporterCountry = world.accounts[r.reporter]?.country;
    if (reporterCountry && reporterCountry !== '—') {
      countries.add(reporterCountry);
    }
  }

  if (countries.size === 0) {
    return `${prefix} · alertas comunitarias`;
  }
  return `${prefix} · alertas en ${formatCountriesList(Array.from(countries))}`;
}

export function getCommunityReputation(
  target: Belotag,
  world: World,
  now: Date,
): CommunityReputation {
  const targetReports = world.reports.filter((r) => r.target === target);

  let effectiveWeight = 0;
  const strongReporterSet = new Set<ReportActor>();

  for (const r of targetReports) {
    effectiveWeight += computeDecayedContribution(r, now);
    if (r.kind === 'REPORTE_ESTAFA' && r.weight >= 1.0) {
      strongReporterSet.add(r.reporter);
    }
  }

  return {
    target,
    effectiveWeight: Number(effectiveWeight.toFixed(4)),
    strongReporters: strongReporterSet.size,
    publicHint: buildPublicHint(target, targetReports, world, now),
  };
}

export function isBlockedBy(
  sender: Belotag,
  target: Belotag,
  world: World,
): boolean {
  return world.reports.some(
    (r) =>
      r.reporter === sender && r.target === target && r.kind === 'BLOQUEO',
  );
}

export function buildInternalAlert(
  target: Belotag,
  weight: number,
  kind: ReportKind,
  hasMuleFanIn: boolean,
  now: Date,
  index: number,
): InternalAlert {
  const priority: InternalAlert['priority'] =
    weight >= 1.0 || hasMuleFanIn
      ? 'ALTA'
      : weight >= 0.3
        ? 'NORMAL'
        : 'BAJA';

  const reason =
    kind === 'REPORTE_ESTAFA'
      ? `Reporte de estafa (peso ${weight.toFixed(1)})`
      : `Bloqueo de usuario (peso base ${weight.toFixed(1)})`;

  return {
    id: `alt-${now.getTime()}-${index}`,
    target,
    priority,
    reason,
    createdAt: now.toISOString(),
  };
}
