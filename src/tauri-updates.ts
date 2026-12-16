/** The real updater: GitHub releases, checked and verified by Tauri. */
import { relaunch } from '@tauri-apps/plugin-process';
import { check } from '@tauri-apps/plugin-updater';
import type { Source } from './updates';

export const tauriSource: Source = {
  relaunch,
  async check() {
    const update = await check();
    if (!update) return null;
    return {
      version: update.version,
      install: () => update.install(),
      async download(progress) {
        let done = 0, total = 0;
        await update.download(event => {
          if (event.event === 'Started') total = event.data.contentLength ?? 0;
          else if (event.event === 'Progress') progress(done += event.data.chunkLength, total);
        });
      },
    };
  },
};
