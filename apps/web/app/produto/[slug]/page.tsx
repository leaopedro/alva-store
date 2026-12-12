import { notFound } from 'next/navigation';
import { ProductDetail } from '../../../features/product/product-detail';
import { readProduct } from '../../../server/product';
import { ProductUnavailable } from '../../../features/product/product-unavailable';

export const dynamic = 'force-dynamic';
export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const product = await readProduct((await params).slug);
  if (product.kind === 'not-found') notFound();
  if (product.kind === 'unavailable') return <ProductUnavailable/>;
  return <ProductDetail product={product.product}/>;
}
