import { describe, expect, it } from 'vitest';
import { addEntry, emptyLibrary, emptyTrash, removeEntries, removeFolder, removeNote, renameFolder, restoreItem, saveNote, trashCanvas } from '../src/library';

const file = (name: string) => ({ kind: 'file' as const, name });

describe('the trash', () => {
  it('keeps what was removed and gives it back', () => {
    let l = addEntry(emptyLibrary(), file('a.png'), 'a');
    l = addEntry(l, file('b.png'), 'b');
    l = removeEntries(l, ['a.png'], null);
    expect(l.entries.map(e => e.title)).toEqual(['b']);
    expect(l.trash).toHaveLength(1);
    l = restoreItem(l, l.trash[0].id);
    expect(l.entries.map(e => e.title).sort()).toEqual(['a', 'b']);
    expect(l.trash).toHaveLength(0);
  });

  it('sends a restored thing to General when its folder is gone', () => {
    let l = { ...emptyLibrary(), folders: ['General', 'Viajes'], selected: 'Viajes' };
    l = addEntry(l, file('a.png'), 'a');
    l = removeEntries(l, ['a.png'], null);
    l = removeFolder({ ...l, folders: ['General', 'Viajes'] }, 'Viajes');
    l = restoreItem(l, l.trash[0].id);
    expect(l.entries[0].folder).toBe('General');
  });

  it('keeps notes, and does not duplicate a picture put back twice', () => {
    let l = saveNote(emptyLibrary(), { id: 'n', title: 't', text: 'x', folder: 'General' });
    l = removeNote(l, 'n');
    expect(l.notes).toHaveLength(0);
    l = restoreItem(l, l.trash[0].id);
    expect(l.notes[0].title).toBe('t');
    const once = addEntry(emptyLibrary(), file('a.png'));
    const gone = removeEntries(once, ['a.png'], null);
    const again = restoreItem({ ...gone, entries: once.entries }, gone.trash[0].id);
    expect(again.entries).toHaveLength(1);
  });

  it('survives renaming and removing folders, and empties on request', () => {
    let l = trashCanvas({ ...emptyLibrary(), folders: ['General', 'X'] }, { id: 'c', name: 'Lienzo' });
    l = renameFolder(l, 'X', 'Y');
    expect(l.trash).toHaveLength(1);
    expect(emptyTrash(l, [l.trash[0].id]).trash).toHaveLength(0);
    expect(emptyTrash(l).trash).toHaveLength(0);
  });
});
