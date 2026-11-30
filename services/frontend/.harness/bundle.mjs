import { build } from 'vite';

await build({
  configFile: false,
  logLevel: 'error',
  build: {
    lib: { entry: '.harness/render-harness.tsx', formats: ['es'], fileName: 'render-harness' },
    outDir: '.harness/dist',
    rollupOptions: { external: ['react', 'react-dom', 'react-dom/server', 'react-router'] },
    minify: false,
  },
});
console.log('bundled');
