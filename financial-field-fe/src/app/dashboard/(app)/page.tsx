import type { Metadata } from 'next';

import { getAllArticleSummaries } from '@/lib/content/articles';
import { getWriterProfiles } from '@/lib/content/authors';
import { getCategoryTree } from '@/lib/content/categories';
import { getAllProducts, getProviders } from '@/lib/content/comparison';

import { OverviewView } from '@/features/dashboard/OverviewView';

export const metadata: Metadata = { title: 'Ringkasan' };

export default async function DashboardHome() {
	const [articles, categories, products, providers, writers] = await Promise.all([
		getAllArticleSummaries(),
		getCategoryTree(),
		getAllProducts(),
		getProviders(),
		getWriterProfiles(),
	]);
	return (
		<OverviewView
			articles={articles}
			categories={categories}
			products={products}
			providerCount={providers.length}
			writerCount={writers.length}
		/>
	);
}
