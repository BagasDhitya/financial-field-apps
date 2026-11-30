import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { getProduct } from '@/lib/content/comparison';

import { ProductDetailView } from '@/features/dashboard/CatalogueView';

type Props = { params: Promise<{ slug: string }> };

/** Empty list = render each product on first request, then cache it (ISR). */
export function generateStaticParams() {
	return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { slug } = await params;
	const product = await getProduct(slug);
	return { title: product ? product.title : 'Produk' };
}

export default async function DashboardProduct({ params }: Props) {
	const { slug } = await params;
	const product = await getProduct(slug);
	if (!product) {
		notFound();
	}
	return <ProductDetailView product={product} />;
}
