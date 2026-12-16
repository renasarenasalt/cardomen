/** Cuts the background off a picture, away from the interface so the app never freezes. */
import * as ort from 'onnxruntime-web/webgpu';
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url';
import { SIDE, toInput, toMask } from './bg-mask';

ort.env.wasm.wasmPaths = { wasm };
ort.env.wasm.numThreads = 1;

export type Request = { id: number; picture: Blob; model?: ArrayBuffer };
export type Reply = { id: number; blob?: Blob; device?: 'gpu' | 'cpu'; error?: string };

let model: Uint8Array | null = null;
let session: ort.InferenceSession | null = null;
let device: 'gpu' | 'cpu' = 'gpu' in navigator ? 'gpu' : 'cpu';

async function infer(input: Float32Array): Promise<Float32Array> {
  for (;;) {
    try {
      session ??= await ort.InferenceSession.create(model!, { executionProviders: [device === 'gpu' ? 'webgpu' : 'wasm'] });
      const out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, SIDE, SIDE]) });
      return (await out[session.outputNames[0]].getData()) as Float32Array;
    } catch (error) {
      // A graphics card that cannot run it should not stop the cut: the processor can, slower.
      if (device === 'cpu') throw error;
      console.warn('background removal on the GPU failed, using the processor', error);
      await session?.release().catch(() => {});
      session = null;
      device = 'cpu';
    }
  }
}

async function cut(picture: Blob): Promise<Blob> {
  const full = await createImageBitmap(picture);
  const small = new OffscreenCanvas(SIDE, SIDE);
  const g = small.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(full, 0, 0, SIDE, SIDE);
  const mask = toMask(await infer(toInput(g.getImageData(0, 0, SIDE, SIDE).data)));
  g.clearRect(0, 0, SIDE, SIDE);
  g.putImageData(new ImageData(mask, SIDE, SIDE), 0, 0);
  // The original keeps its size; the mask stretches over it and only lets the subject through.
  const out = new OffscreenCanvas(full.width, full.height);
  const o = out.getContext('2d')!;
  o.drawImage(full, 0, 0);
  o.globalCompositeOperation = 'destination-in';
  o.imageSmoothingQuality = 'high';
  o.drawImage(small, 0, 0, full.width, full.height);
  full.close();
  return out.convertToBlob({ type: 'image/png' });
}

let queue: Promise<unknown> = Promise.resolve();
onmessage = (event: MessageEvent<Request>) => {
  const { id, picture } = event.data;
  if (event.data.model) model = new Uint8Array(event.data.model);
  queue = queue.then(async () => {
    try {
      postMessage({ id, blob: await cut(picture), device } satisfies Reply);
    } catch (error) {
      postMessage({ id, error: String(error) } satisfies Reply);
    }
  });
};
