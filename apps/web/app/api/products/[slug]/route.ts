import { product } from '../../../../server/facade';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) { return product(request, (await params).slug); }
