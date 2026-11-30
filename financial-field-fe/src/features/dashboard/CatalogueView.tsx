import Link from 'next/link';

import { ProviderLogo } from '@/components/ProviderLogo/ProviderLogo';
import {
	formatAmountRange,
	formatPercent,
	formatRateRange,
	formatTenorRange,
	rateTypeLabel,
} from '@/lib/comparison/format';
import { formatDateWib, formatRupiah } from '@/lib/format';
import { withUtm } from '@/lib/outbound';
import { routes } from '@/lib/routes';
import type { FinancialProduct } from '@/types';

import styles from './Dashboard.module.css';
import { PageHead, Panel, Stats } from './parts';

function hostOf(url: string | null): string | null {
	if (!url) {
		return null;
	}
	try {
		return new URL(url).host.replace(/^www\./, '');
	} catch {
		// Not a URL: the outbound guard already dropped it on the public pages.
		return null;
	}
}

/** The outbound link with its UTM tags, as the public pages build it (REQ-INT-003). */
function utmPreview(product: FinancialProduct): string | null {
	return product.officialUrl && product.section
		? withUtm(product.officialUrl, product.section.slug, product.slug)
		: null;
}

export type CatalogueViewProps = { products: FinancialProduct[]; providerCount: number };

/**
 * Katalog produk (ADR-0027): every product of the comparison catalogue with
 * its section, provider, terms, partner flag and outbound link. Read only:
 * the catalogue is edited in Strapi by Admin and Superadmin (REQ-AUTH-003).
 */
export function CatalogueView({ products, providerCount }: CatalogueViewProps) {
	const partners = products.filter((product) => product.isPartner).length;
	return (
		<>
			<PageHead
				title="Katalog produk"
				lead="Produk perbandingan dengan syarat yang dipublikasikan penyedianya. Data contoh fiktif; penyuntingan di Strapi."
			/>
			<Stats
				label="Katalog"
				items={[
					{ label: 'Produk', value: products.length },
					{ label: 'Produk mitra (PR)', value: partners, note: 'is_partner (CMS-25)' },
					{ label: 'Penyedia', value: providerCount },
				]}
			/>
			<div className={styles.tableWrap}>
				<table className={styles.table}>
					<caption className="visually-hidden">Produk di katalog perbandingan</caption>
					<thead>
						<tr>
							<th scope="col">Produk</th>
							<th scope="col">Bagian</th>
							<th scope="col">Bunga</th>
							<th scope="col">Tenor</th>
							<th scope="col">Mitra</th>
							<th scope="col">Situs resmi</th>
						</tr>
					</thead>
					<tbody>
						{products.map((product) => (
							<tr key={product.id}>
								<td>
									<Link href={routes.dashboard.product(product.slug)}>
										{product.title}
									</Link>
									<span className={styles.cellSub}>{product.provider.name}</span>
								</td>
								<td>{product.section?.name ?? '—'}</td>
								<td>
									{product.loan
										? `${formatRateRange(product.loan)} ${rateTypeLabel(product.loan).toLowerCase()}`
										: '—'}
								</td>
								<td>{product.loan ? formatTenorRange(product.loan) : '—'}</td>
								<td>
									{product.isPartner ? (
										<span className={styles.badgeInk}>PR</span>
									) : (
										<span className={styles.muted}>—</span>
									)}
								</td>
								<td>{hostOf(product.officialUrl) ?? '—'}</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</>
	);
}

export type ProductDetailViewProps = { product: FinancialProduct };

/**
 * One product, read only (ADR-0027): its published terms, the partner flag,
 * the data check date and the outbound link with UTM tags as the public
 * comparison builds it.
 */
export function ProductDetailView({ product }: ProductDetailViewProps) {
	const loan = product.loan;
	const utm = utmPreview(product);
	return (
		<>
			<PageHead
				title={product.title}
				lead={product.summary ?? undefined}
				back={{ label: 'Katalog produk', href: routes.dashboard.catalogue() }}
			/>
			<div className={styles.grid2}>
				<Panel title="Syarat yang dipublikasikan">
					<dl className={styles.facts}>
						<div>
							<dt>Bagian</dt>
							<dd>{product.section?.name ?? '—'}</dd>
						</div>
						{loan ? (
							<>
								<div>
									<dt>Bunga</dt>
									<dd>
										{formatRateRange(loan)} {rateTypeLabel(loan).toLowerCase()}
									</dd>
								</div>
								<div>
									<dt>Tenor</dt>
									<dd>{formatTenorRange(loan)}</dd>
								</div>
								<div>
									<dt>Plafon</dt>
									<dd>{formatAmountRange(loan)}</dd>
								</div>
								{loan.downPaymentMin !== null ? (
									<div>
										<dt>Uang muka minimum</dt>
										<dd>{formatPercent(loan.downPaymentMin)}</dd>
									</div>
								) : null}
								{loan.fees ? (
									<div>
										<dt>Biaya</dt>
										<dd>{loan.fees}</dd>
									</div>
								) : null}
							</>
						) : null}
						{product.minIncome !== null ? (
							<div>
								<dt>Penghasilan minimum</dt>
								<dd>{formatRupiah(product.minIncome)} / bulan</dd>
							</div>
						) : null}
						<div>
							<dt>Data dicek</dt>
							<dd>{formatDateWib(product.dataCheckedAt) ?? '—'}</dd>
						</div>
					</dl>
				</Panel>
				<div className={styles.side}>
					<Panel title="Penyedia">
						<ProviderLogo provider={product.provider} />
						<p className={styles.muted}>{product.provider.name}</p>
						<p className={styles.muted}>
							Produk mitra (PR): <strong>{product.isPartner ? 'ya' : 'tidak'}</strong>
						</p>
					</Panel>
					<Panel title="Tautan keluar">
						{utm ? (
							<p className={styles.code}>{utm}</p>
						) : (
							<p className={styles.muted}>
								Tidak ada situs resmi yang lolos pemeriksaan.
							</p>
						)}
						<p className={styles.muted}>
							Halaman publik:{' '}
							<Link href={routes.product(product.slug)}>
								{routes.product(product.slug)}
							</Link>
						</p>
					</Panel>
				</div>
			</div>
		</>
	);
}
