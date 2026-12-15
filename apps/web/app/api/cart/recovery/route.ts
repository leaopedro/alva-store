import { mutate } from '../../../../server/facade';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  return mutate(request, 'recoverCart');
}
