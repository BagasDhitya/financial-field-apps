import type { Metadata, Viewport } from 'next';
import { Inter_Tight, Source_Serif_4 } from 'next/font/google';
import type { ReactNode } from 'react';

import { CONSENT_BOOT_SCRIPT } from '@/lib/analytics/consent';
import { env } from '@/lib/env';
import { BRAND } from '@/lib/seo/metadata';

import { isAnalyticsEnabled } from '@/features/site/SiteShell';

import './globals.css';

/**
 * Two type levels (ADR-0023): Inter Tight frames the page (headlines, titles,
 * intros, navigation, labels) and Source Serif 4 sets the reading text. Both
 * are LCP candidates (headlines on home, body on articles), so both use
 * `optional` without preload: Chrome holds first text render for a preloaded
 * optional font (DSC-0011). Slow first visits may show the metric-matched
 * fallback; never a late swap. Variable files cover every weight used.
 */
const interTight = Inter_Tight({
	variable: '--font-inter-tight',
	subsets: ['latin'],
	display: 'optional',
	preload: false,
});

const sourceSerif = Source_Serif_4({
	variable: '--font-source-serif',
	subsets: ['latin'],
	axes: ['opsz'],
	display: 'optional',
	preload: false,
});

export const metadata: Metadata = {
	metadataBase: new URL(env.siteUrl),
	title: { default: BRAND, template: `%s | ${BRAND}` },
	applicationName: BRAND,
	formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
	themeColor: '#003aa0',
};

/**
 * The document only: fonts, metadata and the consent boot script. The public
 * frame (header, footer, consent banner, analytics) lives in the (site)
 * layout's SiteShell; the staff dashboard (ADR-0027) has its own layout.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html
			lang="id"
			className={`${interTight.variable} ${sourceSerif.variable}`}
			// CONSENT_BOOT_SCRIPT may add data-ffid-consent before hydration.
			suppressHydrationWarning
		>
			{isAnalyticsEnabled() ? (
				<head>
					<script dangerouslySetInnerHTML={{ __html: CONSENT_BOOT_SCRIPT }} />
				</head>
			) : null}
			<body>{children}</body>
		</html>
	);
}
