import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2022',
    rollupOptions: {
      input: {
        main: 'src/main.ts'
      }
    }
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
});
