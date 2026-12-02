import type { ReactNode } from 'react';

import { Analytics } from '@/components/Analytics/Analytics';
import { ConsentBanner } from '@/components/ConsentBanner/ConsentBanner';
import { JsonLd } from '@/components/JsonLd/JsonLd';
import { SiteFooter } from '@/components/SiteFooter/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader/SiteHeader';
import { getCategoryTree } from '@/lib/content/categories';
import { getComparisonSections } from '@/lib/content/comparison';
import { comparisonFooterLinks, getSiteMenu } from '@/lib/content/menu';
import { trustPagesEnabled } from '@/lib/content/pages';
import { getSiteSettings } from '@/lib/content/site';
import { env } from '@/lib/env';
import { routes } from '@/lib/routes';
import { buildOrganization, buildWebSite } from '@/lib/structured-data/organization';
import { buildGraph } from '@/lib/structured-data/serialize';

/** GA4 only in production and only when configured (REQ-ANL-001). */
export function isAnalyticsEnabled(): boolean {
	return env.siteEnv === 'production' && env.gaMeasurementId !== '';
}

export type SiteShellProps = { children: ReactNode };

/**
 * The public site's frame around every page: skip link, consent banner and
 * analytics, header, main, footer and the Organization graph. The (site)
 * layout and the top-level 404 use it, so the staff dashboard (ADR-0027) has
 * none of it. Moved unchanged from the root layout.
 */
export async function SiteShell({ children }: SiteShellProps) {
	const [categories, settings] = await Promise.all([getCategoryTree(), getSiteSettings()]);
	const [menu, sections] = await Promise.all([getSiteMenu(categories), getComparisonSections()]);
	const analyticsEnabled = isAnalyticsEnabled();

	const organizationGraph = buildGraph([
		buildOrganization({
			origin: env.siteUrl,
			settings,
			trustPagesAvailable: trustPagesEnabled(),
		}),
		buildWebSite(env.siteUrl, settings),
	]);

	return (
		<>
			<a href="#konten" className="skip-link">
				Langsung ke konten
			</a>
			{/* Early in the document on purpose: on slow connections the end of a
            long article arrives late, and a banner there became the LCP
            element (DSC-0011). It is a fixed overlay, so order is not layout. */}
			{analyticsEnabled ? (
				<>
					<ConsentBanner privacyHref={routes.about('kebijakan-privasi')} />
					<Analytics measurementId={env.gaMeasurementId} />
				</>
			) : null}
			<SiteHeader menu={menu} tagline={settings.tagline} />
			<main id="konten" tabIndex={-1}>
				{children}
			</main>
			<SiteFooter
				categories={categories}
				comparisonLinks={comparisonFooterLinks(sections)}
				settings={settings}
				showConsentSettings={analyticsEnabled}
				year={new Date().getFullYear()}
			/>
			<JsonLd data={organizationGraph} />
		</>
	);
}
