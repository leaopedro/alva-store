import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
const mode = process.argv[2];
if (!['dev', 'preview'].includes(mode)) throw new Error('Choose dev or preview.');
const env = { ...process.env, ALVA_DEPLOYMENT_ENV: 'local', ALVA_COMMERCE_MODE: 'fixture', ALVA_PUBLIC_ORIGIN: 'http://127.0.0.1:3100', ALVA_API_URL: 'http://127.0.0.1:4100', ALVA_SERVICE_READ_TOKEN: randomBytes(32).toString('hex'), ALVA_SERVICE_OPERATIONS_TOKEN: randomBytes(32).toString('hex'), PORT: '4100', NEXT_TELEMETRY_DISABLED: '1' };
// Credentials exist only in child environments and are never written or logged.
const children = [];
let stopping = false;
const stop = (signal = 'SIGTERM') => { if (stopping) return; stopping = true; for (const child of children) if (child.exitCode === null) child.kill(signal); };
for (const [name, command] of [['@alva/api', mode === 'dev' ? 'dev' : 'start'], ['@alva/web', mode === 'dev' ? 'dev' : 'start']]) {
 const child = spawn('pnpm', ['--filter', name, command], { env, stdio: 'inherit' }); children.push(child);
 child.on('error', () => { console.error('Local runtime could not start.'); process.exitCode = 1; stop(); });
 child.on('exit', code => { if (!stopping) { process.exitCode = code ?? 1; stop(); } });
}
process.once('SIGINT', () => stop('SIGINT'));
process.once('SIGTERM', () => stop());
