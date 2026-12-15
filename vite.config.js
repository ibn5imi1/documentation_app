import { defineConfig } from 'vite';

export default defineConfig({
  root: 'src',
  base: './', // مهم حتى تعمل المسارات عند فتح الملفات من داخل Electron
  server: { port: 5173, strictPort: true },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
});
