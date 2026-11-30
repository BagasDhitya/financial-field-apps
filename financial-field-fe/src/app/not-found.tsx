import type { Metadata } from 'next';

import { NotFoundView } from '@/features/site/NotFoundView';
import { SiteShell } from '@/features/site/SiteShell';

export const metadata: Metadata = {
	title: 'Halaman tidak ditemukan',
	robots: { index: false, follow: true },
};

/**
 * Custom 404 for unknown URLs and for 404s outside the site frame (a dashboard
 * route while FEATURE_DASHBOARD is off): the same page, in the site frame.
 */
export default function NotFound() {
	return (
		<SiteShell>
			<NotFoundView />
		</SiteShell>
	);
}
