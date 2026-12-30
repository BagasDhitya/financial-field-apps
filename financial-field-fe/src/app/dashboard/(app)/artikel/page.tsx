import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { routes } from '@/lib/routes';
import { currentWorkflowSession } from '@/lib/workflow/session';
import { workflowClient } from '@/lib/workflow/source';
import { REVIEW_STATUSES, type ReviewStatus } from '@/lib/workflow/types';

import styles from '@/features/dashboard/Dashboard.module.css';
import { PageHead } from '@/features/dashboard/parts';
import { statusLabel } from '@/features/dashboard/workflow/labels';
import { dateTime, StatusBadge } from '@/features/dashboard/workflow/ui';

export const metadata: Metadata = { title: 'Artikel saya' };

type Props = { searchParams: Promise<{ status?: string }> };

/** Writer: My Articles, with a status filter in the URL (Manual Book §1). */
export default async function MyArticlesPage({ searchParams }: Props) {
	const session = await currentWorkflowSession();
	if (!session) {
		return null;
	}
	if (session.role !== 'writer') {
		notFound();
	}
	const { status } = await searchParams;
	const filter = REVIEW_STATUSES.includes(status as ReviewStatus)
		? (status as ReviewStatus)
		: null;
	const all = await workflowClient().myArticles(session);
	const articles = filter ? all.filter((a) => a.review_status === filter) : all;

	return (
		<>
			<PageHead title="Artikel saya" lead="Semua tulisan Anda dan statusnya." />
			<div className={styles.filterRow}>
				<Link
					href={routes.dashboard.articles()}
					className={styles.chip}
					aria-current={filter === null ? 'true' : undefined}
				>
					Semua
				</Link>
				{REVIEW_STATUSES.filter((s) => s !== 'archived').map((s) => (
					<Link
						key={s}
						href={routes.dashboard.articles({ status: s })}
						className={styles.chip}
						aria-current={filter === s ? 'true' : undefined}
					>
						{statusLabel(s)}
					</Link>
				))}
			</div>
			<div className={styles.tableWrap}>
				<table className={styles.table}>
					<thead>
						<tr>
							<th>Judul</th>
							<th>Status</th>
							<th>Diperbarui</th>
							<th>
								<span className="visually-hidden">Aksi</span>
							</th>
						</tr>
					</thead>
					<tbody>
						{articles.length === 0 ? (
							<tr>
								<td colSpan={4} className={styles.muted}>
									Tidak ada artikel.
								</td>
							</tr>
						) : (
							articles.map((article) => (
								<tr key={article.documentId}>
									<td>{article.title || '(Tanpa judul)'}</td>
									<td>
										<StatusBadge status={article.review_status} />
									</td>
									<td>{dateTime(article.updatedAt)}</td>
									<td>
										<Link
											href={routes.dashboard.article(article.documentId)}
											className={styles.wfLink}
										>
											Buka
										</Link>
									</td>
								</tr>
							))
						)}
					</tbody>
				</table>
			</div>
		</>
	);
}
