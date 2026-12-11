import { privateRead } from '../../../../server/facade';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET() { return privateRead('continuation'); }
