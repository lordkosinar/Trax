import { createStore } from './store';

export const themes = ['light', 'dark', 'system'] as const;
export type Theme = (typeof themes)[number];

// index.html reads the same key before the first paint. Keep the two in step.
const KEY = 'theme';
const BACKGROUND = { light: '#f2f2f6', dark: '#08080c' };
const systemIsLight = matchMedia('(prefers-color-scheme: light)');

const saved = localStorage.getItem(KEY) as Theme | null;
export const appearance = createStore<{ theme: Theme }>({ theme: saved && themes.includes(saved) ? saved : 'dark' });

function apply() {
  const { theme } = appearance.get();
  const shown = theme === 'system' ? (systemIsLight.matches ? 'light' : 'dark') : theme;
  document.documentElement.dataset.theme = shown;
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = BACKGROUND[shown];
}

export function setTheme(theme: Theme) {
  localStorage.setItem(KEY, theme);
  appearance.set({ theme });
  apply();
}

systemIsLight.addEventListener('change', apply);
apply();
