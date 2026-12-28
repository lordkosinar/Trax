import { createRoot } from 'react-dom/client';
import { language, t } from './i18n';
import { library, loadLibrary, rescan } from './library';
import { player, restoreSession, setErrorHandler } from './player';
import { App } from './ui/App';
import { reportError } from './ui/feedback';
import './theme';
import './ui/styles.css';
import { keepFullHeight } from './ui/viewport';
import { picker } from './ui/picker';

document.documentElement.lang = language;
setErrorHandler(reportError);

async function boot() {
  const root = createRoot(document.getElementById('root')!);
  try {
    await loadLibrary();
    await restoreSession();
  } catch (error) {
    console.error(error);
    return root.render(<StorageFailed />);
  }
  root.render(<App />);
  keepFullHeight();
  await rescan();
}
boot().catch(reportError);

function StorageFailed() {
  return (
    <main className="app">
      <div className="empty" role="alert">
        <h2>{t('storageFailed')}</h2>
        <p>{t('storageFailedText')}</p>
        <button className="primary" onClick={() => location.reload()}>{t('tryAgain')}</button>
      </div>
    </main>
  );
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) keepUpToDate().catch(console.error);

/** Switches to a new version when the app is opened or returned to, but never during a song or an import. */
async function keepUpToDate() {
  const { serviceWorker } = navigator;
  const registration = await serviceWorker.register('./sw.js');
  const isIdle = () => !player.get().playing && !player.get().loading && !library.get().importing && !picker.get().waiting;
  let switching = false;
  const switchIfReady = () => {
    if (!registration.active || !registration.waiting || switching || !isIdle()) return;
    switching = true;
    serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    registration.waiting.postMessage('activate');
  };
  switchIfReady();
  registration.addEventListener('updatefound', () => {
    registration.installing?.addEventListener('statechange', switchIfReady);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    switchIfReady();
    registration.update().catch(() => {}); // offline
  });
}
