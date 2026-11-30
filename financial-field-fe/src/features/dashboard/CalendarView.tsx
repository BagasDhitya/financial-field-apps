import Link from 'next/link';

import { routes } from '@/lib/routes';
import type { ArticleSummary } from '@/types';

import styles from './Dashboard.module.css';
import { PageHead } from './parts';
import { buildMonth, shiftMonth } from './select';

const WEEKDAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

const MONTH_NAME = new Intl.DateTimeFormat('id-ID', {
	month: 'long',
	year: 'numeric',
	timeZone: 'UTC',
});

function monthLabel(month: string): string {
	const [year, index] = month.split('-').map(Number);
	return MONTH_NAME.format(new Date(Date.UTC(year ?? 1970, (index ?? 1) - 1, 1)));
}

export type CalendarViewProps = { month: string; articles: ArticleSummary[] };

/**
 * Kalender redaksi (ADR-0027): a month of publications, Monday first, by
 * publication date in Jakarta time. It shows what was published; scheduling
 * and auto-publish wait for the CMS (no scheduler on the frontend).
 */
export function CalendarView({ month, articles }: CalendarViewProps) {
	const weeks = buildMonth(month, articles);
	const total = weeks.flat().reduce((sum, day) => sum + (day?.articles.length ?? 0), 0);

	return (
		<>
			<PageHead
				title="Kalender redaksi"
				lead="Artikel menurut tanggal terbit (WIB). Penjadwalan terbit otomatis belum ada; ini hanya membaca."
			/>
			<nav className={styles.paging} aria-label="Pilih bulan">
				<p className={styles.muted}>
					<strong>{monthLabel(month)}</strong> · {total} artikel
				</p>
				<div className={styles.pagingLinks}>
					<Link
						href={routes.dashboard.calendar(shiftMonth(month, -1))}
						className={styles.chip}
					>
						← {monthLabel(shiftMonth(month, -1))}
					</Link>
					<Link
						href={routes.dashboard.calendar(shiftMonth(month, 1))}
						className={styles.chip}
					>
						{monthLabel(shiftMonth(month, 1))} →
					</Link>
				</div>
			</nav>
			<div className={styles.calendarWrap}>
				<table className={styles.calendar}>
					<caption className="visually-hidden">
						Artikel terbit, {monthLabel(month)}
					</caption>
					<thead>
						<tr>
							{WEEKDAYS.map((day) => (
								<th key={day} scope="col">
									{day}
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{weeks.map((week) => (
							<tr key={week.find((day) => day)?.day ?? 'pekan'}>
								{week.map((day, index) =>
									day ? (
										<td key={day.day}>
											<span className={styles.dayNumber}>
												{Number(day.day.slice(8))}
											</span>
											{day.articles.length > 0 ? (
												<ul className={styles.dayItems}>
													{day.articles.map((article) => (
														<li key={article.id}>
															<Link
																href={routes.dashboard.article(
																	article.slug,
																)}
															>
																{article.title}
															</Link>
														</li>
													))}
												</ul>
											) : null}
										</td>
									) : (
										<td key={`kosong-${index}`} aria-hidden="true" />
									),
								)}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</>
	);
}
