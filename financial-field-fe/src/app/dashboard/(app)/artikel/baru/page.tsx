import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { currentWorkflowSession } from '@/lib/workflow/session';
import { workflowClient } from '@/lib/workflow/source';

import { PageHead } from '@/features/dashboard/parts';
import { createArticleAction } from '@/features/dashboard/workflow/actions';
import { ActionForm, SubmitButton } from '@/features/dashboard/workflow/forms';
import { ArticleFields } from '@/features/dashboard/workflow/ui';

export const metadata: Metadata = { title: 'Tulis artikel' };

/** Writer: Create Article (Manual Book §2). Saving makes a draft. */
export default async function NewArticlePage() {
	const session = await currentWorkflowSession();
	if (!session) {
		return null;
	}
	if (session.role !== 'writer') {
		notFound();
	}
	const categories = await workflowClient().listCategories();
	return (
		<>
			<PageHead
				title="Tulis artikel"
				lead="Simpan sebagai draf lalu kirim untuk ditinjau. Tidak ada simpan otomatis."
				back={{ label: 'Artikel saya', href: '/dashboard/artikel' }}
			/>
			<ActionForm action={createArticleAction}>
				<ArticleFields categories={categories} />
				<SubmitButton>Simpan draf</SubmitButton>
			</ActionForm>
		</>
	);
}
