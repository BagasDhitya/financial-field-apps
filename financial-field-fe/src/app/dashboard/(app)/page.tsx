import type { Metadata } from 'next';

import { currentWorkflowSession } from '@/lib/workflow/session';
import { workflowClient } from '@/lib/workflow/source';
import type { ReviewStatus, StatusSummary } from '@/lib/workflow/types';

import { PageHead, Panel, Stats, type Stat } from '@/features/dashboard/parts';
import { statusLabel } from '@/features/dashboard/workflow/labels';
import { ActivityList } from '@/features/dashboard/workflow/ui';

export const metadata: Metadata = { title: 'Ringkasan' };

const WRITER_STATUSES: ReviewStatus[] = [
	'draft',
	'revision_required',
	'pending_review',
	'published',
];
const CFP_STATUSES: ReviewStatus[] = ['pending_review', 'in_review', 'approved'];
const ADMIN_STATUSES: ReviewStatus[] = ['approved', 'scheduled', 'published', 'archived'];

function stats(summary: StatusSummary, statuses: ReviewStatus[]): Stat[] {
	return statuses.map((status) => ({ label: statusLabel(status), value: summary[status] ?? 0 }));
}

/** The role dashboard (Manual Book §1): status counts and recent activity for the signed-in role. */
export default async function DashboardHome() {
	const session = await currentWorkflowSession();
	if (!session) {
		return null;
	}
	const client = workflowClient();

	if (session.role === 'writer') {
		const feed = await client.myActivities(session);
		return (
			<>
				<PageHead title="Ringkasan" lead="Status tulisan Anda dan aktivitas terbaru." />
				<Stats items={stats(feed.summary, WRITER_STATUSES)} label="Status artikel saya" />
				<Panel title="Aktivitas terbaru">
					<ActivityList items={feed.activities} />
				</Panel>
			</>
		);
	}

	if (session.role === 'cfp') {
		const feed = await client.reviewActivities(session);
		return (
			<>
				<PageHead title="Ringkasan" lead="Antrean tinjauan dan aktivitas review." />
				<Stats items={stats(feed.summary, CFP_STATUSES)} label="Status tinjauan" />
				<Panel title="Aktivitas review terbaru">
					<ActivityList items={feed.activities} />
				</Panel>
			</>
		);
	}

	const feed = await client.publicationActivities(session);
	return (
		<>
			<PageHead title="Ringkasan" lead="Antrean publikasi dan aktivitas penerbitan." />
			<Stats items={stats(feed.summary, ADMIN_STATUSES)} label="Status publikasi" />
			<Panel title="Aktivitas publikasi terbaru">
				<ActivityList items={feed.activities} />
			</Panel>
		</>
	);
}
