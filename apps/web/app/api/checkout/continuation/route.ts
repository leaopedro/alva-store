import { readContinuation } from '../../../../server/facade';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) { return readContinuation(request); }
