import Link from 'next/link';

import { formatDateWib } from '@/lib/format';
import { routes } from '@/lib/routes';
import type { ArticleSummary, CategoryNode } from '@/types';

import styles from './Dashboard.module.css';
import { PageHead } from './parts';
import {
	ARTICLE_TYPE_LABELS,
	filterArticles,
	pageOf,
	STATUS_LABELS,
	statusOf,
	type ArticleFilters,
} from './select';

export type ArticlesViewProps = {
	articles: ArticleSummary[];
	categories: CategoryNode[];
	filters: ArticleFilters;
};

function query(filters: ArticleFilters, change: Partial<ArticleFilters>) {
	const next = { ...filters, page: 1, ...change };
	return {
		status: next.status ?? undefined,
		kategori: next.category ?? undefined,
		tipe: next.type ?? undefined,
		halaman: next.page > 1 ? String(next.page) : undefined,
	};
}

/**
 * Artikel (ADR-0027): every article in a table, filtered by status, topic and
 * type through the URL, 10 per page. Read only; editing happens in Strapi.
 */
export function ArticlesView({ articles, categories, filters }: ArticlesViewProps) {
	const result = pageOf(filterArticles(articles, filters), filters.page);
	const statusCounts = (Object.keys(STATUS_LABELS) as (keyof typeof STATUS_LABELS)[]).map(
		(status) =>
			[status, articles.filter((article) => statusOf(article) === status).length] as const,
	);
	const typeCounts = (
		Object.keys(ARTICLE_TYPE_LABELS) as (keyof typeof ARTICLE_TYPE_LABELS)[]
	).map(
		(type) =>
			[type, articles.filter((article) => article.articleType === type).length] as const,
	);

	return (
		<>
			<PageHead
				title="Artikel"
				lead="Semua artikel dengan status, topik, dan tipenya. Penyuntingan tetap di Strapi; halaman ini hanya membaca."
			/>
			<div className={styles.filters} aria-label="Filter artikel" role="group">
				<div className={styles.filterRow}>
					<span className={styles.filterLabel}>Status</span>
					<Link
						href={routes.dashboard.articles(query(filters, { status: null }))}
						className={styles.chip}
						aria-current={filters.status === null ? 'true' : undefined}
					>
						Semua <span className={styles.chipCount}>{articles.length}</span>
					</Link>
					{statusCounts.map(([status, count]) => (
						<Link
							key={status}
							href={routes.dashboard.articles(query(filters, { status }))}
							className={styles.chip}
							aria-current={filters.status === status ? 'true' : undefined}
						>
							{STATUS_LABELS[status]}{' '}
							<span className={styles.chipCount}>{count}</span>
						</Link>
					))}
				</div>
				<div className={styles.filterRow}>
					<span className={styles.filterLabel}>Tipe</span>
					<Link
						href={routes.dashboard.articles(query(filters, { type: null }))}
						className={styles.chip}
						aria-current={filters.type === null ? 'true' : undefined}
					>
						Semua
					</Link>
					{typeCounts.map(([type, count]) => (
						<Link
							key={type}
							href={routes.dashboard.articles(query(filters, { type }))}
							className={styles.chip}
							aria-current={filters.type === type ? 'true' : undefined}
						>
							{ARTICLE_TYPE_LABELS[type]}{' '}
							<span className={styles.chipCount}>{count}</span>
						</Link>
					))}
				</div>
				<div className={styles.filterRow}>
					<span className={styles.filterLabel}>Topik</span>
					<Link
						href={routes.dashboard.articles(query(filters, { category: null }))}
						className={styles.chip}
						aria-current={filters.category === null ? 'true' : undefined}
					>
						Semua
					</Link>
					{categories.map((category) => (
						<Link
							key={category.id}
							href={routes.dashboard.articles(
								query(filters, { category: category.slug }),
							)}
							className={styles.chip}
							aria-current={filters.category === category.slug ? 'true' : undefined}
						>
							{category.name}
						</Link>
					))}
				</div>
			</div>

			<div className={styles.tableWrap}>
				<table className={styles.table}>
					<caption className="visually-hidden">
						Artikel, halaman {result.page} dari {result.pageCount}
					</caption>
					<thead>
						<tr>
							<th scope="col">Artikel</th>
							<th scope="col">Topik</th>
							<th scope="col">Tipe</th>
							<th scope="col">Penulis</th>
							<th scope="col">Status</th>
							<th scope="col">Terbit</th>
						</tr>
					</thead>
					<tbody>
						{result.items.map((article) => (
							<tr key={article.id}>
								<td>
									<Link href={routes.dashboard.article(article.slug)}>
										{article.title}
									</Link>
									{article.verified ? (
										<span className={styles.cellSub}>Terverifikasi</span>
									) : null}
								</td>
								<td>
									{article.primaryCategory?.name ?? '—'}
									{article.primaryCategory?.parentName ? (
										<span className={styles.cellSub}>
											{article.primaryCategory.parentName}
										</span>
									) : null}
								</td>
								<td>{ARTICLE_TYPE_LABELS[article.articleType]}</td>
								<td>{article.author?.fullName ?? '—'}</td>
								<td>
									<span
										className={
											statusOf(article) === 'terbit'
												? styles.badgeBlue
												: styles.badge
										}
									>
										{STATUS_LABELS[statusOf(article)]}
									</span>
								</td>
								<td className={styles.num}>
									{formatDateWib(article.publishedAt) ?? '—'}
								</td>
							</tr>
						))}
						{result.items.length === 0 ? (
							<tr>
								<td colSpan={6}>Tidak ada artikel dengan filter ini.</td>
							</tr>
						) : null}
					</tbody>
				</table>
			</div>

			<nav className={styles.paging} aria-label="Halaman tabel artikel">
				<p className={styles.muted}>
					{result.total} artikel · halaman {result.page} dari {result.pageCount}
				</p>
				<div className={styles.pagingLinks}>
					{result.page > 1 ? (
						<Link
							href={routes.dashboard.articles(
								query(filters, { page: result.page - 1 }),
							)}
							className={styles.chip}
							rel="prev"
						>
							Sebelumnya
						</Link>
					) : null}
					{result.page < result.pageCount ? (
						<Link
							href={routes.dashboard.articles(
								query(filters, { page: result.page + 1 }),
							)}
							className={styles.chip}
							rel="next"
						>
							Berikutnya
						</Link>
					) : null}
				</div>
			</nav>
		</>
	);
}
