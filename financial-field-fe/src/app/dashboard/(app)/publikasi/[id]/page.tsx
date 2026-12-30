import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { WorkflowError } from '@/lib/workflow/errors';
import { currentWorkflowSession } from '@/lib/workflow/session';
import { workflowClient } from '@/lib/workflow/source';
import type { WorkflowArticle } from '@/lib/workflow/types';

import styles from '@/features/dashboard/Dashboard.module.css';
import { PageHead, Panel } from '@/features/dashboard/parts';
import {
	archiveAction,
	publishAction,
	savePublicationAction,
	scheduleAction,
	setPlacementAction,
} from '@/features/dashboard/workflow/actions';
import {
	ActionButton,
	ActionForm,
	CountedInput,
	PlacementFields,
	ScheduleField,
	SlugField,
	SubmitButton,
} from '@/features/dashboard/workflow/forms';
import { BodyPreview, HistoryList, StatusBadge } from '@/features/dashboard/workflow/ui';

export const metadata: Metadata = { title: 'Pengaturan publikasi' };

type Props = { params: Promise<{ id: string }> };

const SCHEDULABLE = ['approved', 'scheduled'];

function datePart(iso: string | null): string {
	return iso ? (iso.slice(0, 10) ?? '') : '';
}

function placementOf(article: WorkflowArticle): 'none' | 'banner' | 'pick' {
	if (article.is_main_banner) {
		return 'banner';
	}
	if (article.is_editorial_pick) {
		return 'pick';
	}
	return 'none';
}

/** Admin: Publication Settings (Manual Book §2, §6). */
export default async function PublicationSettingsPage({ params }: Props) {
	const session = await currentWorkflowSession();
	if (!session) {
		return null;
	}
	if (session.role !== 'admin') {
		notFound();
	}
	const { id } = await params;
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
	const [categories, queue] = await Promise.all([
		client.listCategories(),
		client.publicationQueue(session),
	]);
	const publishedOthers = queue.filter(
		(a) => a.review_status === 'published' && a.documentId !== id,
	);
	const schedulable = SCHEDULABLE.includes(article.review_status);

	return (
		<>
			<PageHead
				title={article.title}
				back={{ label: 'Antrean publikasi', href: '/dashboard/publikasi' }}
			/>
			<p className={styles.wfStatusLine}>
				Status: <StatusBadge status={article.review_status} /> · penulis{' '}
				{article.author?.full_name ?? '—'}
			</p>

			<Panel title="Konten & hasil tinjauan (hanya baca)">
				{article.lead_text ? <p className={styles.wfLede}>{article.lead_text}</p> : null}
				<BodyPreview content={article.content} />
			</Panel>

			<Panel title="Properti publikasi">
				<ActionForm
					action={savePublicationAction}
					hidden={{ id }}
					okText="Pengaturan tersimpan."
				>
					<label className={styles.wfLabel}>
						Kategori final
						<span className={styles.wfHint}>
							Saran penulis: {article.suggested_category ?? '—'}
						</span>
						<select
							name="primary_category"
							className={styles.wfInput}
							defaultValue={article.primary_category?.documentId ?? ''}
						>
							<option value="">— pilih kategori —</option>
							{categories.map((category) => (
								<option key={category.documentId} value={category.documentId}>
									{category.name}
								</option>
							))}
						</select>
					</label>
					<SlugField name="slug" defaultValue={article.slug} title={article.title} />
					<CountedInput
						name="seo_title"
						label="SEO Title"
						defaultValue={article.seo_title ?? ''}
						max={60}
					/>
					<CountedInput
						name="meta_description"
						label="Meta Description"
						defaultValue={article.meta_description ?? ''}
						max={160}
						textarea
					/>
					<label className={styles.wfLabel}>
						Page Type
						<select
							name="page_type"
							className={styles.wfInput}
							defaultValue={article.page_type}
						>
							<option value="non_seo_page">Non-SEO Page</option>
							<option value="seo_page">SEO Page</option>
						</select>
					</label>
					<div className={styles.grid2}>
						<label className={styles.wfLabel}>
							Post Date
							<input
								type="date"
								name="post_date"
								className={styles.wfInput}
								defaultValue={datePart(article.post_date)}
							/>
						</label>
						<label className={styles.wfLabel}>
							Revision Date
							<input
								type="date"
								name="revision_date"
								className={styles.wfInput}
								defaultValue={datePart(article.revision_date)}
							/>
						</label>
						<label className={styles.wfLabel}>
							Latest Check Date
							<input
								type="date"
								name="latest_check_date"
								className={styles.wfInput}
								defaultValue={datePart(article.latest_check_date)}
							/>
						</label>
					</div>
					<label className={styles.wfLabel}>
						Konten terkait (maks 7, hanya yang sudah terbit)
						<select
							name="related_articles"
							className={styles.wfSelectMulti}
							multiple
							defaultValue={article.related_articles}
						>
							{publishedOthers.map((other) => (
								<option key={other.documentId} value={other.documentId}>
									{other.title}
								</option>
							))}
						</select>
					</label>
					<SubmitButton>Simpan pengaturan</SubmitButton>
				</ActionForm>
			</Panel>

			<Panel title="Penempatan beranda">
				{article.review_status === 'published' ? (
					<ActionForm
						action={setPlacementAction}
						hidden={{ id }}
						okText="Penempatan tersimpan."
					>
						<PlacementFields
							current={placementOf(article)}
							bannerTitle={article.banner_title ?? ''}
							bannerLead={article.banner_lead_text ?? ''}
						/>
						<SubmitButton variant="secondary">Simpan penempatan</SubmitButton>
					</ActionForm>
				) : (
					<p className={styles.muted}>
						Hero Banner dan Sorotan Redaksi tersedia setelah artikel terbit.
					</p>
				)}
			</Panel>

			<Panel title="Jadwal & terbit">
				{schedulable ? (
					<>
						<ActionForm
							action={scheduleAction}
							hidden={{ id }}
							okText="Jadwal tersimpan."
						>
							<ScheduleField
								name="scheduled_at"
								defaultValue={
									article.scheduled_at ? article.scheduled_at.slice(0, 16) : ''
								}
							/>
							<SubmitButton>Jadwalkan</SubmitButton>
						</ActionForm>
						<div className={styles.wfActionsRow}>
							<ActionButton
								action={publishAction}
								hidden={{ id }}
								label="Terbitkan sekarang (impromptu)"
								variant="secondary"
								confirm="Terbitkan artikel ini sekarang, di luar jadwal?"
							/>
							<ActionButton
								action={archiveAction}
								hidden={{ id }}
								label="Arsipkan"
								variant="danger"
								confirm={`Arsipkan "${article.title}"? Artikel akan ditarik dari situs tetapi datanya tetap disimpan.`}
							/>
						</div>
					</>
				) : (
					<p className={styles.muted}>
						Artikel yang sudah terbit dikelola lewat properti di atas; pengarsipan hanya
						untuk artikel yang disetujui atau terjadwal (mengikuti CMS).
					</p>
				)}
			</Panel>

			<Panel title="Pelacakan artikel (Riwayat Status)">
				<HistoryList entries={article.review_history} />
			</Panel>
		</>
	);
}
