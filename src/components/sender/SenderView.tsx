import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  Fingerprint,
  Flag,
  KeyRound,
  LockKeyhole,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Undo2,
  User,
} from 'lucide-react';
import { getCommunityReputation, isBlockedBy } from '@/engine';
import { DEMO_KEY_QUESTION, DEMO_PRESETS } from '@/engine/seed';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import type {
  ApuTag,
  HoldHours,
  SendPurpose,
  Transfer,
} from '@/shared/contracts';
import { cn } from '@/lib/utils';
import { APU_DISABLED_POLICY, useDemoStore } from '@/store/useDemoStore';
import { useTelemetry } from '@/hooks/useTelemetry';
import { RiskBanner } from './RiskBanner';

const HOLD_OPTIONS: readonly HoldHours[] = [1, 6, 12, 24];

function formatUsd(amount: number): string {
  return amount.toLocaleString('es-PE', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

function formatAccountAge(createdAtIso: string, now: Date): string {
  const diffMs = Math.max(0, now.getTime() - Date.parse(createdAtIso));
  const hours = Math.floor(diffMs / 3_600_000);
  if (hours < 24) {
    return hours <= 1 ? 'Creada hace 1 hora' : `Creada hace ${hours} horas`;
  }
  const days = Math.floor(hours / 24);
  if (days < 365) {
    return days === 1 ? 'Creada hace 1 día' : `Creada hace ${days} días`;
  }
  const years = Math.floor(days / 365);
  return years === 1 ? 'Cuenta de hace 1 año' : `Cuenta de hace ${years} años`;
}

function formatRemaining(targetIso: string | undefined, now: Date): string {
  if (!targetIso) return '—';
  const diffMs = Math.max(0, Date.parse(targetIso) - now.getTime());
  const totalMinutes = Math.ceil(diffMs / 60_000);
  if (totalMinutes <= 0) return 'Plazo vencido';
  if (totalMinutes < 60) return `${totalMinutes} min restantes`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins === 0 ? `${hours} h restantes` : `${hours} h ${mins} min restantes`;
}

function normalizeApuTagInput(raw: string): ApuTag | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  return (trimmed.startsWith('@') ? trimmed : `@${trimmed}`) as ApuTag;
}

function hadHoldInHistory(transfer: Transfer): boolean {
  return transfer.history.some(
    (h) =>
      h.to === 'EN_RESGUARDO_VENTANA' ||
      h.to === 'EN_RESGUARDO_LLAVE' ||
      h.to === 'PENDIENTE_CONFIRMACION_REMITENTE',
  );
}

/**
 * Vista Remitente (Rosa) — pantalla izquierda de la demo.
 * Estiliza por `assessment.level` y decide acciones estrictamente por `transfer.state`.
 */
export function SenderView() {
  const world = useDemoStore((s) => s.world);
  const activeScenario = useDemoStore((s) => s.activeScenario);
  const resetVersion = useDemoStore((s) => s.resetVersion);
  const activeTransfer = useDemoStore((s) => s.activeTransfer);
  const pendingAssessment = useDemoStore((s) => s.pendingAssessment);
  const demoNow = useDemoStore((s) => s.demoNow);
  const lastReportResult = useDemoStore((s) => s.lastReportResult);
  const isAccessibleMode = useDemoStore((s) => s.isAccessibleMode);
  const setAccessibleMode = useDemoStore((s) => s.setAccessibleMode);

  const startSend = useDemoStore((s) => s.startSend);
  const confirmKeyQuestion = useDemoStore((s) => s.confirmKeyQuestion);
  const confirmSemanticMatch = useDemoStore((s) => s.confirmSemanticMatch);
  const releaseEarly = useDemoStore((s) => s.releaseEarly);
  const recoverNow = useDemoStore((s) => s.recoverNow);
  const cancelAndFreeze = useDemoStore((s) => s.cancelAndFreeze);
  const reportScam = useDemoStore((s) => s.reportScam);
  const reset = useDemoStore((s) => s.reset);
  const apuEnabled = useDemoStore((s) => s.apuEnabled);
  const retryWithApu = useDemoStore((s) => s.retryWithApu);

  const { getSnapshot, markPastedRecipient, markFormValidity, resetTelemetry } =
    useTelemetry();

  const preset = DEMO_PRESETS[activeScenario];
  const rosa = world.accounts['@rosa.lima'];

  const [recipientInput, setRecipientInput] = useState<string>(preset.to);
  const [amountInput, setAmountInput] = useState<string>(String(preset.amount));
  const [purpose, setPurpose] = useState<SendPurpose>(preset.purpose);
  const [formError, setFormError] = useState<string | null>(null);

  const [questionInput, setQuestionInput] = useState<string>(
    DEMO_KEY_QUESTION.question,
  );
  const [answerInput, setAnswerInput] = useState<string>(
    DEMO_KEY_QUESTION.answer,
  );
  const [holdHours, setHoldHours] = useState<HoldHours>(24);
  const [keyError, setKeyError] = useState<string | null>(null);

  const [showBiometricPrompt, setShowBiometricPrompt] = useState(false);

  useEffect(() => {
    const p = DEMO_PRESETS[activeScenario];
    setRecipientInput(p.to);
    setAmountInput(String(p.amount));
    setPurpose(p.purpose);
    setFormError(null);
    setQuestionInput(DEMO_KEY_QUESTION.question);
    setAnswerInput(DEMO_KEY_QUESTION.answer);
    setHoldHours(24);
    setKeyError(null);
    setShowBiometricPrompt(false);
  }, [activeScenario, resetVersion]);

  const normalizedTag = normalizeApuTagInput(recipientInput);
  const recipientAccount = normalizedTag
    ? world.accounts[normalizedTag]
    : undefined;
  const parsedAmount = Number(amountInput);
  const isFormValid =
    Boolean(recipientAccount) &&
    recipientAccount?.aputag !== '@rosa.lima' &&
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0 &&
    parsedAmount <= rosa.balance;

  useEffect(() => {
    markFormValidity(isFormValid);
  }, [isFormValid, markFormValidity]);

  const recipientReputation = recipientAccount
    ? getCommunityReputation(recipientAccount.aputag, world, demoNow)
    : null;
  const recipientBlocked = recipientAccount
    ? isBlockedBy('@rosa.lima', recipientAccount.aputag, world)
    : false;

  const handleSelectFrequent = (tag: ApuTag) => {
    setRecipientInput(tag);
    setAmountInput('120');
    setPurpose('FAMILIA_AMIGO');
    setFormError(null);
  };

  const handleSendSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!recipientAccount) {
      setFormError('Ingresa un @aputag registrado en la demo.');
      return;
    }
    if (recipientAccount.aputag === '@rosa.lima') {
      setFormError('Elige un destinatario distinto a tu cuenta.');
      return;
    }
    if (recipientBlocked) {
      setFormError('Bloqueaste esta cuenta. No puedes enviarle dinero.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Ingresa un monto mayor a $0.');
      return;
    }
    if (parsedAmount > rosa.balance) {
      setFormError('El monto supera tu saldo disponible.');
      return;
    }
    setFormError(null);
    setShowBiometricPrompt(false);
    startSend({
      from: '@rosa.lima',
      to: recipientAccount.aputag,
      amount: Math.round(parsedAmount * 100) / 100,
      purpose,
      telemetry: getSnapshot(),
    });
  };

  const handleConfirmKey = (e: FormEvent) => {
    e.preventDefault();
    if (!questionInput.trim() || !answerInput.trim()) {
      setKeyError('Escribe la pregunta y su respuesta secreta.');
      return;
    }
    setKeyError(null);
    confirmKeyQuestion({
      question: questionInput.trim(),
      answer: answerInput.trim(),
      holdHours,
    });
  };

  const handleResetFlow = () => {
    reset();
    resetTelemetry();
    setShowBiometricPrompt(false);
  };

  // Spec 10: vuelve a $1.500, enciende APU y deja el mismo envío listo para repetir.
  const handleRetryWithApu = () => {
    retryWithApu();
    resetTelemetry();
    setShowBiometricPrompt(false);
  };

  const isPreKeyQuestion =
    activeTransfer === null &&
    pendingAssessment !== null &&
    pendingAssessment.initialState === 'EN_RESGUARDO_LLAVE';

  const alreadyReported =
    activeTransfer !== null &&
    (lastReportResult?.report.target === activeTransfer.request.to ||
      world.reports.some(
        (r) =>
          r.reporter === '@rosa.lima' &&
          r.target === activeTransfer.request.to &&
          r.kind === 'REPORTE_ESTAFA',
      ));

  const renderTransferBody = () => {
    if (isPreKeyQuestion && pendingAssessment) {
      return (
        <div className="space-y-3">
          <RiskBanner
            assessment={pendingAssessment}
            isAccessibleMode={isAccessibleMode}
            includeKeyReminder
            showContextCheck
          />

          <div className="rounded-[var(--radius-alert)] border border-[var(--risk-red-border)] bg-[var(--risk-red-tint)] p-3 text-xs font-semibold text-[var(--risk-red-ink)]">
            Nunca digas esta respuesta por llamada ni por chat. Si realmente es tu familiar, ya la sabe.
          </div>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <KeyRound
                  className="h-4 w-4 text-[var(--risk-red-ink)]"
                  aria-hidden="true"
                />
                <CardTitle className="text-base">
                  Crea una Pregunta Llave
                </CardTitle>
              </div>
              <CardDescription>
                La plata queda en resguardo hasta que respondan bien.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleConfirmKey} className="space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="key-question-input"
                      className="block text-sm font-semibold text-[var(--text-primary)]"
                    >
                      Pregunta para tu familiar
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setQuestionInput(DEMO_KEY_QUESTION.question);
                        setAnswerInput(DEMO_KEY_QUESTION.answer);
                      }}
                      className="cursor-pointer text-xs font-semibold text-[var(--brand-primary)] underline"
                    >
                      Usar sugerida
                    </button>
                  </div>
                  <input
                    id="key-question-input"
                    type="text"
                    value={questionInput}
                    onChange={(e) => setQuestionInput(e.target.value)}
                    className="min-h-12 w-full rounded-[var(--radius-input)] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-4 text-sm text-[var(--text-primary)] focus:border-2 focus:border-[var(--brand-primary)] focus:bg-[var(--surface-card)] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="key-answer-input"
                    className="block text-sm font-semibold text-[var(--text-primary)]"
                  >
                    Respuesta secreta
                  </label>
                  <input
                    id="key-answer-input"
                    type="text"
                    value={answerInput}
                    onChange={(e) => setAnswerInput(e.target.value)}
                    className="min-h-12 w-full rounded-[var(--radius-input)] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-4 text-sm text-[var(--text-primary)] focus:border-2 focus:border-[var(--brand-primary)] focus:bg-[var(--surface-card)] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-sm font-semibold text-[var(--text-primary)]">
                    Plazo de resguardo
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {HOLD_OPTIONS.map((hours) => (
                      <Button
                        key={hours}
                        type="button"
                        variant={holdHours === hours ? 'default' : 'outline'}
                        onClick={() => setHoldHours(hours)}
                        aria-pressed={holdHours === hours}
                        className="min-h-12 rounded-xl px-2 text-xs font-bold"
                      >
                        {hours} h
                      </Button>
                    ))}
                  </div>
                </div>

                {keyError && (
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--risk-red-ink)]">
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{keyError}</span>
                  </p>
                )}

                <div className="space-y-2 pt-1">
                  <Button type="submit" className="min-h-12 w-full rounded-full">
                    <LockKeyhole className="h-4 w-4" aria-hidden="true" />
                    <span>Proteger y enviar</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleResetFlow}
                    className="min-h-12 w-full rounded-full"
                  >
                    Cancelar antes de enviar
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      );
    }

    if (!activeTransfer) {
      return (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Enviar plata</CardTitle>
            <CardDescription>
              Sin fricción para tu círculo de confianza.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {rosa.frequentContacts.length > 0 && (
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Contacto frecuente
                </span>
                <div className="flex flex-wrap gap-2">
                  {rosa.frequentContacts.map((tag) => {
                    const acc = world.accounts[tag];
                    return (
                      <Button
                        key={tag}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleSelectFrequent(tag)}
                        className="min-h-12 rounded-full border-[var(--brand-primary)]/30 bg-[var(--brand-primary-soft)] px-4 text-xs font-semibold text-[var(--brand-primary)]"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {acc?.maskedName ?? tag} ({tag})
                        </span>
                      </Button>
                    );
                  })}
                </div>
              </div>
            )}

            <form onSubmit={handleSendSubmit} className="space-y-3.5">
              <div className="space-y-1.5">
                <label
                  htmlFor="sender-recipient"
                  className="block text-sm font-semibold text-[var(--text-primary)]"
                >
                  Destinatario (@aputag)
                </label>
                <input
                  id="sender-recipient"
                  type="text"
                  value={recipientInput}
                  onPaste={markPastedRecipient}
                  onChange={(e) => {
                    setRecipientInput(e.target.value);
                    setFormError(null);
                  }}
                  className="min-h-12 w-full rounded-[var(--radius-input)] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-4 font-[family-name:var(--font-mono)] text-sm text-[var(--text-primary)] focus:border-2 focus:border-[var(--brand-primary)] focus:bg-[var(--surface-card)] focus:outline-none"
                />

                {recipientAccount && (
                  <div className="rounded-[var(--radius-alert)] border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--text-primary)]">
                        {recipientAccount.maskedName}
                      </span>
                      <span className="text-[var(--text-secondary)]">
                        {formatAccountAge(recipientAccount.createdAt, demoNow)}
                      </span>
                    </div>
                    {apuEnabled && recipientReputation?.publicHint && (
                      <p className="mt-1.5 flex items-center gap-1.5 font-semibold text-[var(--risk-amber-ink)]">
                        <ShieldAlert
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{recipientReputation.publicHint}</span>
                      </p>
                    )}
                    {recipientBlocked && (
                      <p className="mt-1.5 font-semibold text-[var(--risk-red-ink)]">
                        Cuenta bloqueada por ti.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="sender-amount"
                  className="block text-sm font-semibold text-[var(--text-primary)]"
                >
                  Monto (USD)
                </label>
                <input
                  id="sender-amount"
                  type="number"
                  min="1"
                  step="0.01"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    setFormError(null);
                  }}
                  className="tabular-nums min-h-12 w-full rounded-[var(--radius-input)] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-4 text-base font-semibold text-[var(--text-primary)] focus:border-2 focus:border-[var(--brand-primary)] focus:bg-[var(--surface-card)] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-sm font-semibold text-[var(--text-primary)]">
                  Motivo del envío
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant={purpose === 'FAMILIA_AMIGO' ? 'default' : 'outline'}
                    aria-pressed={purpose === 'FAMILIA_AMIGO'}
                    onClick={() => setPurpose('FAMILIA_AMIGO')}
                    className="min-h-12 rounded-xl px-3 text-xs font-semibold"
                  >
                    Familia o amigo
                  </Button>
                  <Button
                    type="button"
                    variant={
                      purpose === 'PAGO_NUEVO_SERVICIO' ? 'default' : 'outline'
                    }
                    aria-pressed={purpose === 'PAGO_NUEVO_SERVICIO'}
                    onClick={() => setPurpose('PAGO_NUEVO_SERVICIO')}
                    className="min-h-12 rounded-xl px-3 text-xs font-semibold"
                  >
                    Pago a alguien nuevo
                  </Button>
                </div>
              </div>

              {formError && (
                <p
                  role="alert"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[var(--risk-red-ink)]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{formError}</span>
                </p>
              )}

              <Button
                type="submit"
                disabled={recipientBlocked}
                className="min-h-12 w-full rounded-full"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Enviar</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      );
    }

    const recipient = world.accounts[activeTransfer.request.to];
    const amountStr = formatUsd(activeTransfer.request.amount);

    switch (activeTransfer.state) {
      case 'ACREDITADO': {
        if (activeTransfer.assessment.policyVersion === APU_DISABLED_POLICY) {
          return (
            <Card className="border-2 border-[var(--risk-amber-border)] bg-[var(--risk-amber-tint)]">
              <CardContent className="space-y-4 pt-6 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface-card)] text-[var(--risk-amber-ink)]">
                  <ShieldOff className="h-7 w-7" aria-hidden="true" />
                </div>
                <div className="space-y-1" role="status">
                  <p className="font-[family-name:var(--font-display)] text-xl font-bold text-[var(--risk-amber-ink)]">
                    Enviado sin protección APU
                  </p>
                  <p className="text-sm font-medium text-[var(--risk-amber-ink)]">
                    Sin APU, este envío se acreditó al instante y es irreversible.
                  </p>
                  <p className="tabular-nums text-sm text-[var(--text-secondary)]">
                    ${amountStr} a{' '}
                    <span className="font-[family-name:var(--font-mono)]">
                      {activeTransfer.request.to}
                    </span>
                  </p>
                </div>
                <Button
                  type="button"
                  onClick={handleRetryWithApu}
                  className="min-h-12 w-full rounded-full"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Repetir este envío con APU
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleResetFlow}
                  className="min-h-12 w-full rounded-full"
                >
                  Hacer otro envío
                </Button>
              </CardContent>
            </Card>
          );
        }
        const fromHold = hadHoldInHistory(activeTransfer);
        return (
          <Card className="border-[var(--risk-green-border)] bg-[var(--surface-card)]">
            <CardContent className="space-y-4 pt-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--risk-green-tint)] text-[var(--risk-green-solid)]">
                <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="font-[family-name:var(--font-display)] text-xl font-bold text-[var(--text-primary)]">
                  {fromHold
                    ? `Listo, ${recipient?.maskedName ?? activeTransfer.request.to} ya recibió tus $${amountStr}`
                    : 'Enviado'}
                </p>
                <p className="tabular-nums text-sm font-medium text-[var(--text-secondary)]">
                  ${amountStr} a{' '}
                  <span className="font-[family-name:var(--font-mono)]">
                    {activeTransfer.request.to}
                  </span>
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={handleResetFlow}
                className="min-h-12 w-full rounded-full"
              >
                Hacer otro envío
              </Button>
            </CardContent>
          </Card>
        );
      }

      case 'EN_RESGUARDO_VENTANA':
        return (
          <div className="space-y-3">
            <RiskBanner
              assessment={activeTransfer.assessment}
              isAccessibleMode={isAccessibleMode}
              showContextCheck
            />

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">Ventana de resguardo</CardTitle>
                  <Badge variant="amber">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="tabular-nums">
                      {formatRemaining(activeTransfer.windowEndsAt, demoNow)}
                    </span>
                  </Badge>
                </div>
                <CardDescription className="tabular-nums">
                  ${amountStr} retenidos antes de acreditar a{' '}
                  {activeTransfer.request.to}.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {!showBiometricPrompt ? (
                  <Button
                    type="button"
                    onClick={() => setShowBiometricPrompt(true)}
                    className="min-h-12 w-full rounded-full"
                  >
                    <Fingerprint className="h-4 w-4" aria-hidden="true" />
                    <span>Liberar ahora</span>
                  </Button>
                ) : (
                  <div className="space-y-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] p-3">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      Biometría simulada: ¿recibiste lo acordado y deseas acreditar ahora?
                    </p>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        onClick={() => {
                          setShowBiometricPrompt(false);
                          releaseEarly();
                        }}
                        className="min-h-12 flex-1 rounded-full bg-[var(--risk-green-ink)] text-white hover:opacity-95"
                      >
                        Confirmar huella
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setShowBiometricPrompt(false)}
                        className="min-h-12 rounded-full"
                      >
                        Volver
                      </Button>
                    </div>
                  </div>
                )}

                <Button
                  type="button"
                  variant="destructive"
                  onClick={recoverNow}
                  className="min-h-12 w-full rounded-full"
                >
                  <Undo2 className="h-4 w-4" aria-hidden="true" />
                  <span>Recuperar mi plata ahora</span>
                </Button>
              </CardContent>
            </Card>
          </div>
        );

      case 'EN_RESGUARDO_LLAVE':
        return (
          <div className="space-y-3">
            <RiskBanner
              assessment={activeTransfer.assessment}
              isAccessibleMode={isAccessibleMode}
              includeKeyReminder
              showContextCheck
            />

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">
                    Pregunta Llave activa
                  </CardTitle>
                  <Badge variant="red">
                    <span className="tabular-nums">
                      {activeTransfer.keyQuestion?.attemptsLeft ?? 0} de 2 intentos
                    </span>
                  </Badge>
                </div>
                <CardDescription className="tabular-nums">
                  {formatRemaining(activeTransfer.keyQuestion?.expiresAt, demoNow)}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-2 rounded-[var(--radius-alert)] border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-3.5 text-sm">
                  <p className="font-semibold text-[var(--text-primary)]">
                    {activeTransfer.keyQuestion?.question}
                  </p>
                  <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2">
                    <span className="text-xs text-[var(--text-secondary)]">
                      Tu respuesta
                    </span>
                    <span
                      aria-label="Respuesta oculta"
                      className="font-[family-name:var(--font-mono)] text-lg font-bold tracking-[0.25em] text-[var(--text-primary)]"
                    >
                      ••••
                    </span>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="destructive"
                  onClick={recoverNow}
                  className="min-h-12 w-full rounded-full"
                >
                  <Undo2 className="h-4 w-4" aria-hidden="true" />
                  <span>Recuperar mi plata ahora</span>
                </Button>
              </CardContent>
            </Card>
          </div>
        );

      case 'PENDIENTE_CONFIRMACION_REMITENTE':
        return (
          <div className="space-y-3">
            <RiskBanner
              assessment={activeTransfer.assessment}
              isAccessibleMode={isAccessibleMode}
              showFactors={false}
            />

            <Card className="border-[var(--risk-red-border)]">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Confirma el cobro</CardTitle>
                <CardDescription>
                  El destinatario respondió algo parecido. Tú decides si acreditas.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-2 rounded-[var(--radius-alert)] border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-3.5 text-sm">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">
                    Pregunta: {activeTransfer.keyQuestion?.question}
                  </p>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">
                      Tu respuesta esperada
                    </span>
                    <span className="font-[family-name:var(--font-mono)] text-base font-bold tracking-[0.25em] text-[var(--text-primary)]">
                      ••••
                    </span>
                  </div>
                  <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 py-2">
                    <p className="text-xs text-[var(--text-secondary)]">
                      Respuesta que escribió el destinatario:
                    </p>
                    <p className="mt-0.5 text-base font-bold text-[var(--text-primary)]">
                      «{activeTransfer.keyQuestion?.lastCandidate}»
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button
                    type="button"
                    onClick={() => confirmSemanticMatch(true)}
                    className="min-h-12 flex-1 rounded-full bg-[var(--risk-green-ink)] text-white hover:opacity-95"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Sí, acreditar</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => confirmSemanticMatch(false)}
                    className="min-h-12 flex-1 rounded-full"
                  >
                    No es correcto
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        );

      case 'ENFRIAMIENTO_ATO':
        return (
          <div className="space-y-3">
            <RiskBanner
              assessment={activeTransfer.assessment}
              isAccessibleMode={isAccessibleMode}
            />

            {/* Sesión comprometida del atacante: sin ningún botón */}
            <Card className="border-[var(--risk-critical-border)]">
              <CardHeader className="pb-2">
                <CardTitle className="text-base text-[var(--risk-critical-ink)]">
                  Operación retenida por verificación de seguridad (30 min).
                </CardTitle>
                <CardDescription className="tabular-nums">
                  {formatRemaining(activeTransfer.cooldownEndsAt, demoNow)} ·
                  Dispositivo:{' '}
                  <span className="font-[family-name:var(--font-mono)]">
                    {activeTransfer.request.telemetry.deviceId}
                  </span>
                </CardDescription>
              </CardHeader>
              <CardContent className="pb-10">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Esta sesión no puede liberar ni confirmar el envío durante el enfriamiento obligatorio.
                </p>
              </CardContent>
            </Card>

            {/* Notificación simulada al Círculo de Confianza y dispositivo habitual:
                se superpone a la tarjeta del dispositivo comprometido para separar
                visualmente la sesión del atacante de la alerta legítima. */}
            <div
              role="region"
              aria-label="Notificación simulada al Círculo de Confianza"
              className="relative z-10 mx-3 -mt-8 rounded-[var(--radius-card)] border-2 border-[var(--risk-critical-border)] bg-[var(--surface-card)] p-4 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.35)]"
            >
              <span className="mb-2 inline-flex items-center rounded-full bg-[var(--risk-critical-solid)] px-2.5 py-0.5 text-[11px] font-bold text-white">
                Dispositivo habitual de Rosa
              </span>
              <p className="text-xs font-bold uppercase tracking-wide text-[var(--risk-critical-ink)]">
                Notificación simulada · Alerta enviada a Carlos (Madrid) y al dispositivo habitual de Rosa
              </p>
              <p className="mt-1.5 text-sm font-medium text-[var(--text-primary)]">
                Intentaron enviar <span className="tabular-nums font-bold">${amountStr}</span> desde un dispositivo desconocido.
              </p>
              <Button
                type="button"
                variant="destructive"
                onClick={() => cancelAndFreeze('@carlos.madrid')}
                className="mt-3 min-h-12 w-full rounded-full"
              >
                <LockKeyhole className="h-4 w-4" aria-hidden="true" />
                <span>Cancelar y congelar</span>
              </Button>
            </div>
          </div>
        );

      case 'NO_COMPLETADO':
        return (
          <Card className="border-[var(--border-strong)]">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                Tu envío no se completó. Tus ${amountStr} siguen en tu saldo.
              </CardTitle>
              <CardDescription>
                El dinero nunca salió de tu cuenta.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {!alreadyReported ? (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() =>
                    reportScam(activeTransfer.request.to, 'REPORTE_ESTAFA')
                  }
                  className="min-h-12 w-full rounded-full"
                >
                  <Flag className="h-4 w-4" aria-hidden="true" />
                  <span>Reportar estafa</span>
                </Button>
              ) : (
                <div className="rounded-xl border border-[var(--risk-red-border)] bg-[var(--risk-red-tint)] p-3 text-xs font-semibold text-[var(--risk-red-ink)]">
                  Reporte enviado. Ayudaste a proteger a otras personas en la red APU.
                </div>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={handleResetFlow}
                className="min-h-12 w-full rounded-full"
              >
                Volver al inicio
              </Button>
            </CardContent>
          </Card>
        );

      case 'CANCELADO_CONGELADO':
        return (
          <Card className="border-[var(--risk-critical-border)]">
            <CardHeader className="pb-2">
              <CardTitle className="text-base text-[var(--risk-critical-ink)]">
                Operación cancelada por seguridad. Tu saldo está intacto.
              </CardTitle>
              <CardDescription>
                El dispositivo no reconocido quedó bloqueado para esta operación.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-3 text-xs font-medium text-[var(--text-primary)]">
                Notificación simulada: Operación cancelada por tu Círculo de Confianza. El saldo de Rosa está intacto.
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={handleResetFlow}
                className="min-h-12 w-full rounded-full"
              >
                Volver al inicio
              </Button>
            </CardContent>
          </Card>
        );
    }
  };

  return (
    <section
      aria-labelledby="sender-heading"
      className="flex flex-col items-center gap-3"
    >
      <div className="flex w-full max-w-[380px] items-center justify-between gap-3 px-1">
        <span
          id="sender-heading"
          className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
        >
          <User className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
          Vista Remitente — Rosa
        </span>

        <label className="flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <Eye className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
          <span>Modo Accesible</span>
          <Switch
            checked={isAccessibleMode}
            onCheckedChange={setAccessibleMode}
            aria-label="Activar modo accesible WCAG"
          />
        </label>
      </div>

      <div
        className={cn(
          'apu-device-surface w-full max-w-[380px] rounded-[var(--radius-device)] border-[8px] border-[#1C2220] bg-[var(--surface-app)] p-5 shadow-[var(--shadow-device)]',
        )}
      >
        <div className="flex items-center justify-between gap-2 pb-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/apu-logo.svg"
              alt=""
              aria-hidden="true"
              className="h-9 w-9 shrink-0 rounded-xl shadow-xs"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[var(--text-secondary)]">
                {rosa.displayName} · {rosa.country}
              </p>
              <p className="truncate font-[family-name:var(--font-mono)] text-sm font-semibold text-[var(--text-primary)]">
                {rosa.aputag}
              </p>
            </div>
          </div>
          {apuEnabled ? (
            <Badge variant="default">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>APU activo</span>
            </Badge>
          ) : (
            <Badge variant="amber">
              <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sin protección APU</span>
            </Badge>
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-4">
              <CardDescription>Saldo disponible</CardDescription>
              <CardTitle className="tabular-nums text-3xl font-extrabold tracking-tight">
                ${formatUsd(rosa.balance)}
              </CardTitle>
            </CardHeader>
          </Card>

          {renderTransferBody()}
        </div>
      </div>
    </section>
  );
}
