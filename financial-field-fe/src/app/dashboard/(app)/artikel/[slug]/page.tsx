import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { getArticleBySlug } from '@/lib/content/articles';
import { env } from '@/lib/env';

import { ArticleDetailView } from '@/features/dashboard/ArticleDetailView';
import { roleOf } from '@/features/dashboard/roles';

type Props = {
	params: Promise<{ slug: string }>;
	searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { slug } = await params;
	const article = await getArticleBySlug(slug);
	return { title: article ? article.title : 'Artikel' };
}

export default async function DashboardArticle({ params, searchParams }: Props) {
	const [{ slug }, query] = await Promise.all([params, searchParams]);
	const article = await getArticleBySlug(slug);
	if (!article) {
		notFound();
	}
	const role = roleOf(Array.isArray(query.peran) ? query.peran[0] : query.peran);
	return <ArticleDetailView article={article} role={role.key} siteOrigin={env.siteUrl} />;
}
