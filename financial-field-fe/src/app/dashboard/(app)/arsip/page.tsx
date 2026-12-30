import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { currentWorkflowSession } from '@/lib/workflow/session';
import { workflowClient } from '@/lib/workflow/source';

import styles from '@/features/dashboard/Dashboard.module.css';
import { PageHead } from '@/features/dashboard/parts';
import { statusLabel } from '@/features/dashboard/workflow/labels';
import { dateTime } from '@/features/dashboard/workflow/ui';

export const metadata: Metadata = { title: 'Arsip' };

/** Admin: archived articles with their audit block (Manual Book §2). */
export default async function ArchivePage() {
	const session = await currentWorkflowSession();
	if (!session) {
		return null;
	}
	if (session.role !== 'admin') {
		notFound();
	}
	const articles = await workflowClient().archivedArticles(session);

	return (
		<>
			<PageHead
				title="Arsip"
				lead="Artikel yang ditarik dari situs. Datanya tetap disimpan beserta catatan pengarsipan."
			/>
			<div className={styles.tableWrap}>
				<table className={styles.table}>
					<thead>
						<tr>
							<th>Judul</th>
							<th>Diarsipkan dari</th>
							<th>Oleh</th>
							<th>Alasan</th>
							<th>Waktu</th>
						</tr>
					</thead>
					<tbody>
						{articles.length === 0 ? (
							<tr>
								<td colSpan={5} className={styles.muted}>
									Belum ada artikel yang diarsipkan.
								</td>
							</tr>
						) : (
							articles.map((article) => (
								<tr key={article.documentId}>
									<td>{article.title}</td>
									<td>
										{article.archive_info
											? statusLabel(article.archive_info.archived_from)
											: '—'}
									</td>
									<td>{article.archive_info?.archived_by ?? '—'}</td>
									<td>{article.archive_info?.archived_reason || '—'}</td>
									<td>{dateTime(article.archive_info?.archived_at)}</td>
								</tr>
							))
						)}
					</tbody>
				</table>
			</div>
		</>
	);
}
