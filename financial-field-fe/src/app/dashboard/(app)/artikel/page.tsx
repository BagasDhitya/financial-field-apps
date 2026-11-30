import type { Metadata } from 'next';

import { getAllArticleSummaries } from '@/lib/content/articles';
import { getCategoryTree } from '@/lib/content/categories';

import { ArticlesView } from '@/features/dashboard/ArticlesView';
import { parseArticleFilters } from '@/features/dashboard/select';

export const metadata: Metadata = { title: 'Artikel' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function DashboardArticles({ searchParams }: Props) {
	const [articles, categories, params] = await Promise.all([
		getAllArticleSummaries(),
		getCategoryTree(),
		searchParams,
	]);
	return (
		<ArticlesView
			articles={articles}
			categories={categories}
			filters={parseArticleFilters(params)}
		/>
	);
}
