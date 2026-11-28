import { useCallback, useRef, useState } from 'react';
import { DEMO_PRESETS } from '@/engine/seed';
import type { TelemetrySnapshot } from '@/shared/contracts';
import { useDemoStore } from '@/store/useDemoStore';

export interface UseTelemetryResult {
  getSnapshot: () => TelemetrySnapshot;
  markPastedRecipient: () => void;
  markFormComplete: () => void;
  resetTelemetry: () => void;
}

export function useTelemetry(): UseTelemetryResult {
  const activeScenario = useDemoStore((state) => state.activeScenario);
  const usePresetTelemetry = useDemoStore((state) => state.usePresetTelemetry);
  const [pastedRecipient, setPastedRecipient] = useState(false);
  const formCompletedAtRef = useRef<number | null>(null);

  const markPastedRecipient = useCallback(() => {
    setPastedRecipient(true);
  }, []);

  const markFormComplete = useCallback(() => {
    if (formCompletedAtRef.current === null) {
      formCompletedAtRef.current = Date.now();
    }
  }, []);

  const resetTelemetry = useCallback(() => {
    setPastedRecipient(false);
    formCompletedAtRef.current = null;
  }, []);

  const getSnapshot = useCallback((): TelemetrySnapshot => {
    const preset = DEMO_PRESETS[activeScenario];
    if (usePresetTelemetry) {
      return preset.telemetry;
    }
    const msFormCompleteToConfirm =
      formCompletedAtRef.current === null
        ? 6000
        : Math.max(0, Date.now() - formCompletedAtRef.current);

    return {
      pastedRecipient,
      returnedFromOtherTabMsBeforeConfirm: null,
      msFormCompleteToConfirm,
      deviceId: preset.telemetry.deviceId,
      source: 'live',
    };
  }, [activeScenario, pastedRecipient, usePresetTelemetry]);

  return {
    getSnapshot,
    markPastedRecipient,
    markFormComplete,
    resetTelemetry,
  };
}
