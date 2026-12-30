import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { currentWorkflowSession } from '@/lib/workflow/session';
import { workflowClient } from '@/lib/workflow/source';

import styles from '@/features/dashboard/Dashboard.module.css';
import { PageHead } from '@/features/dashboard/parts';
import { startReviewAction } from '@/features/dashboard/workflow/actions';
import { ActionButton } from '@/features/dashboard/workflow/forms';
import { DeadlineCell, dateOnly, StatusBadge } from '@/features/dashboard/workflow/ui';

export const metadata: Metadata = { title: 'Antrean tinjauan' };

/** CFP: the Review Queue (Manual Book §2). Every CFP sees the whole queue. */
export default async function ReviewQueuePage() {
	const session = await currentWorkflowSession();
	if (!session) {
		return null;
	}
	if (session.role !== 'cfp') {
		notFound();
	}
	const articles = await workflowClient().reviewQueue(session);

	return (
		<>
			<PageHead
				title="Antrean tinjauan"
				lead="Semua artikel yang menunggu atau sedang ditinjau. Batas tinjauan 3 hari kerja."
			/>
			<div className={styles.tableWrap}>
				<table className={styles.table}>
					<thead>
						<tr>
							<th>Judul</th>
							<th>Penulis</th>
							<th>Diajukan</th>
							<th>Batas review</th>
							<th>Status</th>
							<th>
								<span className="visually-hidden">Aksi</span>
							</th>
						</tr>
					</thead>
					<tbody>
						{articles.length === 0 ? (
							<tr>
								<td colSpan={6} className={styles.muted}>
									Antrean kosong.
								</td>
							</tr>
						) : (
							articles.map((article) => (
								<tr key={article.documentId}>
									<td>{article.title || '(Tanpa judul)'}</td>
									<td>{article.author?.full_name ?? '—'}</td>
									<td>{dateOnly(article.updatedAt)}</td>
									<td>
										<DeadlineCell article={article} />
									</td>
									<td>
										<StatusBadge status={article.review_status} />
									</td>
									<td>
										<ActionButton
											action={startReviewAction}
											hidden={{ id: article.documentId }}
											label="Buka"
											variant="secondary"
										/>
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
