import { AD_PLACEMENTS, IN_BODY_EVERY, IN_BODY_FIRST, IN_BODY_MIN_PARAGRAPHS } from '@/lib/ads';

import { AD_PLACEMENT_INFO } from './ads';
import styles from './Dashboard.module.css';
import { PageHead, Panel, Unconnected } from './parts';

export type AdsViewProps = { adsEnabled: boolean };

/**
 * Slot iklan (ADR-0027): the placements the site reserves (ADR-0024), with
 * their page, size and rule. No campaign or performance data: there is no ad
 * server yet (OQ-52).
 */
export function AdsView({ adsEnabled }: AdsViewProps) {
	return (
		<>
			<PageHead
				title="Slot iklan"
				lead="Penempatan iklan yang disiapkan di situs. Semua slot masih menampilkan gambar contoh berlabel “Iklan”."
			/>
			<p className={styles.muted}>
				Di lingkungan ini slot iklan{' '}
				<strong>
					{adsEnabled ? 'tampil (FEATURE_ADS aktif)' : 'tidak tampil (FEATURE_ADS mati)'}
				</strong>
				.
			</p>
			<div className={styles.tableWrap}>
				<table className={styles.table}>
					<caption className="visually-hidden">Penempatan iklan</caption>
					<thead>
						<tr>
							<th scope="col">Penempatan</th>
							<th scope="col">Halaman</th>
							<th scope="col">Ukuran</th>
							<th scope="col">Aturan</th>
						</tr>
					</thead>
					<tbody>
						{AD_PLACEMENTS.map((placement) => (
							<tr key={placement}>
								<td className={styles.code}>{placement}</td>
								<td>{AD_PLACEMENT_INFO[placement].page}</td>
								<td>{AD_PLACEMENT_INFO[placement].size}</td>
								<td>{AD_PLACEMENT_INFO[placement].rule}</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			<div className={styles.grid2}>
				<Panel title="Aturan iklan dalam artikel">
					<ul className={styles.list}>
						<li>
							<span>Slot pertama setelah paragraf</span>
							<span className={styles.num}>{IN_BODY_FIRST}</span>
						</li>
						<li>
							<span>Lalu setiap … paragraf</span>
							<span className={styles.num}>{IN_BODY_EVERY}</span>
						</li>
						<li>
							<span>Artikel minimal … paragraf</span>
							<span className={styles.num}>{IN_BODY_MIN_PARAGRAPHS}</span>
						</li>
					</ul>
					<p className={styles.muted}>
						Slot hanya di antara blok teratas, diikuti paragraf atau judul; tidak pernah
						di dalam daftar, tabel, kutipan, FAQ, wawancara, atau video.
					</p>
				</Panel>
				<Panel title="Kinerja kampanye">
					<Unconnected title="Belum terhubung: server iklan">
						Impresi, CTR, dan pendapatan muncul di sini setelah jaringan iklan dipilih
						(OQ-52). Tidak ada angka contoh.
					</Unconnected>
				</Panel>
			</div>
		</>
	);
}
