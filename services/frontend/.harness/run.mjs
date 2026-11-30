import { createRequire } from 'node:module';
// CJS-модули бандла (react-dom/server.node) зовут require('react') — даём им его.
globalThis.require = createRequire(import.meta.url);
await import('./dist/render-harness.mjs');
