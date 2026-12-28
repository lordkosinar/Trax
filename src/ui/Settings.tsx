import { songCount, formatSize, t } from '../i18n';
import { deleteEverything, library, librarySize } from '../library';
import { appearance, setTheme, themes } from '../theme';
import { notify, reportError } from './feedback';
import { ConfirmOption } from './Sheet';

export function Settings() {
  const songs = library.use((s) => s.songs);
  const folders = library.use((s) => s.folders);
  const theme = appearance.use((s) => s.theme);
  return (
    <div className="settings">
      <p className="brand"><img src="./icon-192.png" alt="" width={52} height={52} /> Trax</p>

      <h3 id="appearance">{t('appearance')}</h3>
      <div className="card segments" role="radiogroup" aria-labelledby="appearance">
        {themes.map((x) => (
          <label key={x}>
            <input type="radio" name="theme" checked={theme === x} onChange={() => setTheme(x)} />
            {t(x)}
          </label>
        ))}
      </div>

      <h3>{t('storage')}</h3>
      <div className="card">
        <div className="setting"><span>{t('libraryUses')}</span><b>{formatSize(librarySize(songs))}</b></div>
        <div className="setting"><span>{t('songsInPhone')}</span><b>{songCount(songs.length)}</b></div>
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
