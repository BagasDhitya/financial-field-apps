import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

import { features } from '@/lib/features';

export const metadata: Metadata = {
	title: { default: 'Dashboard staf', template: '%s | Dashboard staf' },
	// Never indexed or followed, in every environment (ADR-0027).
	robots: { index: false, follow: false },
};

/**
 * The staff dashboard (ADR-0027): outside the public site. With
 * FEATURE_DASHBOARD off every dashboard route is the site's 404. The sign-in
 * page has its own frame; the signed-in pages get the dashboard frame from
 * the (app) group. The proxy sends anyone without a session to the sign-in page.
 */
export default function DashboardLayout({ children }: { children: ReactNode }) {
	if (!features.dashboard) {
		notFound();
	}
	return children;
}
