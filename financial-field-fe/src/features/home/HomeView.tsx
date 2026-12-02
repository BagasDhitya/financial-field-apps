import Link from 'next/link';
import type { ReactNode } from 'react';

import { AdSlot } from '@/components/AdSlot/AdSlot';
import { ArticleCard } from '@/components/ArticleCard/ArticleCard';
import { CmsImage } from '@/components/CmsImage/CmsImage';
import { Container } from '@/components/Container/Container';
import { DateTime } from '@/components/DateTime/DateTime';
import { EmptyState } from '@/components/EmptyState/EmptyState';
import { Icon } from '@/components/Icon/Icon';
import { SectionHeader } from '@/components/SectionHeader/SectionHeader';
import { routes } from '@/lib/routes';
import type { ArticleSummary } from '@/types';

import styles from './HomeView.module.css';
import type { HomeStories } from './select';

export type HomeViewProps = {
	heading: string;
	stories: HomeStories;
	/** The loan finder (FEATURE_COMPARISON), first in the rail; null leaves it out. */
	finder?: ReactNode;
	/** The rest of the rail: the PR spot and the newsletter box, each already gated by its flag. */
	rail?: ReactNode[];
	/** FEATURE_COMPARISON: the commission note above everything (REQ-CMP-010). */
	disclosure?: boolean;
	/** FEATURE_ADS: the banner under the note (ADR-0024). */
	banner?: boolean;
};

/** Why readers can trust the comparisons, as on the reference site (ADR-0028). */
const TRUST_POINTS = [
	'Metodologi transparan',
	'Diperbarui mingguan',
	'Tanpa biaya tersembunyi',
	'Independen',
];

function Lead({ lead, picks }: { lead: ArticleSummary; picks: ArticleSummary[] }) {
	return (
		<section aria-labelledby="sorotan" className={styles.hero}>
			{lead.featuredImage ? (
				<CmsImage image={lead.featuredImage} sizes="100vw" preload decorative fill />
			) : null}
			<div aria-hidden="true" className={styles.shade} />
			<div className={styles.heroCopy}>
				<p className={styles.heroMeta}>
					{lead.primaryCategory ? (
						<span className={`type-kicker ${styles.badge}`}>
							{lead.primaryCategory.name}
						</span>
					) : null}
					<DateTime iso={lead.publishedAt} />
				</p>
				<h2 id="sorotan" className={styles.heroTitle}>
					<Link
						href={routes.article(lead.slug)}
						className={styles.heroLink}
						data-track="select_content"
						data-content-type="home_lead"
						data-item-id={lead.slug}
					>
						{lead.title}
					</Link>
				</h2>
				{lead.leadText ? <p className={styles.heroDek}>{lead.leadText}</p> : null}
				<p className={styles.heroByline}>
					{lead.author ? <span>Oleh {lead.author.fullName}</span> : null}
					<span aria-hidden="true" className={styles.heroMore}>
						Baca cerita <Icon name="arrow-up-right" size={16} />
					</span>
				</p>
			</div>
			{picks.length > 0 ? (
				<ul className={styles.picks}>
					{picks.map((article) => (
						<li key={article.id}>
							<div className={styles.pick}>
								{article.featuredImage ? (
									<span className={styles.pickImage}>
										<CmsImage
											image={article.featuredImage}
											sizes="88px"
											ratio="4/3"
											decorative
										/>
									</span>
								) : null}
								<div className={styles.pickText}>
									<p className={`type-label ${styles.pickLabel}`}>
										Pilihan redaksi
									</p>
									<h3 className={styles.pickTitle}>
										<Link
											href={routes.article(article.slug)}
											className={styles.pickLink}
											data-track="select_content"
											data-content-type="home_featured"
											data-item-id={article.slug}
										>
											{article.title}
										</Link>
									</h3>
								</div>
								<span className={styles.pickIcon} aria-hidden="true">
									<Icon name="arrow-up-right" size={20} />
								</span>
							</div>
						</li>
					))}
				</ul>
			) : null}
		</section>
	);
}

/**
 * The home page (ADR-0028, the reference site): the commission note, the
 * banner, the lead with the editors' picks over its photo, then "Artikel
 * terbaru" and "Populer minggu ini" beside the rail (the loan finder, the PR
 * spot, the newsletter), and "Mengapa Financial Field" last. Cards here trade
 * their frame for a soft shadow.
 */
export function HomeView({
	heading,
	stories,
	finder = null,
	rail = [],
	disclosure = false,
	banner = false,
}: HomeViewProps) {
	const { lead, picks, latest, popular } = stories;
	const hasRail = Boolean(finder) || rail.length > 0;

	return (
		<Container className={styles.root}>
			<h1 className="visually-hidden">{heading}</h1>

			{disclosure ? (
				<p className={`type-meta ${styles.disclosure}`}>
					Financial Field Indonesia dapat menerima komisi dari mitra. Komisi tidak
					memengaruhi urutan atau penilaian produk.{' '}
					<Link
						href={routes.about('pengungkapan-afiliasi')}
						className={styles.disclosureLink}
					>
						Pengungkapan afiliasi
					</Link>
				</p>
			) : null}

			{banner ? (
				<div className={styles.banner}>
					<AdSlot
						size="320x100"
						wideSize="728x90"
						wideFrom={768}
						placement="home-banner"
					/>
				</div>
			) : null}

			{lead ? (
				<Lead lead={lead} picks={picks} />
			) : (
				<EmptyState
					title="Belum ada artikel yang terbit."
					links={[{ label: 'Tentang Financial Field Indonesia', href: routes.about() }]}
				/>
			)}

			{latest.length > 0 || popular.length > 0 || hasRail ? (
				<div className={hasRail ? styles.split : styles.single}>
					<div className={styles.main}>
						{latest.length > 0 ? (
							<section aria-labelledby="terbaru">
								<SectionHeader
									id="terbaru"
									title="Artikel terbaru"
									href={routes.latest()}
								/>
								<ul className={styles.latest}>
									{latest.map((article) => (
										<li key={article.id}>
											<ArticleCard article={article} trackAs="home_latest" />
										</li>
									))}
								</ul>
							</section>
						) : null}
						{popular.length > 0 ? (
							<section aria-labelledby="populer">
								<SectionHeader id="populer" title="Populer minggu ini" />
								<ol className={styles.popular}>
									{popular.map((article) => (
										<li key={article.id}>
											<ArticleCard
												article={article}
												variant="compact"
												trackAs="home_popular"
											/>
										</li>
									))}
								</ol>
							</section>
						) : null}
					</div>
					{hasRail ? (
						<aside
							className={styles.rail}
							aria-label="Bandingkan, sponsor, dan newsletter"
						>
							{finder ? <div className={styles.finder}>{finder}</div> : null}
							{rail}
						</aside>
					) : null}
				</div>
			) : null}

			<section aria-labelledby="kepercayaan">
				<div className={styles.trust}>
					<div className={styles.trustHead}>
						<h2 id="kepercayaan" className={`type-label ${styles.trustTitle}`}>
							Mengapa Financial Field
						</h2>
						<Link
							href={routes.about('metodologi-perbandingan')}
							className={styles.trustLink}
						>
							<span>
								Metodologi perbandingan <Icon name="arrow-right" size={16} />
							</span>
						</Link>
					</div>
					<ul className={styles.trustList}>
						{TRUST_POINTS.map((point) => (
							<li key={point}>
								<Icon name="verified" />
								{point}
							</li>
						))}
					</ul>
				</div>
			</section>
		</Container>
	);
}
