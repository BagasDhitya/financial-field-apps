import type { ReactNode } from 'react';

import {
	articleFixture,
	checker,
	dialogueFixture,
	harnessNow,
	menuFixture,
	productFixture,
	summary,
	videoFixture,
	writer,
} from '@/components/__fixtures__/domain';
import { AdPopup } from '@/components/AdPopup/AdPopup';
import { AdSlot } from '@/components/AdSlot/AdSlot';
import { ArticleBody } from '@/components/ArticleBody/ArticleBody';
import { ArticleCard } from '@/components/ArticleCard/ArticleCard';
import { AuthorBox } from '@/components/AuthorBox/AuthorBox';
import { Breadcrumbs } from '@/components/Breadcrumbs/Breadcrumbs';
import { Byline } from '@/components/Byline/Byline';
import { ComparisonDisclosure } from '@/components/ComparisonDisclosure/ComparisonDisclosure';
import { ComparisonTool } from '@/components/ComparisonTool/ComparisonTool';
import { Container } from '@/components/Container/Container';
import { CorrectionNotice } from '@/components/CorrectionNotice/CorrectionNotice';
import { EmptyState } from '@/components/EmptyState/EmptyState';
import { FaqList } from '@/components/FaqList/FaqList';
import { InstallmentCalculator } from '@/components/InstallmentCalculator/InstallmentCalculator';
import { InterviewDialogue } from '@/components/InterviewDialogue/InterviewDialogue';
import { KeyTakeaways } from '@/components/KeyTakeaways/KeyTakeaways';
import { AdLabel, Kicker, PrLabel } from '@/components/Kicker/Kicker';
import { LeadRelayForm } from '@/components/LeadRelayForm/LeadRelayForm';
import { LoanFinder } from '@/components/LoanFinder/LoanFinder';
import { NewsletterSignup } from '@/components/NewsletterSignup/NewsletterSignup';
import { OutboundLink } from '@/components/OutboundLink/OutboundLink';
import { Pagination } from '@/components/Pagination/Pagination';
import { PartnerLinks } from '@/components/PartnerLinks/PartnerLinks';
import { PersonMark } from '@/components/PersonMark/PersonMark';
import { PrimaryNav } from '@/components/PrimaryNav/PrimaryNav';
import { ProviderLogo } from '@/components/ProviderLogo/ProviderLogo';
import { PrRecommendations, PrTopCard } from '@/components/PrProducts/PrProducts';
import { PrSpot } from '@/components/PrSpot/PrSpot';
import { ReviewerList } from '@/components/ReviewerList/ReviewerList';
import { RiverItem } from '@/components/RiverItem/RiverItem';
import { SearchField } from '@/components/SearchField/SearchField';
import { SectionHeader } from '@/components/SectionHeader/SectionHeader';
import { SourcesList } from '@/components/SourcesList/SourcesList';
import { SponsorDisclosure } from '@/components/SponsorDisclosure/SponsorDisclosure';
import { TagList } from '@/components/TagList/TagList';
import { TopicNav } from '@/components/TopicNav/TopicNav';
import { VerifiedMark } from '@/components/VerifiedMark/VerifiedMark';
import { VerifiedNotice } from '@/components/VerifiedNotice/VerifiedNotice';
import { VideoEmbed } from '@/components/VideoEmbed/VideoEmbed';

import styles from './HarnessView.module.css';

function Specimen({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className={styles.specimen} aria-label={title}>
			<h2 className={`type-label ${styles.title}`}>{title}</h2>
			{children}
		</section>
	);
}

/** Component harness (conventions W9): every variant and state in one place. */
const leadProduct = {
	productId: 'product-1',
	productSlug: 'contoh-penyedia-kredit-mobil',
	productTitle: 'Kredit Mobil Contoh',
	providerId: 'provider-1',
	providerName: 'Penyedia Contoh',
};

export function HarnessView() {
	const pr = summary({
		id: 'pr',
		articleType: 'pr_article',
		title: 'Contoh artikel bersponsor',
	});
	const noImage = summary({
		id: 'noimg',
		author: null,
		primaryCategory: null,
		title: 'Kartu tanpa gambar, penulis, dan kategori',
	});
	const interview = (id: string, title: string, withImage = true) =>
		summary({
			id,
			title,
			articleType: 'interview',
			featuredImage: withImage
				? {
						url: '/images/kategori/karier.png',
						alternativeText: null,
						width: 1600,
						height: 900,
						mime: 'image/png',
					}
				: null,
		});
	const withVideo = (id: string, title: string) =>
		summary({
			id,
			title,
			video: { provider: videoFixture.provider, id: videoFixture.id },
			featuredImage: {
				url: '/images/kategori/pajak.png',
				alternativeText: null,
				width: 1600,
				height: 900,
				mime: 'image/png',
			},
		});

	return (
		<Container className={styles.root}>
			<h1>Harness komponen</h1>
			<Specimen title="ArticleCard — lead / standard / compact / text">
				<div className={styles.cards}>
					<ArticleCard article={summary()} variant="lead" headingLevel={2} />
					<ArticleCard article={summary({ id: 's' })} />
					<ArticleCard article={pr} />
					<ArticleCard article={noImage} />
					<ArticleCard article={summary({ id: 'c' })} variant="compact" />
					<ArticleCard article={summary({ id: 't' })} variant="text" />
				</div>
			</Specimen>
			<Specimen title="ArticleCard — video: featured image + mark / still / compact / text">
				<div className={styles.cards}>
					<ArticleCard article={withVideo('v1', 'Artikel dengan video di daftar')} />
					<ArticleCard
						article={withVideo('v2', 'Artikel dengan video di bagian Video')}
						media="video"
					/>
					<ArticleCard
						article={withVideo('v3', 'Video, kartu ringkas')}
						variant="compact"
					/>
					<ArticleCard article={withVideo('v4', 'Video, kartu teks')} variant="text" />
				</div>
			</Specimen>
			<Specimen title="ArticleCard — interview: mark on the image / compact / text">
				<div className={styles.cards}>
					<ArticleCard article={interview('i1', 'Wawancara: kartu dengan gambar')} />
					<ArticleCard
						article={interview('i2', 'Wawancara: kartu ringkas')}
						variant="compact"
					/>
					<ArticleCard
						article={interview('i3', 'Kartu teks tanpa awalan Wawancara', false)}
						variant="text"
					/>
				</div>
			</Specimen>
			<Specimen title="InterviewDialogue — left and right, with and without a role (CMS-31)">
				<InterviewDialogue turns={dialogueFixture} />
			</Specimen>
			<Specimen title="VideoEmbed — still and play button; the player loads on click">
				<VideoEmbed video={videoFixture} articleId="harness" />
			</Specimen>
			<Specimen title="Kicker / PR label / Video label / Wawancara label">
				<Kicker category={summary().primaryCategory} />
				<Kicker category={summary().primaryCategory} isPr />
				<Kicker category={summary().primaryCategory} isVideo />
				<Kicker category={summary().primaryCategory} isInterview />
				<PrLabel size="large" />
			</Specimen>
			<Specimen title="RiverItem">
				<ul className={styles.plain}>
					<RiverItem article={summary()} now={harnessNow} />
					<RiverItem
						article={summary({
							id: 'old',
							publishedAt: '2026-10-20T03:00:00Z',
						})}
						now={harnessNow}
					/>
					<RiverItem article={pr} now={harnessNow} />
					<RiverItem article={withVideo('rv', 'Baris dengan video')} now={harnessNow} />
					<RiverItem
						article={interview('ri', 'Wawancara: baris di Terbaru', false)}
						now={harnessNow}
					/>
				</ul>
			</Specimen>
			<Specimen title="SectionHeader">
				<SectionHeader title="Terbaru" href="/terbaru" />
			</Specimen>
			<Specimen title="Byline — with and without reviewer">
				<Byline
					author={writer}
					reviewer={checker}
					lastReviewedAt={articleFixture.lastReviewedAt}
					publishedAt="2026-10-01T03:00:00Z"
					contentUpdatedAt="2026-11-02T03:00:00Z"
					readingMinutes={4}
				/>
				<Byline
					author={writer}
					reviewer={checker}
					lastReviewedAt={null}
					publishedAt="2026-10-01T03:00:00Z"
					contentUpdatedAt={null}
					readingMinutes={1}
				/>
			</Specimen>
			<Specimen title="Article extras">
				<SponsorDisclosure
					sponsor={{
						name: 'Sponsor Contoh',
						url: 'https://example.com',
						disclosure: null,
					}}
					defaultText="Artikel ini adalah konten bersponsor."
				/>
				<KeyTakeaways items={articleFixture.keyTakeaways} />
				<ArticleBody body={articleFixture.body} siteOrigin="http://localhost:3000" />
				<FaqList items={articleFixture.faq} />
				<CorrectionNotice corrections={articleFixture.corrections} />
				<SourcesList sources={articleFixture.sources} />
				<TagList tags={articleFixture.tags} />
			</Specimen>
			<Specimen title="Breadcrumbs / Pagination">
				<Breadcrumbs
					items={[
						{ label: 'Beranda', href: '/' },
						{ label: 'Pajak', href: '/kategori/pajak' },
						{ label: 'Artikel', href: '/artikel/x' },
					]}
				/>
				<Pagination page={4} pageCount={9} hrefFor={(page) => `/terbaru/halaman/${page}`} />
			</Specimen>
			<Specimen title="PrimaryNav / TopicNav — the header's two rows (ADR-0028)">
				<PrimaryNav
					links={menuFixture.links.filter((link) => !link.highlighted)}
					label="Contoh menu utama"
				/>
				<TopicNav topics={menuFixture.topics} label="Contoh topik" />
			</Specimen>
			<Specimen title="VerifiedNotice / VerifiedMark / AuthorBox / PersonMark / ReviewerList">
				<VerifiedNotice reviewer={checker} reviewedAt={articleFixture.lastReviewedAt} />
				<VerifiedMark />
				<AuthorBox person={writer} role="Penulis" />
				<AuthorBox person={checker} role="Peninjau" />
				<PersonMark person={checker} size={72} />
				<ReviewerList reviewers={[checker]} />
			</Specimen>
			<Specimen title="Home rail — LoanFinder / PrSpot / AdSlot / NewsletterSignup">
				<LoanFinder
					sectionSlug="kredit-mobil"
					href="/bandingkan/kredit-mobil"
					products={[productFixture]}
				/>
				<PrSpot article={summary({ id: 'pr', slug: 'pr', articleType: 'pr_article' })} />
				<AdSlot placement="home-rail" />
				<NewsletterSignup />
			</Specimen>
			<Specimen title="Ads (ADR-0024) — AdSlot sizes / AdLabel / PrLabel">
				<AdLabel />
				<PrLabel />
				<AdSlot size="300x250" placement="article-body" />
				<AdSlot size="300x250" wideSize="300x600" placement="article-rail" />
				<AdSlot size="728x90" placement="article-body" />
				<AdSlot size="320x100" placement="article-popup" />
			</Specimen>
			<Specimen title="Ads — ArticleBody with the in-body slot (after paragraph 3, then every 6)">
				<ArticleBody
					body={Array.from({ length: 10 }, (_, index) => ({
						type: 'paragraph',
						children: [
							{ type: 'text', text: `Paragraf ${index + 1} contoh isi artikel.` },
						],
					}))}
					siteOrigin="http://localhost:3000"
					inBodyAd={<AdSlot placement="article-body" />}
				/>
			</Specimen>
			<Specimen title="Ads — PartnerLinks (Dari mitra media)">
				<PartnerLinks
					articleSlug="contoh-artikel"
					links={[
						{
							outlet: 'Kabar Ekonomi (contoh)',
							title: 'Suku bunga acuan dan dampaknya pada cicilan rumah',
							url: 'https://kabar-ekonomi.example.com/a',
						},
						{
							outlet: 'Warta Bisnis (contoh)',
							title: 'Lima kebiasaan keuangan pekerja muda',
							url: 'https://warta-bisnis.example.com/b',
						},
					]}
				/>
			</Specimen>
			<Specimen title="Ads — AdPopup, open (box from 1024 px, bottom bar below)">
				<AdPopup preview />
			</Specimen>
			<Specimen title="Ads — PrTopCard / PrRecommendations (comparison section)">
				<PrTopCard
					product={{ ...productFixture, isPartner: true }}
					sectionSlug="kredit-mobil"
				/>
				<PrRecommendations
					products={[
						{ ...productFixture, isPartner: true },
						{
							...productFixture,
							id: 'product-2',
							slug: 'contoh-kedua',
							isPartner: true,
						},
					]}
					sectionSlug="kredit-mobil"
				/>
			</Specimen>
			<Specimen title="Comparison — ProviderLogo / OutboundLink / ComparisonDisclosure / ComparisonTool">
				<ProviderLogo provider={productFixture.provider} size="large" />
				<OutboundLink
					href={productFixture.officialUrl ?? 'https://example.com'}
					section="kredit-mobil"
					productSlug={productFixture.slug}
					providerName={productFixture.provider.name}
				/>
				<ComparisonDisclosure demo />
				<ComparisonTool
					sectionSlug="harness-kredit-mobil"
					sectionName="Kredit Mobil"
					kind="car"
					products={[productFixture]}
				/>
			</Specimen>
			<Specimen title="LeadRelayForm (ADR-0025) — closed (button and text triggers)">
				<LeadRelayForm product={leadProduct} />
				<LeadRelayForm product={leadProduct} variant="text" />
			</Specimen>
			<Specimen title="LeadRelayForm — open (empty)">
				<LeadRelayForm product={leadProduct} preview="open" />
			</Specimen>
			<Specimen title="LeadRelayForm — invalid (errors under each field, Kirim disabled)">
				<LeadRelayForm product={leadProduct} preview="invalid" />
			</Specimen>
			<Specimen title="LeadRelayForm — ready (all valid, consent A ticked)">
				<LeadRelayForm product={leadProduct} preview="ready" />
			</Specimen>
			<Specimen title="LeadRelayForm — success">
				<LeadRelayForm product={leadProduct} preview="success" />
			</Specimen>
			<Specimen title="InstallmentCalculator">
				<InstallmentCalculator />
			</Specimen>
			<Specimen title="SearchField / EmptyState">
				<SearchField variant="full" id="harness-search" />
				<EmptyState
					title="Belum ada artikel di Pajak."
					links={[{ label: 'Artikel terbaru', href: '/terbaru' }]}
				/>
			</Specimen>
		</Container>
	);
}
