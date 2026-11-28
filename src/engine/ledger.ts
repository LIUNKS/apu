import type { LedgerEntry } from '@/shared/contracts';

export interface LedgerState {
  entries: LedgerEntry[];
}

export function createInitialLedger(): LedgerState {
  return {
    entries: [],
  };
}
