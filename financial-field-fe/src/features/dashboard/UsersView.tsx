import type { WriterProfileRow } from '@/lib/content/authors';

import styles from './Dashboard.module.css';
import { PageHead, Panel } from './parts';
import { PERMISSIONS, ROLES, SALES_ROLE, TRANSITIONS, type Permission } from './roles';

function Cell({ permission }: { permission: Permission }) {
	if (permission.allowed === null) {
		return <span className={styles.muted}>tidak berlaku</span>;
	}
	return (
		<>
			<span className={permission.allowed ? styles.badgeYes : styles.badgeNo}>
				{permission.allowed ? 'Ya' : 'Tidak'}
			</span>
			{permission.note ? <span className={styles.cellSub}>{permission.note}</span> : null}
		</>
	);
}

export type UsersViewProps = { writers: WriterProfileRow[] };

/**
 * Pengguna & peran (ADR-0027): the roles, the permission matrix and the
 * approval states exactly as SPC-auth-and-permissions §1–3, and the writer
 * profiles with their article counts. No user accounts: staff log in to
 * Strapi Admin, which enforces the matrix on the server.
 */
export function UsersView({ writers }: UsersViewProps) {
	return (
		<>
			<PageHead
				title="Pengguna & peran"
				lead="Peran redaksi dan hak aksesnya. Akun staf dikelola di Strapi Admin; halaman ini tidak membuat atau mengubah akun."
			/>
			<Panel title="Peran">
				<ul className={styles.list}>
					{ROLES.map((role) => (
						<li key={role.key}>
							<span>
								<strong>{role.label}</strong>
								<span className={styles.cellSub}>{role.who}</span>
							</span>
							<span className={styles.badge}>Strapi: {role.strapi}</span>
						</li>
					))}
					<li>
						<span>
							<strong>{SALES_ROLE.label}</strong>
							<span className={styles.cellSub}>{SALES_ROLE.who}</span>
						</span>
						<span className={styles.badge}>Belum ada</span>
					</li>
				</ul>
			</Panel>
			<Panel title="Matriks hak akses">
				<div className={styles.tableWrap}>
					<table className={styles.table}>
						<caption className="visually-hidden">Hak akses per peran</caption>
						<thead>
							<tr>
								<th scope="col">Aksi</th>
								{ROLES.map((role) => (
									<th key={role.key} scope="col">
										{role.label}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{PERMISSIONS.map((row) => (
								<tr key={row.action}>
									<th scope="row">{row.action}</th>
									{ROLES.map((role) => (
										<td key={role.key}>
											<Cell permission={row.cells[role.key]} />
										</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
				</div>
				<p className={styles.muted}>
					Artikel tidak terbit tanpa persetujuan Admin atau Superadmin (ADR-0003).
					Pemeriksa CFP mencatat pemeriksaan fakta, tetapi tidak menyetujui atau
					menerbitkan.
				</p>
			</Panel>
			<Panel title="Alur status artikel">
				<div className={styles.tableWrap}>
					<table className={styles.table}>
						<caption className="visually-hidden">Perpindahan status</caption>
						<thead>
							<tr>
								<th scope="col">Dari</th>
								<th scope="col">Ke</th>
								<th scope="col">Oleh</th>
							</tr>
						</thead>
						<tbody>
							{TRANSITIONS.map(([from, to, by]) => (
								<tr key={`${from}-${to}-${by}`}>
									<td>{from}</td>
									<td>{to}</td>
									<td>{by}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</Panel>
			<Panel title="Profil penulis dan peninjau">
				<div className={styles.tableWrap}>
					<table className={styles.table}>
						<caption className="visually-hidden">Profil penulis</caption>
						<thead>
							<tr>
								<th scope="col">Nama</th>
								<th scope="col">Peran</th>
								<th scope="col" className={styles.num}>
									Ditulis
								</th>
								<th scope="col" className={styles.num}>
									Ditinjau
								</th>
							</tr>
						</thead>
						<tbody>
							{writers.map((writer) => (
								<tr key={writer.id}>
									<td>
										{writer.fullName}
										{writer.credentials ? (
											<span className={styles.cellSub}>
												{writer.credentials}
											</span>
										) : null}
									</td>
									<td>{writer.roleTitle ?? '—'}</td>
									<td className={styles.num}>{writer.written}</td>
									<td className={styles.num}>{writer.reviewed}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</Panel>
		</>
	);
}
