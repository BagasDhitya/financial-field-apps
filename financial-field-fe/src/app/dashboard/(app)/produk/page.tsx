import type { Metadata } from 'next';

import { getAllProducts, getProviders } from '@/lib/content/comparison';

import { CatalogueView } from '@/features/dashboard/CatalogueView';

export const metadata: Metadata = { title: 'Katalog produk' };

export default async function DashboardCatalogue() {
	const [products, providers] = await Promise.all([getAllProducts(), getProviders()]);
	return <CatalogueView products={products} providerCount={providers.length} />;
}
