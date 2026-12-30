import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { routes } from '@/lib/routes';
import { currentWorkflowSession } from '@/lib/workflow/session';
import { workflowClient } from '@/lib/workflow/source';

import styles from '@/features/dashboard/Dashboard.module.css';
import { PageHead } from '@/features/dashboard/parts';
import { statusLabel } from '@/features/dashboard/workflow/labels';
import { dateTime, StatusBadge } from '@/features/dashboard/workflow/ui';

export const metadata: Metadata = { title: 'Antrean publikasi' };

type Props = { searchParams: Promise<{ status?: string; kategori?: string }> };

const QUEUE_STATUSES = ['approved', 'scheduled', 'published'] as const;

/** Admin: the Publication Queue with category and status filters (Manual Book §2). */
export default async function PublicationQueuePage({ searchParams }: Props) {
	const session = await currentWorkflowSession();
	if (!session) {
		return null;
	}
	if (session.role !== 'admin') {
		notFound();
	}
	const { status, kategori } = await searchParams;
	const all = await workflowClient().publicationQueue(session);
	const categories = Array.from(
		new Map(
			all.flatMap((a) =>
				a.primary_category ? [[a.primary_category.slug, a.primary_category]] : [],
			),
		).values(),
	);
	const articles = all.filter(
		(a) =>
			(!status || a.review_status === status) &&
			(!kategori || a.primary_category?.slug === kategori),
	);

	return (
		<>
			<PageHead
				title="Antrean publikasi"
				lead="Artikel yang disetujui, terjadwal, dan terbit."
			/>
			<div className={styles.filterRow}>
				<Link
					href={routes.dashboard.publication()}
					className={styles.chip}
					aria-current={!status && !kategori ? 'true' : undefined}
				>
					Semua
				</Link>
				{QUEUE_STATUSES.map((s) => (
					<Link
						key={s}
						href={routes.dashboard.publication({ status: s, kategori })}
						className={styles.chip}
						aria-current={status === s ? 'true' : undefined}
					>
						{statusLabel(s)}
					</Link>
				))}
			</div>
			{categories.length > 0 ? (
				<div className={styles.filterRow}>
					{categories.map((category) => (
						<Link
							key={category.slug}
							href={routes.dashboard.publication({ status, kategori: category.slug })}
							className={styles.chip}
							aria-current={kategori === category.slug ? 'true' : undefined}
						>
							{category.name}
						</Link>
					))}
				</div>
			) : null}
			<div className={styles.tableWrap}>
				<table className={styles.table}>
					<thead>
						<tr>
							<th>Judul</th>
							<th>Kategori</th>
							<th>Status</th>
							<th>Tanggal terbit</th>
							<th>
								<span className="visually-hidden">Aksi</span>
							</th>
						</tr>
					</thead>
					<tbody>
						{articles.length === 0 ? (
							<tr>
								<td colSpan={5} className={styles.muted}>
									Tidak ada artikel.
								</td>
							</tr>
						) : (
							articles.map((article) => (
								<tr key={article.documentId}>
									<td>{article.title}</td>
									<td>{article.primary_category?.name ?? '—'}</td>
									<td>
										<StatusBadge status={article.review_status} />
									</td>
									<td>{dateTime(article.scheduled_at ?? article.post_date)}</td>
									<td>
										<Link
											href={routes.dashboard.publicationArticle(
												article.documentId,
											)}
											className={styles.wfLink}
										>
											Atur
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
