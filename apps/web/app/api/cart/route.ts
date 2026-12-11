import { mutate, privateRead } from '../../../server/facade';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET() { return privateRead('cart'); }
export async function POST(request: Request) { return mutate(request, 'cart'); }
