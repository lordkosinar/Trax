import { t } from '../i18n';
import { createStore } from '../store';

export const toast = createStore<{ text: string; id: number }>({ text: '', id: 0 });
let timer = 0;

export function notify(text: string) {
  clearTimeout(timer);
  toast.set({ text, id: toast.get().id + 1 });
  timer = window.setTimeout(() => toast.set({ text: '' }), 3800);
}

export function describeError(error: unknown): string {
  if (error instanceof DOMException && error.name === 'QuotaExceededError') return t('errFull');
  if (error instanceof Error && error.message === 'unplayable') return t('errPlay');
  return t('errGeneral');
}

export function reportError(error: unknown) {
  console.error(error);
  notify(describeError(error));
}
