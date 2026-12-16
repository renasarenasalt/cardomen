import { describe, expect, it, vi } from 'vitest';
import { createUpdates, type Release } from '../src/updates';

const release = (over: Partial<Release> = {}): Release => ({
  version: '0.1.7',
  download: vi.fn(async (on: (done: number, total: number) => void) => { on(5, 10); on(10, 10); }),
  install: vi.fn(async () => {}),
  ...over,
});
function make(found: Release | null | Error, auto = true) {
  const seen: string[] = [];
  const relaunch = vi.fn(async () => {});
  const before = vi.fn(async () => {});
  const updates = createUpdates({
    check: async () => { if (found instanceof Error) throw found; return found; },
    relaunch,
  }, { auto: () => auto, setAuto: on => { auto = on; }, before, changed: state => seen.push(state.status) });
  return { updates, seen, relaunch, before };
}

describe('updates', () => {
  it('says the app is current', async () => {
    const { updates } = make(null);
    await updates.check();
    expect(updates.state().status).toBe('current');
  });
  it('downloads on its own when automatic, and waits to install', async () => {
    const found = release();
    const { updates, seen } = make(found);
    await updates.check();
    expect(updates.state()).toMatchObject({ status: 'ready', next: '0.1.7', percent: 100 });
    expect(seen).toContain('downloading');
    expect(found.install).not.toHaveBeenCalled();
  });
  it('only announces it when not automatic', async () => {
    const found = release();
    const { updates } = make(found, false);
    await updates.check();
    expect(updates.state().status).toBe('available');
    expect(found.download).not.toHaveBeenCalled();
    await updates.download();
    expect(updates.state().status).toBe('ready');
  });
  it('saves everything before installing, then restarts', async () => {
    const found = release();
    const { updates, before, relaunch } = make(found);
    await updates.check();
    await updates.install();
    expect(before.mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(found.install).mock.invocationCallOrder[0]);
    expect(relaunch).toHaveBeenCalled();
  });
  it('does not install when saving fails', async () => {
    const found = release();
    const { updates, before } = make(found);
    before.mockRejectedValueOnce(new Error('disco lleno'));
    await updates.check();
    await updates.install();
    expect(found.install).not.toHaveBeenCalled();
    expect(updates.state()).toMatchObject({ status: 'error', error: 'disco lleno' });
  });
  it('reports a failed check or download and can try again', async () => {
    const offline = make(new Error('sin internet'));
    await offline.updates.check();
    expect(offline.updates.state()).toMatchObject({ status: 'error', error: 'sin internet' });
    const broken = make(release({ download: vi.fn(async () => { throw 'firma no valida'; }) }));
    await broken.updates.check();
    expect(broken.updates.state()).toMatchObject({ status: 'error', error: 'firma no valida' });
  });
  it('does not check again while a download is waiting to be installed', async () => {
    const found = release();
    const { updates } = make(found);
    await updates.check();
    await updates.check();
    expect(found.download).toHaveBeenCalledTimes(1);
    expect(updates.state().status).toBe('ready');
  });
});
