import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { WorkflowError } from '@/lib/workflow/errors';
import { currentWorkflowSession } from '@/lib/workflow/session';
import { workflowClient } from '@/lib/workflow/source';
import type { WorkflowArticle } from '@/lib/workflow/types';

import styles from '@/features/dashboard/Dashboard.module.css';
import { PageHead, Panel } from '@/features/dashboard/parts';
import { saveDraftAction, submitAction } from '@/features/dashboard/workflow/actions';
import { ActionButton, ActionForm, SubmitButton } from '@/features/dashboard/workflow/forms';
import {
	ArticleFields,
	BodyPreview,
	dateTime,
	StatusBadge,
} from '@/features/dashboard/workflow/ui';

export const metadata: Metadata = { title: 'Artikel' };

type Props = { params: Promise<{ slug: string }> };

const EDITABLE = ['draft', 'revision_required'];

/** Writer: edit a draft/revision, or read a submitted article (Manual Book §2). */
export default async function WriterArticlePage({ params }: Props) {
	const session = await currentWorkflowSession();
	if (!session) {
		return null;
	}
	if (session.role !== 'writer') {
		notFound();
	}
	const { slug: id } = await params;
	const client = workflowClient();
	let article: WorkflowArticle;
	try {
		article = await client.getArticle(session, id);
	} catch (error) {
		if (error instanceof WorkflowError) {
			notFound();
		}
		throw error;
	}
	const editable = EDITABLE.includes(article.review_status);
	const categories = await client.listCategories();

	return (
		<>
			<PageHead
				title={article.title || '(Tanpa judul)'}
				back={{ label: 'Artikel saya', href: '/dashboard/artikel' }}
			/>
			<p className={styles.wfStatusLine}>
				Status: <StatusBadge status={article.review_status} /> · diperbarui{' '}
				{dateTime(article.updatedAt)}
			</p>

			{article.review_status === 'revision_required' && article.review_notes ? (
				<Panel title="Catatan revisi dari CFP">
					<p className={styles.wfFeedback}>“{article.review_notes}”</p>
				</Panel>
			) : null}

			{editable ? (
				<>
					<Panel title="Sunting artikel">
						<ActionForm
							action={saveDraftAction}
							hidden={{ id }}
							okText="Draf tersimpan."
						>
							<ArticleFields article={article} categories={categories} />
							<SubmitButton variant="secondary">Simpan draf</SubmitButton>
						</ActionForm>
					</Panel>
					<Panel title="Pratinjau">
						<BodyPreview content={article.content} />
					</Panel>
					<div className={styles.wfActionsRow}>
						<ActionButton
							action={submitAction}
							hidden={{ id }}
							label={
								article.review_status === 'revision_required'
									? 'Kirim ulang untuk ditinjau'
									: 'Kirim untuk ditinjau'
							}
							confirm="Kirim artikel ini ke CFP untuk ditinjau?"
						/>
					</div>
				</>
			) : (
				<Panel title="Isi artikel">
					<p className={styles.muted}>
						Artikel sedang dalam proses dan tidak dapat disunting sampai dikembalikan.
					</p>
					{article.lead_text ? (
						<p className={styles.wfLede}>{article.lead_text}</p>
					) : null}
					<BodyPreview content={article.content} />
				</Panel>
			)}
		</>
	);
}
