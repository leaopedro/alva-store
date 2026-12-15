import { mutate, readCart } from '../../../server/facade';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) { return readCart(request); }
export async function POST(request: Request) { return mutate(request, 'cart'); }
