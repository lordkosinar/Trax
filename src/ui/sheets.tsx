import { useEffect, useRef, useState, type FormEvent } from 'react';
import { clouds, providerName, providerOfLink } from '../cloud';
import { cloudStatus, connect, getClientId, redirectUri, setClientId } from '../cloud/auth';
import { songCount, t } from '../i18n';
import {
  copySong, createFolder, createLink, deleteFolder, deleteSongs, findTrack, folderNamed, getAudio,
  importLink, library, localKey, moveSong, renameFolder, toggleFavorite, type Track,
} from '../library';
import { play } from '../player';
import type { Folder, Provider, TrackKey } from '../types';
import { describeError, notify, reportError } from './feedback';
import { Icon } from './icons';
import { ConfirmOption, Option, Sheet } from './Sheet';

export type SheetState =
  | { type: 'add' }
  | { type: 'link' }
  | { type: 'newFolder' }
  | { type: 'folder'; folder: Folder }
  | { type: 'track'; key: TrackKey }
  | { type: 'share'; key: TrackKey }
  | { type: 'setup'; provider: Provider };

export interface SheetActions {
  open: (sheet: SheetState) => void;
  close: () => void;
  pickFiles: (kind: 'files' | 'folder') => void;
}

export const canPickFolders = 'webkitdirectory' in HTMLInputElement.prototype;

export function CurrentSheet({ sheet, ...actions }: SheetActions & { sheet: SheetState }) {
  switch (sheet.type) {
    case 'add':
      return <AddSheet {...actions} />;
    case 'link':
      return <LinkSheet {...actions} />;
    case 'newFolder':
      return <NewFolderSheet {...actions} />;
    case 'folder':
      return <FolderSheet folder={sheet.folder} {...actions} />;
    case 'track':
      return <TrackSheet trackKey={sheet.key} {...actions} />;
    case 'share':
      return <ShareSheet trackKey={sheet.key} {...actions} />;
    case 'setup':
      return <SetupSheet provider={sheet.provider} {...actions} />;
  }
}

function AddSheet({ open, close, pickFiles }: SheetActions) {
  return (
    <Sheet title={t('add')} onClose={close}>
      <Option icon="file" label={t('addFiles')} hint={t('addFilesHint')} onClick={() => pickFiles('files')} />
      {canPickFolders && (
        <Option icon="folder" label={t('addFolder')} hint={t('addFolderHint')} onClick={() => pickFiles('folder')} />
      )}
      <Option icon="link" label={t('addLink')} hint={t('addLinkHint')} onClick={() => open({ type: 'link' })} />
    </Sheet>
  );
}

function TextForm({ label, placeholder, initial = '', button, note, busy, onSubmit }: {
  label: string;
  placeholder?: string;
  initial?: string;
  button: string;
  note?: (value: string) => string | undefined;
  busy?: boolean;
  onSubmit: (value: string) => void;
}) {
  const [value, setValue] = useState(initial);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  const hint = note?.(value);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (value.trim() && !busy) onSubmit(value.trim());
  };
  return (
    <form className="text-form" onSubmit={submit}>
      <input
        ref={input}
        aria-label={label}
        placeholder={placeholder ?? label}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoComplete="off"
        autoCorrect="off"
      />
      {hint && <p className="note">{hint}</p>}
      <button className="primary" disabled={!value.trim() || busy}>
        {busy ? <span className="spinner" /> : button}
      </button>
    </form>
  );
}

function LinkSheet({ close }: SheetActions) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (link: string) => {
    const provider = providerOfLink(link);
    if (provider && cloudStatus.get()[provider] !== 'on') {
      return setError(t('errLinkConnect', { p: providerName[provider] }));
    }
    setBusy(true);
    setError('');
    try {
      const song = await importLink(link);
      close();
      play(localKey(song.id));
    } catch (e) {
      setError(describeError(e));
      setBusy(false);
    }
  };
  return (
    <Sheet title={t('addLink')} subtitle={t('addLinkHint')} onClose={close}>
      <TextForm label={t('pasteLink')} button={t('openAndPlay')} busy={busy} onSubmit={submit} />
      {error && <p className="note error" role="alert">{error}</p>}
    </Sheet>
  );
}

function NewFolderSheet({ close }: SheetActions) {
  return (
    <Sheet title={t('newFolder')} onClose={close}>
      <TextForm
        label={t('folderName')}
        button={t('create')}
        onSubmit={(name) => {
          createFolder(name).catch(reportError);
          close();
        }}
      />
    </Sheet>
  );
}

function FolderSheet({ folder, close }: SheetActions & { folder: Folder }) {
  const songs = library.use((s) => s.songs);
  const [renaming, setRenaming] = useState(false);
  const count = songCount(songs.filter((s) => s.folderId === folder.id).length);
  return (
    <Sheet title={folder.name} subtitle={count} onClose={close}>
      {renaming ? (
        <TextForm
          label={t('folderName')}
          initial={folder.name}
          button={t('save')}
          note={(name) => {
            const other = folderNamed(name);
            return other && other.id !== folder.id ? t('renameMerges') : undefined;
          }}
          onSubmit={(name) => {
            renameFolder(folder.id, name).catch(reportError);
            close();
          }}
        />
      ) : (
        <>
          <Option icon="edit" label={t('rename')} onClick={() => setRenaming(true)} />
          <ConfirmOption
            label={t('deleteFolder')}
            confirm={t('deleteFolderConfirm', { n: count })}
            onConfirm={() => {
              deleteFolder(folder.id).catch(reportError);
              close();
            }}
          />
        </>
      )}
    </Sheet>
  );
}

const subtitleOf = (track: Track) => [track.artist, track.album].filter(Boolean).join(' · ');

function TrackSheet({ trackKey, open, close }: SheetActions & { trackKey: TrackKey }) {
  library.use((s) => s.songs);
  const folders = library.use((s) => s.folders);
  const [target, setTarget] = useState<'move' | 'copy' | null>(null);
  const track = findTrack(trackKey);
  if (!track?.song) return null;
  const { song } = track;

  if (target) {
    const choose = (folderId: string | null, name: string) => {
      const action = target === 'move' ? moveSong : copySong;
      action(song.id, folderId)
        .then(() => notify(t(target === 'move' ? 'movedTo' : 'copiedTo', { f: name })))
        .catch(reportError);
      close();
    };
    return (
      <Sheet title={t(target === 'move' ? 'moveTo' : 'copyTo')} subtitle={track.title} onClose={close}>
        {song.folderId && <Option icon="file" label={t('noFolder')} onClick={() => choose(null, t('noFolder'))} />}
        {[...folders]
          .filter((f) => f.id !== song.folderId)
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((f) => <Option key={f.id} icon="folder" label={f.name} onClick={() => choose(f.id, f.name)} />)}
        <TextForm
          label={t('newFolder')}
          button={t('create')}
          onSubmit={(name) => createFolder(name).then((f) => choose(f.id, f.name)).catch(reportError)}
        />
      </Sheet>
    );
  }
  return (
    <Sheet title={track.title} subtitle={subtitleOf(track)} onClose={close}>
      <Option
        icon="heart"
        label={t(track.fav ? 'removeFavorite' : 'addFavorite')}
        onClick={() => {
          toggleFavorite(trackKey).catch(reportError);
          close();
        }}
      />
      <Option icon="move" label={t('moveTo')} onClick={() => setTarget('move')} />
      <Option icon="copy" label={t('copyTo')} onClick={() => setTarget('copy')} />
      <Option icon="share" label={t('share')} onClick={() => open({ type: 'share', key: trackKey })} />
      <ConfirmOption
        label={t('delete')}
        confirm={t('confirmDelete')}
        onConfirm={() => {
          deleteSongs([song]).catch(reportError);
          close();
        }}
      />
    </Sheet>
  );
}

function ShareSheet({ trackKey, open, close }: SheetActions & { trackKey: TrackKey }) {
  library.use((s) => s.songs);
  const status = cloudStatus.use((s) => s);
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [copied, setCopied] = useState(false);
  const track = findTrack(trackKey);
  const song = track?.song;

  // Read ahead: the system share sheet opens only straight from a tap.
  useEffect(() => {
    if (!song || !navigator.canShare) return;
    getAudio(trackKey)
      .then((blob) => {
        const f = new File([blob], song.fileName, { type: blob.type });
        if (navigator.canShare({ files: [f] })) setFile(f);
      })
      .catch(() => {});
  }, [song?.fileId, trackKey]);

  if (!track) return null;
  const share = (data: ShareData) =>
    navigator.share(data).catch((e: DOMException) => e.name !== 'AbortError' && reportError(e));

  const makeLink = async (provider: Provider) => {
    if (status[provider] !== 'on') return startConnect(provider, open);
    setBusy(true);
    setError('');
    try {
      setLink(await createLink(track, provider));
    } catch (e) {
      setError(describeError(e));
    }
    setBusy(false);
  };

  const providers = track.item ? [track.item.provider] : (Object.keys(clouds) as Provider[]);
  return (
    <Sheet title={t('share')} subtitle={track.title} onClose={close}>
      {busy ? (
        <p className="busy" role="status"><span className="spinner" /> {t('uploading')}</p>
      ) : link ? (
        <>
          <p className="link-box">{link}</p>
          <div className="two">
            <button
              className="secondary"
              onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true)).catch(reportError)}
            >
              <Icon name={copied ? 'check' : 'copy'} size={18} /> {t(copied ? 'copied' : 'copyLink')}
            </button>
            {'share' in navigator && (
              <button className="primary" onClick={() => share({ title: track.title, url: link })}>
                <Icon name="send" size={18} /> {t('send')}
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          {file && (
            <Option icon="send" label={t('shareFile')} hint={t('shareFileHint')} onClick={() => share({ files: [file] })} />
          )}
          {providers.map((p) => (
            <Option
              key={p}
              icon="link"
              label={t('shareLinkVia', { p: providerName[p] })}
              hint={
                status[p] !== 'on'
                  ? t(status[p] === 'expired' ? 'expired' : 'notConnected')
                  : t(track.item || song?.remote?.provider === p ? 'shareReadyHint' : 'shareUploadHint')
              }
              onClick={() => void makeLink(p)}
            />
          ))}
          <p className="note">{t('sharePublic')}</p>
        </>
      )}
      {error && <p className="note error" role="alert">{error}</p>}
    </Sheet>
  );
}

/** Goes to the sign-in page, or asks for the app key first when none is set. */
export function startConnect(provider: Provider, open: SheetActions['open']) {
  if (getClientId(provider)) connect(provider).catch(reportError);
  else open({ type: 'setup', provider });
}

const consoles: Record<Provider, string> = {
  dropbox: 'https://www.dropbox.com/developers/apps',
  drive: 'https://console.cloud.google.com/apis/credentials',
};

function SetupSheet({ provider, close }: SheetActions & { provider: Provider }) {
  const p = providerName[provider];
  const [copied, setCopied] = useState(false);
  return (
    <Sheet title={t('setupTitle', { p })} onClose={close}>
      <p className="note">{t(provider === 'dropbox' ? 'setupDropbox' : 'setupDrive')}</p>
      <a className="link-box" href={consoles[provider]} target="_blank" rel="noreferrer">
        {provider === 'dropbox' ? 'Dropbox App Console' : 'Google Cloud Console'}
      </a>
      <button
        className="link-box"
        aria-label={`${t('setupAddress')}: ${redirectUri()}`}
        onClick={() => navigator.clipboard.writeText(redirectUri()).then(() => setCopied(true)).catch(reportError)}
      >
        <span>{redirectUri()}</span>
        <Icon name={copied ? 'check' : 'copy'} size={18} />
      </button>
      <TextForm
        label={provider === 'dropbox' ? 'App key' : 'Client ID'}
        initial={getClientId(provider)}
        button={t('setupContinue')}
        onSubmit={(id) => {
          setClientId(provider, id);
          connect(provider).catch(reportError);
        }}
      />
    </Sheet>
  );
}
