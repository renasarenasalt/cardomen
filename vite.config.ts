import { defineConfig } from 'vite';
export default defineConfig({
  clearScreen: false,
  server: { port: 1420, strictPort: true },
  build: { target: 'es2022', rollupOptions: { input: { main: 'index.html', mini: 'mini.html' } } },
  // Found only when the worker starts, this made the app reload in the middle of the first background removal.
  optimizeDeps: { include: ['onnxruntime-web/webgpu'] },
});
