/** Background removal: fetches the model once, keeps a worker warm and lets it go when unused. */
import type { Reply } from './bg-worker';
import { desktop } from './store';

const IDLE = 5 * 60_000;
let worker: Worker | null = null;
let idle: ReturnType<typeof setTimeout>;
let next = 0;
let loading: Promise<ArrayBuffer> | null = null;
let delivered = false;
const waiting = new Map<number, { done: (r: Reply) => void; fail: (e: Error) => void }>();

async function readModel(progress: (percent: number) => void): Promise<ArrayBuffer> {
  if (desktop) {
    const { invoke, Channel } = await import('@tauri-apps/api/core');
    const onProgress = new Channel<number>();
    onProgress.onmessage = progress;
    return invoke<ArrayBuffer>('bg_model', { onProgress });
  }
  const response = await fetch('models/isnet-general-use.onnx');
  if (!response.ok || response.headers.get('content-type')?.includes('html')) throw new Error('quitar el fondo solo funciona en la app de escritorio');
  return response.arrayBuffer();
}

function stop(reason?: string) {
  worker?.terminate();
  worker = null;
  delivered = false;
  if (reason) waiting.forEach(w => w.fail(new Error(reason)));
  waiting.clear();
}

/** On Linux the web engine (WebKitGTK) cannot load the model: it takes all the memory and dies. macOS is untested, so it is off too. */
const unsupported = desktop && /Linux|Macintosh/.test(navigator.userAgent);
/** The cut-out tool is only offered where it works. */
export const canRemoveBackground = !unsupported;

export async function removeBackground(picture: Blob, progress: (percent: number) => void): Promise<{ blob: Blob; device: 'gpu' | 'cpu' }> {
  if (unsupported) throw new Error('todavia no funciona en Linux');
  clearTimeout(idle);
  if (!worker) {
    worker = new Worker(new URL('./bg-worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<Reply>) => {
      waiting.get(event.data.id)?.done(event.data);
      waiting.delete(event.data.id);
    };
    worker.onerror = event => stop(event.message || 'el recorte se detuvo');
  }
  let model: ArrayBuffer | undefined;
  if (!delivered) {
    loading ??= readModel(progress).finally(() => (loading = null));
    const bytes = await loading;
    if (!delivered) { model = bytes; delivered = true; }
  }
  if (!worker) throw new Error('el recorte se detuvo');
  const id = ++next;
  const reply = await new Promise<Reply>((done, fail) => {
    waiting.set(id, { done, fail });
    worker!.postMessage({ id, picture, model }, model ? [model] : []);
  });
  if (!waiting.size) idle = setTimeout(() => stop(), IDLE);
  if (!reply.blob) { stop(); throw new Error(reply.error ?? 'no se pudo recortar'); }
  return { blob: reply.blob, device: reply.device! };
}
