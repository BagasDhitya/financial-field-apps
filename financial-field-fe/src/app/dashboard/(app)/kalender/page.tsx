import type { Metadata } from 'next';

import { currentWorkflowSession } from '@/lib/workflow/session';
import { workflowClient } from '@/lib/workflow/source';
import type { WorkflowArticle } from '@/lib/workflow/types';

import styles from '@/features/dashboard/Dashboard.module.css';
import { PageHead, Panel } from '@/features/dashboard/parts';
import { publicationCalendar } from '@/features/dashboard/workflow/select';
import { dateOnly, StatusBadge } from '@/features/dashboard/workflow/ui';

export const metadata: Metadata = { title: 'Kalender redaksi' };

/** The articles each role may list for the calendar (Manual Book §5). */
async function calendarArticles(
	session: NonNullable<Awaited<ReturnType<typeof currentWorkflowSession>>>,
): Promise<{ articles: WorkflowArticle[]; scope: string }> {
	const client = workflowClient();
	if (session.role === 'admin') {
		return {
			articles: await client.publicationQueue(session),
			scope: 'Semua artikel terjadwal dan terbit.',
		};
	}
	if (session.role === 'writer') {
		return {
			articles: await client.myArticles(session),
			scope: 'Artikel Anda yang terjadwal dan terbit.',
		};
	}
	return {
		articles: await client.reviewQueue(session),
		scope: 'Artikel dalam antrean tinjauan Anda.',
	};
}

/** Role-aware editorial calendar: scheduled/published by day, plus the approved Stock (Manual Book §5). */
export default async function CalendarPage() {
	const session = await currentWorkflowSession();
	if (!session) {
		return null;
	}
	const { articles, scope } = await calendarArticles(session);
	const { byDate, stock } = publicationCalendar(articles);
	const days = [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b));

	return (
		<>
			<PageHead title="Kalender redaksi" lead={scope} />
			<div className={styles.grid2}>
				<Panel title="Jadwal terbit">
					{days.length === 0 ? (
						<p className={styles.muted}>Belum ada artikel terjadwal atau terbit.</p>
					) : (
						<ul className={styles.wfCalendar}>
							{days.map(([date, items]) => (
								<li key={date} className={styles.wfCalendarDay}>
									<p className={styles.wfCalendarDate}>
										{dateOnly(`${date}T00:00:00Z`)}
									</p>
									<ul className={styles.wfCalendarList}>
										{items.map((article) => (
											<li
												key={article.documentId}
												className={styles.wfCalendarItem}
											>
												<span>{article.title}</span>
												<StatusBadge status={article.review_status} />
											</li>
										))}
									</ul>
								</li>
							))}
						</ul>
					)}
				</Panel>
				<Panel title={`Stock (${stock.length})`}>
					<p className={styles.wfHint}>
						Artikel disetujui yang belum punya tanggal terbit.
					</p>
					{stock.length === 0 ? (
						<p className={styles.muted}>Stock kosong.</p>
					) : (
						<ul className={styles.wfStock}>
							{stock.map((article) => (
								<li key={article.documentId}>{article.title}</li>
							))}
						</ul>
					)}
				</Panel>
			</div>
		</>
	);
}
