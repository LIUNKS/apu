import { useCallback, useState } from 'react';
import { createSeedSnapshot } from '@/engine/seed';
import type { TelemetrySnapshot } from '@/shared/contracts';

export interface UseTelemetryResult {
  snapshot: TelemetrySnapshot;
  recordEvent: (eventName: string) => void;
  resetTelemetry: () => void;
}

export function useTelemetry(): UseTelemetryResult {
  const [snapshot, setSnapshot] = useState<TelemetrySnapshot>(() =>
    createSeedSnapshot(),
  );

  const recordEvent = useCallback((_eventName: string) => {
    setSnapshot((prev) => ({
      ...prev,
      sessionEvents: prev.sessionEvents + 1,
    }));
  }, []);

  const resetTelemetry = useCallback(() => {
    setSnapshot(createSeedSnapshot());
  }, []);

  return {
    snapshot,
    recordEvent,
    resetTelemetry,
  };
}
