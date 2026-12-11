import { notFound } from 'next/navigation';
import { ProductDetail } from '../../../features/product/product-detail';
import { readProduct } from '../../../server/product';

export const dynamic = 'force-dynamic';
export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const product = await readProduct((await params).slug);
  if (!product) notFound();
  return <ProductDetail product={product}/>;
}
