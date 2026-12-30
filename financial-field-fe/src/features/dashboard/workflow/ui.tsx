import type { BlockNode } from '@/lib/blocks';
import { formatDateWib, formatTimeWib } from '@/lib/format';
import type {
	ActivityFeedItem,
	ReviewHistoryEntry,
	ReviewStatus,
	WorkflowArticle,
	WorkflowCategory,
} from '@/lib/workflow/types';

import styles from '../Dashboard.module.css';

import { actionLabel, STATUS_TONE, statusLabel } from './labels';
import { RichBody } from './RichBody';
import { reviewDeadline } from './select';

/** The writer's content fields (Manual Book §2), shared by create and edit. */
export function ArticleFields({
	article,
	categories,
}: {
	article?: Pick<
		WorkflowArticle,
		'title' | 'lead_text' | 'content' | 'source_reference' | 'suggested_category'
	>;
	categories: WorkflowCategory[];
}) {
	return (
		<>
			<label className={styles.wfLabel}>
				Judul artikel
				<input
					name="title"
					className={styles.wfInput}
					defaultValue={article?.title ?? ''}
				/>
			</label>
			<label className={styles.wfLabel}>
				Ringkasan (excerpt)
				<textarea
					name="lead_text"
					className={styles.wfTextarea}
					rows={2}
					defaultValue={article?.lead_text ?? ''}
				/>
			</label>
			<RichBody name="content" initial={(article?.content ?? []) as BlockNode[]} />
			<label className={styles.wfLabel}>
				Sumber (satu per baris)
				<textarea
					name="sources"
					className={styles.wfTextarea}
					rows={3}
					defaultValue={article?.source_reference ?? ''}
				/>
			</label>
			<label className={styles.wfLabel}>
				Saran kategori
				<select
					name="primary_category"
					className={styles.wfInput}
					defaultValue={
						categories.find((c) => c.slug === article?.suggested_category)
							?.documentId ?? ''
					}
				>
					<option value="">— pilih kategori —</option>
					{categories.map((category) => (
						<option key={category.documentId} value={category.documentId}>
							{category.name}
						</option>
					))}
				</select>
			</label>
			<p className={styles.wfHint}>
				Grup tag (By Type/Product/Industry/Topic) menyusul; CMS belum menyediakannya.
			</p>
		</>
	);
}

/** A status pill coloured by tone (Manual Book §3). */
export function StatusBadge({ status }: { status: ReviewStatus }) {
	return (
		<span className={`${styles.wfBadge} ${styles[`wfTone_${STATUS_TONE[status]}`]}`}>
			{statusLabel(status)}
		</span>
	);
}

/** "3 November 2026 · 14.30 WIB", or a dash when there is no date. */
export function dateTime(iso: string | null | undefined): string {
	const date = formatDateWib(iso);
	if (!date) {
		return '—';
	}
	const time = formatTimeWib(iso);
	return time ? `${date} · ${time}` : date;
}

/** Just the date, or a dash. */
export function dateOnly(iso: string | null | undefined): string {
	return formatDateWib(iso) ?? '—';
}

/** The review deadline cell for the CFP queue (Manual Book §2). */
export function DeadlineCell({ article }: { article: WorkflowArticle }) {
	const deadline = reviewDeadline(article);
	if (!deadline.deadline) {
		return <span className={styles.muted}>—</span>;
	}
	return (
		<span className={deadline.overdue ? styles.wfLate : styles.wfOnTime}>
			{dateOnly(deadline.deadline)} · {deadline.label}
		</span>
	);
}

/** The status history as a list (Article Tracking / Riwayat Status, Manual Book §6). */
export function HistoryList({ entries }: { entries: ReviewHistoryEntry[] }) {
	if (entries.length === 0) {
		return <p className={styles.muted}>Belum ada aktivitas.</p>;
	}
	return (
		<ol className={styles.wfTimeline}>
			{[...entries].reverse().map((entry, index) => (
				<li key={`${entry.occurred_at}-${index}`} className={styles.wfTimelineItem}>
					<p className={styles.wfTimelineHead}>
						<strong>{actionLabel(entry.action)}</strong>
						<span className={styles.muted}> · {dateTime(entry.occurred_at)}</span>
					</p>
					<p className={styles.wfTimelineMeta}>
						{entry.actor_name ?? 'Sistem'}
						{entry.actor_role ? ` (${entry.actor_role})` : ''}
					</p>
					{entry.comment ? (
						<p className={styles.wfTimelineComment}>“{entry.comment}”</p>
					) : null}
				</li>
			))}
		</ol>
	);
}

/**
 * The simulated Send Back email (Manual Book §8): shown to the CFP after a
 * send-back and on the writer's revision. Nothing is actually sent.
 */
export function EmailSimulation({
	article,
	feedback,
	cfpName,
}: {
	article: Pick<WorkflowArticle, 'title' | 'author'>;
	feedback: string;
	cfpName: string;
}) {
	return (
		<div className={styles.wfEmail} role="note">
			<p className={styles.wfEmailTag}>Email simulasi (belum dikirim)</p>
			<dl className={styles.wfEmailMeta}>
				<div>
					<dt>Kepada</dt>
					<dd>{article.author?.full_name ?? 'Penulis'}</dd>
				</div>
				<div>
					<dt>Perihal</dt>
					<dd>Artikel perlu revisi: {article.title}</dd>
				</div>
				<div>
					<dt>Dari</dt>
					<dd>{cfpName}</dd>
				</div>
			</dl>
			<p className={styles.wfEmailBody}>{feedback}</p>
		</div>
	);
}

/** A recent-activity feed list (role dashboards, Manual Book §1). */
export function ActivityList({ items }: { items: ActivityFeedItem[] }) {
	if (items.length === 0) {
		return <p className={styles.muted}>Belum ada aktivitas.</p>;
	}
	return (
		<ul className={styles.wfActivity}>
			{items.map((item) => (
				<li key={item.id} className={styles.wfActivityItem}>
					<span className={styles.wfActivityAction}>{actionLabel(item.action)}</span>
					<span className={styles.wfActivityTitle}>{item.articleTitle}</span>
					<span className={styles.muted}>
						{item.actorName ?? 'Sistem'} · {dateTime(item.occurredAt)}
					</span>
				</li>
			))}
		</ul>
	);
}

/** The body preview as plain paragraphs; the rich renderer is the public article page. */
export function BodyPreview({ content }: { content: readonly Record<string, unknown>[] }) {
	const paragraphs = content
		.map((block) => {
			const children = Array.isArray(block.children)
				? (block.children as { text?: string }[])
				: [];
			return children.map((child) => child.text ?? '').join('');
		})
		.filter(Boolean);
	if (paragraphs.length === 0) {
		return <p className={styles.muted}>Belum ada isi.</p>;
	}
	return (
		<div className={styles.wfBodyPreview}>
			{paragraphs.map((text, index) => (
				<p key={index}>{text}</p>
			))}
		</div>
	);
}
