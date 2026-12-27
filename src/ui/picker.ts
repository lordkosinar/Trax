import { createStore } from '../store';

export type PickKind = 'files' | 'folder';

/** Set from opening the Files picker until iOS hands the files over, which can take long after the picker closes. */
export const picker = createStore<{ waiting: PickKind | null }>({ waiting: null });

/**
 * Opens the Files picker. After a folder is picked, iOS first copies all of it (and downloads it from iCloud)
 * without telling the page, and ignores further pickers meanwhile. Clicking the same input again in that time makes
 * WebKit throw the picked folder away, so every pick gets an input of its own, which stays until it has an answer.
 */
export function pickFiles({ kind, accept, onFiles, onCancel }: {
  kind: PickKind;
  accept?: string;
  onFiles: (files: File[]) => void;
  onCancel: () => void;
}) {
  const input = document.createElement('input');
  input.type = 'file';
  input.multiple = true;
  input.hidden = true;
  if (kind === 'folder') input.webkitdirectory = true;
  if (accept) input.accept = accept;
  const finish = (answer: () => void) => () => {
    picker.set({ waiting: null });
    input.remove();
    answer();
  };
  input.addEventListener('change', finish(() => onFiles([...(input.files ?? [])])));
  input.addEventListener('cancel', finish(onCancel));
  document.body.append(input);
  picker.set({ waiting: kind });
  input.click();
}
