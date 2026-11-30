import Link from 'next/link';

import { ArticleBody } from '@/components/ArticleBody/ArticleBody';
import { formatDateWib } from '@/lib/format';
import { routes } from '@/lib/routes';
import type { Article } from '@/types';

import styles from './Dashboard.module.css';
import { PageHead, Panel } from './parts';
import { ARTICLE_ACTIONS, permissionFor, ROLES, type RoleKey } from './roles';
import { ARTICLE_TYPE_LABELS, STATUS_LABELS, statusOf } from './select';

export type ArticleDetailViewProps = {
	article: Article;
	role: RoleKey;
	siteOrigin: string;
};

/**
 * One article, read only (ADR-0027): the body through the site's own Blocks
 * renderer, and a side panel with its status, dates and the workflow actions.
 * The role preview shows what SPC-auth §3 allows each role; every action stays
 * a disabled button because nothing here is connected to Strapi, and approve
 * and publish read "not allowed" for Writer and Checker (REQ-EDIT-001/002).
 */
export function ArticleDetailView({ article, role, siteOrigin }: ArticleDetailViewProps) {
	const status = statusOf(article);
	const current = ROLES.find((entry) => entry.key === role) ?? ROLES[2];

	return (
		<>
			<PageHead
				title={article.title}
				lead={article.leadText ?? undefined}
				back={{ label: 'Semua artikel', href: routes.dashboard.articles() }}
			/>
			<div className={styles.detail}>
				<article className={styles.body} aria-label="Isi artikel">
					<ArticleBody
						body={article.body}
						siteOrigin={siteOrigin}
						sponsored={article.articleType === 'pr_article'}
					/>
				</article>
				<div className={styles.side}>
					<Panel title="Status">
						<dl className={styles.facts}>
							<div>
								<dt>Status</dt>
								<dd>
									<span
										className={
											status === 'terbit' ? styles.badgeBlue : styles.badge
										}
									>
										{STATUS_LABELS[status]}
									</span>
								</dd>
							</div>
							<div>
								<dt>Tipe</dt>
								<dd>{ARTICLE_TYPE_LABELS[article.articleType]}</dd>
							</div>
							<div>
								<dt>Topik</dt>
								<dd>{article.primaryCategory?.name ?? '—'}</dd>
							</div>
							<div>
								<dt>Penulis</dt>
								<dd>{article.author?.fullName ?? '—'}</dd>
							</div>
							<div>
								<dt>Peninjau</dt>
								<dd>{article.reviewer?.fullName ?? 'Belum ditinjau'}</dd>
							</div>
						</dl>
						<p className={styles.muted}>
							Status persetujuan (CMS-05) bersifat privat dan tidak dibuka di API
							publik, jadi yang tampil hanya status terbit Strapi.
						</p>
					</Panel>
					<Panel title="Riwayat">
						<dl className={styles.facts}>
							<div>
								<dt>Pertama terbit</dt>
								<dd>{formatDateWib(article.publishedAt) ?? '—'}</dd>
							</div>
							<div>
								<dt>Diperbarui</dt>
								<dd>{formatDateWib(article.contentUpdatedAt) ?? '—'}</dd>
							</div>
							<div>
								<dt>Ditinjau</dt>
								<dd>{formatDateWib(article.lastReviewedAt) ?? '—'}</dd>
							</div>
						</dl>
						<p className={styles.muted}>
							Log peristiwa editorial per transisi (REQ-EDIT-007) muncul setelah
							CMS-05.
						</p>
					</Panel>
					<Panel title="Aksi alur kerja">
						<div className={styles.filterRow} role="group" aria-label="Pratinjau peran">
							{ROLES.map((entry) => (
								<Link
									key={entry.key}
									href={routes.dashboard.article(article.slug, entry.key)}
									className={styles.chip}
									aria-current={entry.key === current.key ? 'true' : undefined}
								>
									{entry.label}
								</Link>
							))}
						</div>
						<ul className={styles.actions} aria-label={`Aksi untuk ${current.label}`}>
							{ARTICLE_ACTIONS.map((action) => {
								const permission = permissionFor(action.row, current.key);
								const verdict =
									permission?.allowed === true
										? `Diizinkan${permission.note ? ` (${permission.note})` : ''}`
										: permission?.allowed === false
											? 'Tidak diizinkan untuk peran ini'
											: 'Tidak berlaku untuk peran ini';
								return (
									<li key={action.label}>
										<button
											type="button"
											className={styles.actionButton}
											disabled
											data-allowed={String(permission?.allowed === true)}
										>
											{action.label}
										</button>
										<span className={styles.muted}>{verdict}</span>
									</li>
								);
							})}
						</ul>
						<p className={styles.muted}>
							Pratinjau UI, belum terhubung ke CMS. Strapi yang menegakkan aturan ini
							di server (REQ-EDIT-001).
						</p>
					</Panel>
				</div>
			</div>
		</>
	);
}
