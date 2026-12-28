import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1500, rollupOptions: { input: ['index.html', 'credits.html'], output: { manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined) } } }, server: { port: 5188, strictPort: true } });
