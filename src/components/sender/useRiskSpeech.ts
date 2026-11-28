import { useCallback, useEffect, useState } from 'react';
import type { RiskLevel } from '@/shared/contracts';

interface UseRiskSpeechParams {
  enabled: boolean;
  level: RiskLevel | null;
  explanation: string | null;
  speechKey: string | null;
  includeKeyReminder?: boolean;
}

export interface UseRiskSpeechResult {
  supported: boolean;
  isSpeaking: boolean;
  repeat: () => void;
  speakText: (text: string) => void;
  stop: () => void;
}

const KEY_REMINDER_SPEECH =
  'Nunca digas esta respuesta por llamada ni por chat. Si realmente es tu familiar, ya la sabe.';

let lastAutoSpokenKey: string | null = null;

function getSpeechSynthesis(): SpeechSynthesis | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }
  return window.speechSynthesis;
}

/**
 * Reproduce alertas de riesgo en voz calmada (rate 0.9, español) solo en Modo Accesible
 * y nunca en VERDE ni leyendo saldos o montos.
 */
export function useRiskSpeech({
  enabled,
  level,
  explanation,
  speechKey,
  includeKeyReminder = false,
}: UseRiskSpeechParams): UseRiskSpeechResult {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const supported = getSpeechSynthesis() !== null;

  const stop = useCallback(() => {
    const synth = getSpeechSynthesis();
    if (synth) {
      synth.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const speakText = useCallback(
    (text: string) => {
      if (!enabled || !text.trim()) return;
      const synth = getSpeechSynthesis();
      if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return;

      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'es-PE';
      utterance.rate = 0.9;
      utterance.pitch = 1.0;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      synth.speak(utterance);
    },
    [enabled],
  );

  const buildAlertMessage = useCallback((): string => {
    if (!explanation) return '';
    return includeKeyReminder
      ? `${explanation} ${KEY_REMINDER_SPEECH}`
      : explanation;
  }, [explanation, includeKeyReminder]);

  useEffect(() => {
    if (!enabled || !level || level === 'VERDE' || !explanation || !speechKey) {
      return;
    }
    if (lastAutoSpokenKey === speechKey) {
      return;
    }
    lastAutoSpokenKey = speechKey;
    speakText(buildAlertMessage());
  }, [buildAlertMessage, enabled, explanation, level, speakText, speechKey]);

  useEffect(() => {
    if (!enabled) {
      lastAutoSpokenKey = null;
      stop();
    }
  }, [enabled, stop]);

  useEffect(() => () => stop(), [stop]);

  const repeat = useCallback(() => {
    if (!enabled || !level || level === 'VERDE') return;
    speakText(buildAlertMessage());
  }, [buildAlertMessage, enabled, level, speakText]);

  return {
    supported,
    isSpeaking,
    repeat,
    speakText,
    stop,
  };
}
