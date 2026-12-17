import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  root: 'src',
  base: './', // مهم حتى تعمل المسارات عند فتح الملفات من داخل Electron
  server: { port: 5173, strictPort: true },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      // صفحتان: التطبيق الرئيسي وشاشة الانطلاق
      input: {
        main: resolve(import.meta.dirname, 'src/index.html'),
        splash: resolve(import.meta.dirname, 'src/splash.html'),
      },
    },
  },
});
