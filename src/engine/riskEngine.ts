import type { RiskAssessment, SendRequest, World } from '@/shared/contracts';
import { buildExplanationTemplate } from '@/shared/explain';
import { evaluatePolicy, POLICY_VERSION } from './policy';
import { getCommunityReputation } from './reputation';
import { computeScore } from './score';

/**
 * Fachada síncrona de evaluación de riesgo pre-confirmación.
 */
export function assess(
  req: SendRequest,
  world: World,
  now: Date,
): RiskAssessment {
  const sender = world.accounts[req.from];
  if (!sender) {
    throw new Error(`Cuenta remitente no encontrada: ${req.from}`);
  }

  const { score, factors, isRecipientNew } = computeScore(req, world, now);
  const reputation = getCommunityReputation(req.to, world, now);
  const { level, floors, initialState } = evaluatePolicy(
    req,
    sender,
    score,
    isRecipientNew,
    reputation,
  );

  const floorReasons = floors
    .filter((f) => f.level === level || level === 'CRITICO_ATO')
    .map((f) => f.reason);
  const factorLabels = [
    ...floorReasons,
    ...factors.map((f) => f.label),
  ].slice(0, 3);

  return {
    requestId: req.id,
    score,
    factors,
    floors,
    level,
    initialState,
    policyVersion: POLICY_VERSION,
    explanation: buildExplanationTemplate(level, factorLabels),
    explanationSource: 'template',
    evaluatedAt: now.toISOString(),
  };
}
