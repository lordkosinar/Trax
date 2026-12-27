import { createRoot } from 'react-dom/client';
import { finishSignIn } from './cloud/auth';
import { language, t } from './i18n';
import { loadLibrary, refreshCloud } from './library';
import { restoreSession, setErrorHandler } from './player';
import { App } from './ui/App';
import { notify, reportError } from './ui/feedback';
import './ui/styles.css';

document.documentElement.lang = language;
setErrorHandler(reportError);

async function boot() {
  await loadLibrary();
  await restoreSession();
  const signIn = await finishSignIn();
  createRoot(document.getElementById('root')!).render(<App />);
  if (signIn.failed) notify(t('errSignIn'));
  if (signIn.provider) await refreshCloud(signIn.provider);
}
boot().catch(reportError);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(console.error);
}
