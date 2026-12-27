import { useEffect, useState } from 'react';
import { providerName } from '../cloud';
import { cloudStatus, disconnect, getClientId } from '../cloud/auth';
import { formatSize, songCount, t } from '../i18n';
import { clearCache, deleteAllDownloads, library, replaceCloud } from '../library';
import type { Provider } from '../types';
import { notify, reportError } from './feedback';
import { ConfirmOption, Option } from './Sheet';
import { startConnect, type SheetActions } from './sheets';

export function Settings({ open }: { open: SheetActions['open'] }) {
  const status = cloudStatus.use((s) => s);
  const songs = library.use((s) => s.songs);
  const [usage, setUsage] = useState<number | null>(null);
  const [cleared, setCleared] = useState(0);
  useEffect(() => {
    navigator.storage?.estimate?.().then((e) => setUsage(e.usage ?? null)).catch(() => {});
  }, [songs, cleared]);
  const downloaded = songs.filter((s) => s.cloudKey);
  const finish = (work: Promise<void>) =>
    work.then(() => { setCleared(cleared + 1); notify(t('done')); }).catch(reportError);

  // Songs already downloaded to the phone stay.
  const signOut = (p: Provider) => {
    disconnect(p);
    replaceCloud(p, []).catch(reportError);
  };

  return (
    <div className="settings">
      <h3>{t('cloudAccounts')}</h3>
      <div className="card">
        {(['dropbox', 'drive'] as Provider[]).map((p) => (
          <div className="setting" key={p}>
            <i className={`dot ${p}`} />
            <span>
              {providerName[p]}
              <small>{t(status[p] === 'on' ? 'connected' : status[p] === 'expired' ? 'expired' : 'notConnected')}</small>
            </span>
            <button
              className="pill-button"
              onClick={() => (status[p] === 'on' ? signOut(p) : startConnect(p, open))}
            >
              {t(status[p] === 'on' ? 'disconnect' : status[p] === 'expired' ? 'reconnect' : 'connect')}
            </button>
            {status[p] !== 'on' && getClientId(p) && (
              <button className="text-button" onClick={() => open({ type: 'setup', provider: p })}>
                {t('changeKey')}
              </button>
            )}
          </div>
        ))}
        <div className="setting">
          <i className="dot icloud" />
          <span>
            iCloud Drive
            <small>{t('icloudStatus')}</small>
          </span>
        </div>
      </div>
      <h3>{t('storage')}</h3>
      <div className="card">
        {usage !== null && <div className="setting"><span>{t('storageUsed')}</span><b>{formatSize(usage)}</b></div>}
        <div className="setting"><span>{t('songsInPhone')}</span><b>{songCount(songs.length)}</b></div>
        <div className="setting"><span>{t('downloadedSongs')}</span><b>{songCount(downloaded.length)}</b></div>
        <Option icon="refresh" label={t('clearCache')} hint={t('clearCacheHint')} onClick={() => finish(clearCache())} />
        <ConfirmOption
          label={t('deleteDownloads')}
          hint={t('deleteDownloadsHint')}
          confirm={t('confirmDelete')}
          disabled={!downloaded.length}
          onConfirm={() => finish(deleteAllDownloads())}
        />
      </div>
    </div>
  );
}
