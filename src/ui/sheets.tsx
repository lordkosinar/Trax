import { useEffect, useRef, useState, type FormEvent } from 'react';
import { songCount, t } from '../i18n';
import {
  copySong, createFolder, deleteFolder, deleteSongs, folderNamed, getAudio, groupAsAlbum, library, moveSongs, renameFolder,
  toggleFavorite,
} from '../library';
import type { Folder, Song } from '../types';
import { notify, reportError } from './feedback';
import type { PickKind } from './picker';
import { ConfirmOption, Option, Sheet } from './Sheet';

export type SheetState =
  | { type: 'add' }
  | { type: 'waiting'; kind: PickKind }
  | { type: 'newFolder' }
  | { type: 'folder'; folder: Folder }
  | { type: 'album'; name: string; songs: Song[] }
  | { type: 'song'; id: string }
  | { type: 'share'; id: string };

export interface SheetActions {
  open: (sheet: SheetState) => void;
  close: () => void;
  pickFiles: (kind: PickKind) => void;
}

/** iOS can pick whole folders since version 18.4. */
const canPickFolders = 'webkitdirectory' in HTMLInputElement.prototype;

export function CurrentSheet({ sheet, ...actions }: SheetActions & { sheet: SheetState }) {
  const songs = library.use((s) => s.songs);
  if (sheet.type === 'add') return <AddSheet {...actions} />;
  if (sheet.type === 'waiting') return <WaitingSheet kind={sheet.kind} {...actions} />;
  if (sheet.type === 'newFolder') return <NewFolderSheet {...actions} />;
  if (sheet.type === 'folder') return <FolderSheet folder={sheet.folder} {...actions} />;
  if (sheet.type === 'album') return <AlbumSheet name={sheet.name} songs={sheet.songs} {...actions} />;
  const song = songs.find((s) => s.id === sheet.id);
  if (!song) return null;
  return sheet.type === 'song' ? <SongSheet song={song} {...actions} /> : <ShareSheet song={song} {...actions} />;
}

function AddSheet({ close, pickFiles }: SheetActions) {
  return (
    <Sheet title={t('add')} subtitle={t('addHint')} onClose={close}>
      <Option
        icon="folder"
        label={t('addFolder')}
        hint={t(canPickFolders ? 'addFolderHint' : 'addFolderOld')}
        disabled={!canPickFolders}
        onClick={() => pickFiles('folder')}
      />
      <Option icon="file" label={t('addSong')} hint={t('addSongHint')} onClick={() => pickFiles('files')} />
      {canPickFolders && <p className="note">{t('addFolderDrive')}</p>}
    </Sheet>
  );
}

/** Seen once the Files picker closes, while iOS is still preparing what was picked. */
function WaitingSheet({ kind, close, pickFiles }: SheetActions & { kind: PickKind }) {
  return (
    <Sheet title={t('waiting')} subtitle={t('waitingText')} onClose={close}>
      <div className="progress" />
      <Option icon="folder" label={t('pickAgain')} hint={t('pickAgainHint')} onClick={() => pickFiles(kind)} />
    </Sheet>
  );
}

/** Songs picked one by one that turn out to be an album. */
function AlbumSheet({ name, songs, close }: SheetActions & { name: string; songs: Song[] }) {
  const group = async () => {
    close();
    const folder = await groupAsAlbum(name, songs.map((s) => s.id));
    notify(t('movedTo', { f: folder.name }));
  };
  return (
    <Sheet title={t('albumTitle')} subtitle={t('albumText', { n: songCount(songs.length), a: name })} onClose={close}>
      <Option icon="folderPlus" label={t('albumYes', { a: name })} onClick={() => group().catch(reportError)} />
      <Option icon="file" label={t('albumNo')} onClick={close} />
    </Sheet>
  );
}

function TextForm({ label, initial = '', button, note, onSubmit }: {
  label: string;
  initial?: string;
  button: string;
  note?: (value: string) => string | undefined;
  onSubmit: (value: string) => void;
}) {
  const [value, setValue] = useState(initial);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  const hint = note?.(value);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (value.trim()) onSubmit(value.trim());
  };
  return (
    <form className="text-form" onSubmit={submit}>
      <input
        ref={input}
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoComplete="off"
        autoCorrect="off"
      />
      {hint && <p className="note">{hint}</p>}
      <button className="primary" disabled={!value.trim()}>
        {button}
      </button>
    </form>
  );
}

function NewFolderSheet({ close }: SheetActions) {
  return (
    <Sheet title={t('newFolder')} onClose={close}>
      <TextForm
        label={t('folderName')}
        button={t('create')}
        note={(name) => (folderNamed(name) ? t('albumExists') : undefined)}
        onSubmit={(name) => {
          if (folderNamed(name)) return;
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

function SongSheet({ song, open, close }: SheetActions & { song: Song }) {
  const folders = library.use((s) => s.folders);
  const [target, setTarget] = useState<'move' | 'copy' | null>(null);

  if (target) {
    const choose = (folderId: string | null, name = '') => {
      const message = folderId
        ? t(target === 'move' ? 'movedTo' : 'copiedTo', { f: name })
        : t(target === 'move' ? 'movedOut' : 'copiedOut');
      (target === 'move' ? moveSongs([song.id], folderId) : copySong(song.id, folderId))
        .then(() => notify(message))
        .catch(reportError);
      close();
    };
    return (
      <Sheet title={t(target === 'move' ? 'moveTo' : 'copyTo')} subtitle={song.title} onClose={close}>
        {song.folderId && <Option icon="file" label={t('noFolder')} onClick={() => choose(null)} />}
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
    <Sheet title={song.title} subtitle={[song.artist, song.album].filter(Boolean).join(' · ')} onClose={close}>
      <Option
        icon="heart"
        label={t(song.fav ? 'removeFavorite' : 'addFavorite')}
        onClick={() => {
          toggleFavorite(song).catch(reportError);
          close();
        }}
      />
      <Option icon="move" label={t('moveTo')} onClick={() => setTarget('move')} />
      <Option icon="copy" label={t('copyTo')} onClick={() => setTarget('copy')} />
      <Option icon="share" label={t('share')} onClick={() => open({ type: 'share', id: song.id })} />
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

function ShareSheet({ song, close }: SheetActions & { song: Song }) {
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  // Read ahead: the system share sheet opens only straight from a tap.
  useEffect(() => {
    getAudio(song.id)
      .then((blob) => {
        const f = new File([blob], song.fileName, { type: blob.type });
        if (navigator.canShare?.({ files: [f] })) setFile(f);
        else setFailed(true);
      })
      .catch(() => setFailed(true));
  }, [song.id, song.fileName]);
  const share = () =>
    navigator
      .share({ files: [file!] })
      .then(close)
      .catch((e: DOMException) => e.name !== 'AbortError' && reportError(e));
  return (
    <Sheet title={t('share')} subtitle={song.title} onClose={close}>
      <Option icon="send" label={t('shareFile')} hint={t('shareFileHint')} disabled={!file} onClick={share} />
      {failed && <p className="note error" role="alert">{t('shareFailed')}</p>}
    </Sheet>
  );
}
