import Link from 'next/link';

import { formatDateWib } from '@/lib/format';
import { routes } from '@/lib/routes';
import type { ArticleSummary, CategoryNode, FinancialProduct } from '@/types';

import styles from './Dashboard.module.css';
import { PageHead, Panel, Stats, Unconnected } from './parts';
import { ARTICLE_TYPE_LABELS, countBy, statusOf } from './select';

export type OverviewViewProps = {
	articles: ArticleSummary[];
	categories: CategoryNode[];
	products: FinancialProduct[];
	providerCount: number;
	writerCount: number;
};

/**
 * Ringkasan (ADR-0027): counts the local data supports, the editorial queue
 * and the newest articles, and an honest note for every source that is not
 * connected yet (GA4, the ad server, leads). No illustrative numbers.
 */
export function OverviewView({
	articles,
	categories,
	products,
	providerCount,
	writerCount,
}: OverviewViewProps) {
	const drafts = articles.filter((article) => statusOf(article) === 'draf');
	const published = articles.length - drafts.length;
	const verified = articles.filter((article) => article.verified).length;
	const partners = products.filter((product) => product.isPartner).length;
	const byType = countBy(articles, (article) => article.articleType);
	const byTopic = countBy(
		articles,
		(article) => article.primaryCategory?.parentName ?? article.primaryCategory?.name ?? null,
	).slice(0, 6);
	const newest = articles.slice(0, 5);

	return (
		<>
			<PageHead
				title="Ringkasan"
				lead="Ringkasan redaksi dan katalog Financial Field Indonesia, dihitung dari data contoh lokal."
			/>
			<Stats
				label="Angka utama"
				items={[
					{ label: 'Artikel terbit', value: published },
					{ label: 'Terverifikasi', value: verified, note: 'Diperiksa peninjau' },
					{ label: 'Topik utama', value: categories.length },
					{ label: 'Produk di katalog', value: products.length },
					{ label: 'Produk mitra (PR)', value: partners },
					{ label: 'Penyedia', value: providerCount },
					{ label: 'Profil penulis', value: writerCount },
				]}
			/>
			<div className={styles.grid2}>
				<Panel
					title="Antrean redaksi"
					link={{ label: 'Semua artikel', href: routes.dashboard.articles() }}
				>
					{drafts.length > 0 ? (
						<ul className={styles.list}>
							{drafts.map((article) => (
								<li key={article.id}>
									<Link href={routes.dashboard.article(article.slug)}>
										{article.title}
									</Link>
									<span className={styles.badge}>Draf</span>
								</li>
							))}
						</ul>
					) : (
						<p className={styles.muted}>
							Tidak ada draf dalam antrean. Status persetujuan (Diajukan, Perlu
							revisi, Sudah diperiksa, Disetujui) menunggu CMS-05 dan tidak pernah
							dibuka di API publik.
						</p>
					)}
				</Panel>
				<Panel title="Sumber yang belum terhubung">
					<Unconnected title="Belum terhubung: GA4">
						Kunjungan, sumber trafik, dan rasio klik muncul di sini setelah GA4 aktif di
						produksi dengan persetujuan pembaca.
					</Unconnected>
					<Unconnected title="Belum terhubung: leads">
						Jumlah dan status leads muncul setelah koleksi lead (CMS-33) dan penerimanya
						ditetapkan (OQ-53).
					</Unconnected>
					<Unconnected title="Belum terhubung: server iklan">
						Impresi, CTR, dan pendapatan iklan muncul setelah jaringan iklan dipilih
						(OQ-52).
					</Unconnected>
				</Panel>
			</div>
			<div className={styles.grid2}>
				<Panel
					title="Artikel terbaru"
					link={{ label: 'Kalender redaksi', href: routes.dashboard.calendar() }}
				>
					<ul className={styles.list}>
						{newest.map((article) => (
							<li key={article.id}>
								<Link href={routes.dashboard.article(article.slug)}>
									{article.title}
								</Link>
								<span className={styles.muted}>
									{formatDateWib(article.publishedAt) ?? 'Tanpa tanggal'}
								</span>
							</li>
						))}
					</ul>
				</Panel>
				<Panel title="Sebaran artikel">
					<ul className={styles.list} aria-label="Menurut tipe">
						{byType.map(([type, count]) => (
							<li key={type}>
								<span>
									{ARTICLE_TYPE_LABELS[
										type as keyof typeof ARTICLE_TYPE_LABELS
									] ?? type}
								</span>
								<span className={styles.num}>{count}</span>
							</li>
						))}
					</ul>
					<p className={styles.muted}>Topik dengan artikel terbanyak:</p>
					<ul className={styles.list} aria-label="Menurut topik">
						{byTopic.map(([topic, count]) => (
							<li key={topic}>
								<span>{topic}</span>
								<span className={styles.num}>{count}</span>
							</li>
						))}
					</ul>
				</Panel>
			</div>
		</>
	);
}
