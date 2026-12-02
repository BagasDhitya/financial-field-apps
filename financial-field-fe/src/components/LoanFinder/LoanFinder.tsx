'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';

import { saveAnswers } from '@/lib/comparison/answers';
import { evaluateProducts } from '@/lib/comparison/evaluate';
import { formatPercent } from '@/lib/comparison/format';
import { CAR_PRICES, DEFAULTS, rupiahOption, TENORS } from '@/lib/comparison/options';
import { surveyKindOf } from '@/lib/comparison/surveys';
import { formatRupiah } from '@/lib/format';
import type { FinancialProduct } from '@/types';

import { Icon } from '../Icon/Icon';

import styles from './LoanFinder.module.css';

export type LoanFinderProps = {
	/** The comparison section it opens, e.g. `kredit-mobil`. */
	sectionSlug: string;
	/** Its URL, from routes.comparisonSection. */
	href: string;
	/** The section's products: the live estimate and the number of offers. Empty shows no estimate. */
	products?: FinancialProduct[];
};

/** The down payment as typed, kept to 0–90 % like the comparison survey. */
function downPaymentPercent(value: string): number {
	return Math.min(90, Math.max(0, Number(value) || 0));
}

/**
 * The home page's main widget (ADR-0022, ADR-0028): car price, down payment
 * and tenor, a live estimate of the cheapest fitting offer's monthly
 * instalment (the same rule as the comparison, REQ-CMP-005), then
 * "Bandingkan Sekarang" opens the section's comparison with those answers
 * already filled in. The answers go to sessionStorage, never the URL
 * (REQ-PRIV-005): the fields have no `name`, so even without JavaScript the
 * form only navigates to the section page.
 */
export function LoanFinder({ sectionSlug, href, products = [] }: LoanFinderProps) {
	const router = useRouter();
	const id = useId();
	const [price, setPrice] = useState(DEFAULTS.price);
	const [downPayment, setDownPayment] = useState(String(DEFAULTS.downPayment));
	const [tenor, setTenor] = useState(DEFAULTS.tenor);

	const answers = { price, downPayment: downPaymentPercent(downPayment), tenor };
	const best =
		evaluateProducts(products, surveyKindOf(sectionSlug), answers).fitting.find(
			(result) => result.installment !== null && result.product.loan,
		) ?? null;

	function onSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		saveAnswers(sectionSlug, answers);
		router.push(href);
	}

	return (
		<section className={styles.root} aria-labelledby={`${id}-judul`}>
			<div className={styles.head}>
				<span className={styles.chip}>
					<Icon name="sparkles" size={14} /> Gratis · Tanpa daftar
				</span>
				<h2 id={`${id}-judul`} className={styles.title}>
					<Icon name="car" size={24} /> Cari Kredit Mobil Cocok
				</h2>
				<p className={styles.lead}>
					{products.length > 0
						? `Lihat cicilan termurah dari ${products.length} penawaran dalam 10 detik.`
						: 'Lihat cicilan termurah dalam 10 detik.'}
				</p>
			</div>
			<form className={styles.form} action={href} onSubmit={onSubmit}>
				<div className={styles.fields}>
					<label className={styles.field}>
						<span className={styles.label}>Harga Mobil</span>
						<span className={styles.wrap}>
							<select
								className={styles.control}
								value={price}
								onChange={(event) => setPrice(Number(event.target.value))}
							>
								{CAR_PRICES.map(rupiahOption).map((option) => (
									<option key={option.value} value={option.value}>
										{option.label}
									</option>
								))}
							</select>
							<span className={styles.chevron} aria-hidden="true">
								<Icon name="chevron-down" />
							</span>
						</span>
					</label>
					<label className={styles.field}>
						<span className={styles.label}>Uang Muka (DP)</span>
						<span className={styles.wrap}>
							<input
								className={styles.control}
								type="number"
								inputMode="numeric"
								min={0}
								max={90}
								step={5}
								value={downPayment}
								onChange={(event) => setDownPayment(event.target.value)}
							/>
							<span className={styles.suffix} aria-hidden="true">
								%
							</span>
						</span>
					</label>
					<label className={styles.field}>
						<span className={styles.label}>Tenor Kredit</span>
						<span className={styles.wrap}>
							<select
								className={styles.control}
								value={tenor}
								onChange={(event) => setTenor(Number(event.target.value))}
							>
								{TENORS.map((months) => (
									<option key={months} value={months}>
										{months} Bulan
									</option>
								))}
							</select>
							<span className={styles.chevron} aria-hidden="true">
								<Icon name="chevron-down" />
							</span>
						</span>
					</label>
				</div>
				<div className={styles.estimate} aria-live="polite">
					{best?.product.loan && best.installment !== null && best.principal !== null ? (
						<>
							<span className={styles.estimateLabel}>Estimasi cicilan mulai</span>
							<span className={styles.estimateValue}>
								{formatRupiah(Math.round(best.installment))}
								<span className={styles.estimateUnit}> /bulan</span>
							</span>
							<span className={styles.estimateNote}>
								Pokok {formatRupiah(best.principal)} · bunga{' '}
								{formatPercent(best.product.loan.rateMin)}{' '}
								{best.product.loan.rateType} per tahun. Angka perkiraan.
							</span>
						</>
					) : (
						<span className={styles.estimateLabel}>
							Belum ada penawaran yang cocok. Coba ubah uang muka atau tenor.
						</span>
					)}
				</div>
				<button
					type="submit"
					className={styles.submit}
					data-track="select_content"
					data-content-type="home_finder"
					data-item-id={sectionSlug}
				>
					Bandingkan Sekarang
					<Icon name="arrow-right" size={20} />
				</button>
			</form>
		</section>
	);
}
