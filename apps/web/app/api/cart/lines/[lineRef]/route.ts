import { mutate } from '../../../../../server/facade';
export const runtime = 'nodejs';
export async function PUT(request: Request, { params }: { params: Promise<{ lineRef: string }> }) { return mutate(request, 'quantity', (await params).lineRef); }
