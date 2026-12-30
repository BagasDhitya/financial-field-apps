import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { routes } from '@/lib/routes';
import { currentWorkflowSession } from '@/lib/workflow/session';
import { workflowClient } from '@/lib/workflow/source';

import styles from '@/features/dashboard/Dashboard.module.css';
import { PageHead, Panel } from '@/features/dashboard/parts';

export const metadata: Metadata = { title: 'Revisi' };

/** Writer: the Revision menu, articles the CFP sent back with feedback (Manual Book §2). */
export default async function RevisionPage() {
	const session = await currentWorkflowSession();
	if (!session) {
		return null;
	}
	if (session.role !== 'writer') {
		notFound();
	}
	const articles = (await workflowClient().myArticles(session)).filter(
		(a) => a.review_status === 'revision_required',
	);

	return (
		<>
			<PageHead title="Revisi" lead="Artikel yang dikembalikan CFP untuk Anda perbaiki." />
			{articles.length === 0 ? (
				<p className={styles.muted}>Tidak ada artikel yang perlu direvisi.</p>
			) : (
				articles.map((article) => (
					<Panel
						key={article.documentId}
						title={article.title || '(Tanpa judul)'}
						link={{
							label: 'Perbaiki',
							href: routes.dashboard.article(article.documentId),
						}}
					>
						<p className={styles.wfEmailTag}>Email simulasi (belum dikirim)</p>
						<p className={styles.wfFeedback}>
							“{article.review_notes ?? 'Mohon periksa kembali artikel ini.'}”
						</p>
					</Panel>
				))
			)}
		</>
	);
}
