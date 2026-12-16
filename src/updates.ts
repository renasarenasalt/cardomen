/** Looks for a newer release, downloads it, and installs it when the person says so. */
export type Release = {
  version: string;
  download: (progress: (done: number, total: number) => void) => Promise<void>;
  install: () => Promise<void>;
};
export type Source = { check: () => Promise<Release | null>; relaunch: () => Promise<void> };
export type Status = 'idle' | 'checking' | 'current' | 'available' | 'downloading' | 'ready' | 'installing' | 'error';
export type UpdateState = { status: Status; next?: string; percent: number; error?: string };

type Options = {
  auto: () => boolean;
  setAuto: (on: boolean) => void;
  /** Runs before installing: the installer closes the app. */
  before: () => Promise<void>;
  changed: (state: UpdateState) => void;
};

export function createUpdates(source: Source, options: Options) {
  let state: UpdateState = { status: 'idle', percent: 0 };
  let found: Release | null = null;
  const set = (next: Partial<UpdateState>) => { state = { ...state, error: undefined, ...next }; options.changed(state); };
  const fail = (error: unknown) => set({ status: 'error', error: error instanceof Error ? error.message : String(error) });
  const busy = () => ['checking', 'downloading', 'ready', 'installing'].includes(state.status);

  async function download() {
    if (!found || busy()) return;
    set({ status: 'downloading', percent: 0 });
    try {
      await found.download((done, total) => {
        const percent = total ? Math.floor(done / total * 100) : 0;
        if (percent !== state.percent) set({ percent });
      });
      set({ status: 'ready', percent: 100 });
    } catch (error) { fail(error); }
  }

  return {
    state: () => state,
    auto: options.auto,
    setAuto(on: boolean) {
      options.setAuto(on);
      options.changed(state);
      if (on && state.status === 'available') void download();
    },
    async check() {
      if (busy()) return;
      set({ status: 'checking' });
      try {
        found = await source.check();
        if (!found) return set({ status: 'current', next: undefined });
        set({ status: 'available', next: found.version });
      } catch (error) { return fail(error); }
      if (options.auto()) await download();
    },
    download,
    async install() {
      if (!found || state.status !== 'ready') return;
      set({ status: 'installing' });
      try {
        await options.before();
        await found.install();
        await source.relaunch();
      } catch (error) { fail(error); }
    },
  };
}
export type Updates = ReturnType<typeof createUpdates>;
