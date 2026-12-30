import type { Metadata } from 'next';

import { LoanFinder } from '@/components/LoanFinder/LoanFinder';
import { NewsletterSignup } from '@/components/NewsletterSignup/NewsletterSignup';
import { PrSpot } from '@/components/PrSpot/PrSpot';
import { getLatestArticles, getPlacedArticles, getPrArticles } from '@/lib/content/articles';
import { getComparisonSection, getProductsInSection } from '@/lib/content/comparison';
import { getSiteNavigation } from '@/lib/content/navigation';
import { getSiteSettings } from '@/lib/content/site';
import { features } from '@/lib/features';
import { routes } from '@/lib/routes';
import { BRAND, buildMetadata, composeDescription } from '@/lib/seo/metadata';

import { HomeView } from '@/features/home/HomeView';
import { selectHomeStories } from '@/features/home/select';

/** Safety-net window. Keep in sync with REVALIDATE.home (revalidate.test.ts). */
export const revalidate = 60;

/** The comparison section the home finder opens (the owner's widget, ADR-0022). */
const FINDER_SECTION = 'kredit-mobil';

/** Enough for the lead, the picks, six latest and the popular fill-up. */
const LATEST_CANDIDATES = 20;

export async function generateMetadata(): Promise<Metadata> {
	const settings = await getSiteSettings();
	return buildMetadata({
		title: `${BRAND}: ${settings.tagline}`,
		description: composeDescription(
			settings.description,
			'Artikel dan panduan keuangan pribadi: pajak, investasi, asuransi, pinjaman, dan pengelolaan uang sehari-hari.',
		),
		path: routes.home(),
	});
}

export default async function Home() {
	const [navigation, latest, settings, finder, pr, placed] = await Promise.all([
		getSiteNavigation(),
		getLatestArticles(1, LATEST_CANDIDATES),
		getSiteSettings(),
		getComparisonSection(FINDER_SECTION),
		// The rail's PR spot takes the newest PR article (ADR-0024).
		features.ads ? getPrArticles(1) : Promise.resolve(null),
		// CMS-32: the articles an admin has placed on the home (empty by default).
		getPlacedArticles(),
	]);
	const finderProducts = finder ? await getProductsInSection(finder.slug) : [];

	// The lead and the picks follow the admin's placement flags when any are set
	// (Manual Book §6); otherwise this is exactly the curated navigation list, so
	// the home is unchanged. selectHomeStories dedupes by id and keeps order.
	const featured = [placed.banner, ...placed.picks, ...navigation.featuredArticles].filter(
		(article): article is NonNullable<typeof article> => article !== null,
	);

	// Each widget shows only when its flag (and, for the finder, its section) is on.
	const rail = [
		features.ads ? <PrSpot key="pr" article={pr?.items[0] ?? null} /> : null,
		features.newsletter ? <NewsletterSignup key="newsletter" /> : null,
	].filter(Boolean);

	return (
		<HomeView
			heading={`${BRAND}: ${settings.tagline}`}
			stories={selectHomeStories(featured, latest.items)}
			finder={
				finder && finderProducts.length > 0 ? (
					<LoanFinder
						sectionSlug={finder.slug}
						href={routes.comparisonSection(finder.slug)}
						products={finderProducts}
					/>
				) : null
			}
			rail={rail}
			banner={features.ads}
		/>
	);
}
