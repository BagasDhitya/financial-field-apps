import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { WorkflowError } from '@/lib/workflow/errors';
import { currentWorkflowSession } from '@/lib/workflow/session';
import { workflowClient } from '@/lib/workflow/source';
import type { WorkflowArticle } from '@/lib/workflow/types';

import styles from '@/features/dashboard/Dashboard.module.css';
import { PageHead, Panel } from '@/features/dashboard/parts';
import { approveAction, sendBackAction } from '@/features/dashboard/workflow/actions';
import { ActionForm, SubmitButton } from '@/features/dashboard/workflow/forms';
import { BodyPreview, dateTime, HistoryList, StatusBadge } from '@/features/dashboard/workflow/ui';

export const metadata: Metadata = { title: 'Tinjau artikel' };

type Props = { params: Promise<{ id: string }> };

/** CFP: the review screen (Manual Book §2). Read-only content, decide, comment. */
export default async function ReviewArticlePage({ params }: Props) {
	const session = await currentWorkflowSession();
	if (!session) {
		return null;
	}
	if (session.role !== 'cfp') {
		notFound();
	}
	const { id } = await params;
	let article: WorkflowArticle;
	try {
		article = await workflowClient().getArticle(session, id);
	} catch (error) {
		if (error instanceof WorkflowError) {
			notFound();
		}
		throw error;
	}

	return (
		<>
			<PageHead
				title={article.title || '(Tanpa judul)'}
				back={{ label: 'Antrean tinjauan', href: '/dashboard/tinjau' }}
			/>
			<p className={styles.wfStatusLine}>
				Status: <StatusBadge status={article.review_status} /> · penulis{' '}
				{article.author?.full_name ?? '—'} · diperbarui {dateTime(article.updatedAt)}
			</p>

			<Panel title="Isi artikel (hanya baca)">
				{article.lead_text ? <p className={styles.wfLede}>{article.lead_text}</p> : null}
				<BodyPreview content={article.content} />
				{article.source_reference ? (
					<>
						<h3 className={styles.wfSubhead}>Sumber</h3>
						<pre className={styles.pre}>{article.source_reference}</pre>
					</>
				) : null}
			</Panel>

			<Panel title="Riwayat tinjauan">
				<HistoryList entries={article.review_history} />
			</Panel>

			{article.review_status === 'in_review' ? (
				<div className={styles.grid2}>
					<Panel title="Done Check (setujui)">
						<ActionForm action={approveAction} hidden={{ id }}>
							<label className={styles.wfLabel}>
								Komentar umum (opsional)
								<textarea name="notes" className={styles.wfTextarea} rows={3} />
							</label>
							<SubmitButton confirm="Setujui artikel ini dan kirim ke antrean publikasi?">
								Setujui
							</SubmitButton>
						</ActionForm>
					</Panel>
					<Panel title="Kembalikan (Send Back)">
						<ActionForm action={sendBackAction} hidden={{ id }}>
							<label className={styles.wfLabel}>
								Umpan balik (wajib)
								<textarea
									name="feedback"
									className={styles.wfTextarea}
									rows={3}
									required
								/>
							</label>
							<p className={styles.wfHint}>
								Email pemberitahuan ke penulis akan disimulasikan (belum benar-benar
								dikirim).
							</p>
							<SubmitButton variant="danger">Kembalikan untuk revisi</SubmitButton>
						</ActionForm>
					</Panel>
				</div>
			) : (
				<p className={styles.muted}>
					Artikel ini tidak sedang dalam status ditinjau, jadi tidak ada aksi tinjauan.
				</p>
			)}
		</>
	);
}
