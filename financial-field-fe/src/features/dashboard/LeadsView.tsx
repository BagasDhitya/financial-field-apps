import Link from 'next/link';

import { LEAD_CITIES, LEAD_CONSENT_VERSION, toLeadPayload } from '@/lib/lead';
import { routes } from '@/lib/routes';

import styles from './Dashboard.module.css';
import { PageHead, Panel, Unconnected } from './parts';

/** The proposed `lead` collection (CMS-33, ADR-0025), field by field. */
const LEAD_FIELDS: [field: string, type: string, note: string][] = [
	['full_name', 'string, wajib, ≤ 100', 'Nama sesuai KTP.'],
	['whatsapp', 'string, wajib', 'Format +628…, 9–13 digit setelah +62.'],
	['email', 'email, wajib', 'Disimpan dalam huruf kecil.'],
	['city', 'string, wajib', `Dari daftar kota di formulir (${LEAD_CITIES.length} pilihan).`],
	['financial_product', 'relasi manyToOne ke Financial Product', 'Produk yang diminati.'],
	['provider', 'relasi manyToOne ke Provider', 'Mitra yang dituju.'],
	['consent_partner', 'boolean, wajib, selalu true', 'Persetujuan A: data diteruskan ke mitra.'],
	['consent_marketing', 'boolean, bawaan false', 'Persetujuan B: pemasaran, opsional.'],
	['consent_version', 'string', `Versi teks persetujuan, kini ${LEAD_CONSENT_VERSION}.`],
	['source_path', 'string', 'Halaman tempat formulir dikirim.'],
	['lead_status', 'enum: new, forwarded, contacted, closed', 'Bawaan new.'],
];

/**
 * Leads (ADR-0027): the relay form is a stub (ADR-0025), so there is nothing to
 * list. The page says so and shows the proposed CMS-33 fields instead of
 * sample people.
 */
export function LeadsView() {
	return (
		<>
			<PageHead
				title="Leads"
				lead="Minat pembaca dari formulir “Saya ingin tahu lebih lanjut”. Ini bukan pengajuan kredit."
			/>
			<Unconnected title="Belum ada leads">
				Formulir di situs masih pratinjau: data pembaca tidak dikirim atau disimpan di mana
				pun (ADR-0025). Daftar ini terisi setelah koleksi lead (CMS-33), penerimanya (OQ-53)
				dan aturan retensinya (OQ-54) ditetapkan.
			</Unconnected>
			<Panel
				title="Struktur data lead (usulan CMS-33)"
				link={{ label: 'Lihat contoh struktur', href: routes.dashboard.leadSample() }}
			>
				<div className={styles.tableWrap}>
					<table className={styles.table}>
						<caption className="visually-hidden">Kolom koleksi lead</caption>
						<thead>
							<tr>
								<th scope="col">Kolom</th>
								<th scope="col">Tipe</th>
								<th scope="col">Catatan</th>
							</tr>
						</thead>
						<tbody>
							{LEAD_FIELDS.map(([field, type, note]) => (
								<tr key={field}>
									<td className={styles.code}>{field}</td>
									<td>{type}</td>
									<td>{note}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
				<p className={styles.muted}>
					Pemasaran hanya boleh memakai baris dengan consent_marketing true. Koleksi ini
					diusulkan hanya bisa dibuat publik, tidak pernah dibaca publik.
				</p>
			</Panel>
		</>
	);
}

/**
 * The structure of one lead (ADR-0027): the payload the relay form would send,
 * built by the form's own toLeadPayload from obvious placeholders. Marked
 * "contoh struktur": no person, no real contact.
 */
export function LeadSampleView() {
	const payload = toLeadPayload(
		{
			fullName: 'Nama Contoh',
			whatsapp: '8120000000',
			email: 'nama@contoh.example',
			city: LEAD_CITIES[0],
			consentPartner: true,
			consentMarketing: false,
		},
		{
			productDocumentId: '<documentId produk>',
			providerDocumentId: '<documentId penyedia>',
			sourcePath: '/produk/<slug-produk>',
		},
	);
	return (
		<>
			<PageHead
				title="Contoh struktur lead"
				lead="Bentuk data yang akan dikirim formulir ke CMS. Semua nilai di bawah adalah penanda, bukan data orang."
				back={{ label: 'Leads', href: routes.dashboard.leads() }}
			/>
			<div className={styles.grid2}>
				<Panel title="Payload (contoh struktur)">
					<pre className={styles.pre}>{JSON.stringify(payload, null, 2)}</pre>
					<p className={styles.muted}>
						Dikirim sebagai <span className={styles.code}>POST /api/leads</span> setelah
						koleksi lead tersedia (CMS-33).
					</p>
				</Panel>
				<Panel title="Pengiriman ke mitra">
					<dl className={styles.facts}>
						<div>
							<dt>Penerima</dt>
							<dd>Belum ditetapkan (OQ-53)</dd>
						</div>
						<div>
							<dt>Webhook mitra</dt>
							<dd>Belum dikonfigurasi</dd>
						</div>
						<div>
							<dt>Retensi dan penghapusan</dt>
							<dd>Belum ditetapkan (OQ-54)</dd>
						</div>
					</dl>
					<p className={styles.muted}>
						Kembali ke <Link href={routes.dashboard.leads()}>daftar leads</Link>.
					</p>
				</Panel>
			</div>
		</>
	);
}
