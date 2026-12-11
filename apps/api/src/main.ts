import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { selectCommerceAdapter } from './commerce/select-adapter.js';
const config = loadConfig(process.env);
const adapter = selectCommerceAdapter(config, process.env.ALVA_FIXTURE_SCENARIO);
const app = buildApp(config, adapter);
let stopping = false;
async function shutdown() { if (stopping) return; stopping = true; await app.close(); }
process.once('SIGTERM', () => { void shutdown(); });
process.once('SIGINT', () => { void shutdown(); });
await app.listen({ port: config.PORT, host: '::' });
console.info('ALVA API listening.');
