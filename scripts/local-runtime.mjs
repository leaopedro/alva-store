import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const mode = process.argv[2];
if (!['dev', 'preview'].includes(mode)) throw new Error('Choose dev or preview.');
const root = fileURLToPath(new URL('../', import.meta.url));
const contracts = fileURLToPath(new URL('../packages/contracts/', import.meta.url));
const api = fileURLToPath(new URL('../apps/api/', import.meta.url));
const web = fileURLToPath(new URL('../apps/web/', import.meta.url));
const resolveRoot = createRequire(new URL('../package.json', import.meta.url));
const resolveApi = createRequire(new URL('../apps/api/package.json', import.meta.url));
const resolveWeb = createRequire(new URL('../apps/web/package.json', import.meta.url));
const env = { ...process.env, ALVA_DEPLOYMENT_ENV: 'local', ALVA_COMMERCE_MODE: 'fixture', ALVA_PUBLIC_ORIGIN: 'http://127.0.0.1:3100', ALVA_API_URL: 'http://127.0.0.1:4100', ALVA_SERVICE_READ_TOKEN: randomBytes(32).toString('hex'), ALVA_SERVICE_OPERATIONS_TOKEN: randomBytes(32).toString('hex'), PORT: '4100', NEXT_TELEMETRY_DISABLED: '1' };
delete env.ALVA_CART_COOKIE_KEY;
delete env.ALVA_CART_REVIEW_KEY;
const apiEnv = { ...env, ALVA_CART_COOKIE_KEY: randomBytes(32).toString('hex'), ALVA_CART_REVIEW_KEY: randomBytes(32).toString('hex') };
// Credentials exist only in child environments and are never written or logged.
const children = new Set();
let stopping = false;
function stop(signal = 'SIGTERM') {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill(signal);
  const drain = setTimeout(() => { for (const child of children) child.kill('SIGKILL'); }, 5000);
  drain.unref();
}
function start(args, cwd = root, continuous = true, childEnv = env) {
  // Direct Node children stay in the caller's process group so Playwright can
  // terminate the whole preview. Nested package runners can orphan services.
  const child = spawn(process.execPath, args, { cwd, env: childEnv, stdio: 'inherit' });
  children.add(child);
  child.on('error', () => { console.error('Local runtime could not start.'); process.exitCode = 1; stop(); });
  child.on('exit', code => {
    children.delete(child);
    if (continuous && !stopping) { process.exitCode = code || 1; stop(); }
  });
  return child;
}
process.once('SIGINT', () => stop('SIGINT'));
process.once('SIGTERM', () => stop());
if (mode === 'dev') {
  // Runtime exports point to dist: establish it before either consumer starts.
  const compiler = resolveRoot.resolve('typescript/bin/tsc');
  const build = start([compiler, '-p', 'tsconfig.json'], contracts, false);
  const code = await new Promise(resolve => { build.once('exit', resolve); build.once('error', () => resolve(1)); });
  if (code !== 0 && !stopping) { process.exitCode = 1; stop(); }
  if (!stopping) start([compiler, '-p', 'tsconfig.json', '--watch', '--preserveWatchOutput'], contracts);
}
if (!stopping) {
  start(mode === 'dev'
    ? [resolveApi.resolve('tsx/cli'), 'watch', '--include', `${contracts}dist/**/*.js`, 'src/main.ts']
    : ['dist/main.js'], api, true, apiEnv);
  start([resolveWeb.resolve('next/dist/bin/next'), mode === 'dev' ? 'dev' : 'start', '--hostname', '127.0.0.1', '--port', '3100'], web);
}
