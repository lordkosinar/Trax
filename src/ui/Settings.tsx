import { useEffect, useState } from 'react';
import { formatSize, songCount, t } from '../i18n';
import { deleteEverything, library } from '../library';
import { notify, reportError } from './feedback';
import { ConfirmOption } from './Sheet';

export function Settings() {
  const songs = library.use((s) => s.songs);
  const folders = library.use((s) => s.folders);
  const [usage, setUsage] = useState<number | null>(null);
  useEffect(() => {
    navigator.storage?.estimate?.().then((e) => setUsage(e.usage ?? null)).catch(() => {});
  }, [songs]);
  return (
    <div className="settings">
      <h3>{t('storage')}</h3>
      <div className="card">
        <div className="setting"><span>{t('songsInPhone')}</span><b>{songCount(songs.length)}</b></div>
        {usage !== null && <div className="setting"><span>{t('storageUsed')}</span><b>{formatSize(usage)}</b></div>}
        <ConfirmOption
          label={t('deleteAll')}
          hint={t('deleteAllHint')}
          confirm={t('deleteAllConfirm', { n: songCount(songs.length) })}
          disabled={!songs.length && !folders.length}
          onConfirm={() => deleteEverything().then(() => notify(t('allDeleted'))).catch(reportError)}
        />
      </div>
    </div>
  );
}
