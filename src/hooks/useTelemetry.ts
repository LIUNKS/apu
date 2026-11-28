import { useCallback, useEffect, useRef, useState } from 'react';
import { DEMO_PRESETS } from '@/engine/seed';
import type { TelemetrySnapshot } from '@/shared/contracts';
import { useDemoStore } from '@/store/useDemoStore';

export interface UseTelemetryResult {
  getSnapshot: () => TelemetrySnapshot;
  markPastedRecipient: () => void;
  markFormValidity: (isValid: boolean) => void;
  resetTelemetry: () => void;
}

/**
 * Captura telemetría ligera sin permisos del sistema ni lectura del portapapeles.
 * Cuando usePresetTelemetry está activo, devuelve la telemetría precargada del escenario.
 */
export function useTelemetry(): UseTelemetryResult {
  const activeScenario = useDemoStore((state) => state.activeScenario);
  const resetVersion = useDemoStore((state) => state.resetVersion);
  const usePresetTelemetry = useDemoStore((state) => state.usePresetTelemetry);

  const [pastedRecipient, setPastedRecipient] = useState(false);
  const returnedFromOtherTabAtRef = useRef<number | null>(null);
  const formCompletedAtRef = useRef<number | null>(null);

  const resetTelemetry = useCallback(() => {
    setPastedRecipient(false);
    returnedFromOtherTabAtRef.current = null;
    formCompletedAtRef.current = null;
  }, []);

  useEffect(() => {
    resetTelemetry();
  }, [activeScenario, resetVersion, resetTelemetry]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        returnedFromOtherTabAtRef.current = Date.now();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const markPastedRecipient = useCallback(() => {
    setPastedRecipient(true);
  }, []);

  const markFormValidity = useCallback((isValid: boolean) => {
    if (isValid && formCompletedAtRef.current === null) {
      formCompletedAtRef.current = Date.now();
    } else if (!isValid) {
      formCompletedAtRef.current = null;
    }
  }, []);

  const getSnapshot = useCallback((): TelemetrySnapshot => {
    const preset = DEMO_PRESETS[activeScenario];
    if (usePresetTelemetry) {
      return preset.telemetry;
    }

    const nowMs = Date.now();
    const returnedFromOtherTabMsBeforeConfirm =
      returnedFromOtherTabAtRef.current === null
        ? null
        : Math.max(0, nowMs - returnedFromOtherTabAtRef.current);

    const msFormCompleteToConfirm =
      formCompletedAtRef.current === null
        ? 6000
        : Math.max(0, nowMs - formCompletedAtRef.current);

    return {
      pastedRecipient,
      returnedFromOtherTabMsBeforeConfirm,
      msFormCompleteToConfirm,
      deviceId: preset.telemetry.deviceId,
      source: 'live',
    };
  }, [activeScenario, pastedRecipient, usePresetTelemetry]);

  return {
    getSnapshot,
    markPastedRecipient,
    markFormValidity,
    resetTelemetry,
  };
}
