import { SupportedLanguage } from '../types';

export interface SpeechRecognitionConstructor {
  new (): BrowserSpeechRecognition;
}

export interface BrowserSpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: ((this: BrowserSpeechRecognition, ev: Event) => void) | null;
  onend: ((this: BrowserSpeechRecognition, ev: Event) => void) | null;
  onerror: ((this: BrowserSpeechRecognition, ev: SpeechRecognitionErrorEvt) => void) | null;
  onresult: ((this: BrowserSpeechRecognition, ev: SpeechRecognitionResultEvt) => void) | null;
}

export interface SpeechRecognitionErrorEvt extends Event {
  error: string;
  message?: string;
}

export interface SpeechRecognitionResultEvt extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

export interface SpeechCapabilities {
  recognitionSupported: boolean;
  synthesisSupported: boolean;
  availableVoicesCount: number;
  hasVoiceForLanguage: (lang: SupportedLanguage) => boolean;
  voicesForLanguage: (lang: SupportedLanguage) => SpeechSynthesisVoice[];
}

export function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function getLoadedVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSynthesisSupported()) return [];
  try {
    return window.speechSynthesis.getVoices();
  } catch {
    return [];
  }
}

export function findVoicesForLanguage(lang: SupportedLanguage): SpeechSynthesisVoice[] {
  const voices = getLoadedVoices();
  const baseLang = lang.split('-')[0].toLowerCase();
  const exact = voices.filter((v) => v.lang.toLowerCase() === lang.toLowerCase());
  if (exact.length > 0) return exact;
  return voices.filter((v) => v.lang.toLowerCase().startsWith(baseLang));
}

export function formatRecognitionError(errorCode: string, language: SupportedLanguage): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access was denied or blocked by browser permissions. Allow microphone access in your browser site settings and retry, or type your reflection below.';
    case 'audio-capture':
      return 'No working microphone input device was detected. Check your microphone connection or continue using text input.';
    case 'no-speech':
      return 'No speech was detected. Try speaking clearly closer to your microphone, or type your reflection below.';
    case 'network':
      return `Browser speech recognition encountered a network/service error for ${language}. This browser speech engine may require connectivity; you can continue seamlessly using text input.`;
    case 'language-not-supported':
      return `Browser speech recognition does not support ${language} on this device. Please type your reflection below or switch recognition language.`;
    case 'aborted':
      return 'Voice capture was stopped.';
    default:
      return `Voice recognition stopped (${errorCode}). You can retry the microphone or type your reflection manually.`;
  }
}

export function speakText(params: {
  text: string;
  language: SupportedLanguage;
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (reason: string) => void;
}): boolean {
  const { text, language, rate = 1.0, onStart, onEnd, onError } = params;
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    onError?.('Speech synthesis is unavailable in this browser.');
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const matchingVoices = findVoicesForLanguage(language);
    if (matchingVoices.length > 0) {
      utterance.voice = matchingVoices[0];
      utterance.lang = matchingVoices[0].lang;
    } else {
      utterance.lang = language;
    }
    utterance.rate = Math.min(1.5, Math.max(0.7, rate));
    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => {
      onEnd?.();
      onError?.('Audio playback could not complete on this device.');
    };
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onError?.('Speech playback failed in this browser.');
    return false;
  }
}

export function stopSpeaking(): void {
  if (isSpeechSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancel errors
    }
  }
}
