import Link from 'next/link';
import type { ReactNode } from 'react';

import type { DashboardRole } from '@/lib/dashboard-roles';
import { routes } from '@/lib/routes';

import { signOut } from './actions';
import styles from './Dashboard.module.css';
import { DashboardNav } from './DashboardNav';

export type DashboardShellProps = { children: ReactNode; role: DashboardRole; username: string };

const ROLE_LABELS: Record<DashboardRole, string> = {
	writer: 'Penulis',
	cfp: 'Pemeriksa CFP',
	admin: 'Admin',
};

/**
 * The staff dashboard's frame: its own skip link, sidebar,
 * top bar and main, with none of the public site's header, footer, ads,
 * consent banner or analytics. The menu follows the signed-in role. The top
 * bar says plainly that this is a preview on the local demo data, not
 * connected to the CMS; "Keluar" signs out.
 */
export function DashboardShell({ children, role, username }: DashboardShellProps) {
	return (
		<div className={styles.app}>
			<a href="#konten" className="skip-link">
				Langsung ke konten
			</a>
			<aside className={styles.sidebar}>
				<Link href={routes.dashboard.home()} className={styles.brand}>
					<span className={styles.brandName}>Financial Field Indonesia</span>
					<span className={styles.brandSub}>Dashboard staf</span>
				</Link>
				<DashboardNav mode="sidebar" role={role} />
				<div className={styles.sidebarFoot}>
					<p className={styles.whoami}>
						Masuk sebagai <strong>{ROLE_LABELS[role]}</strong>
						<span className={styles.whoamiUser}>{username}</span>
					</p>
					<form action={signOut}>
						<button type="submit" className={styles.signOut}>
							Keluar
						</button>
					</form>
					<Link href={routes.home()} className={styles.publicLink}>
						Ke situs publik
					</Link>
				</div>
			</aside>
			<div className={styles.column}>
				<header className={styles.topbar}>
					<div className={styles.topbarRow}>
						<Link href={routes.dashboard.home()} className={styles.topbarBrand}>
							Dashboard staf · {ROLE_LABELS[role]}
						</Link>
						<div className={styles.topbarActions}>
							<form action={signOut}>
								<button type="submit" className={styles.signOut}>
									Keluar
								</button>
							</form>
							<DashboardNav mode="sheet" role={role} />
						</div>
					</div>
					<p className={styles.notice}>
						<strong>Pratinjau UI.</strong> Data contoh lokal; belum terhubung ke CMS,
						GA4, server iklan, atau sistem leads. Perubahan hanya tersimpan sementara di
						peladen dan hilang saat dimulai ulang.
					</p>
				</header>
				<main id="konten" tabIndex={-1} className={styles.main}>
					{children}
				</main>
			</div>
		</div>
	);
}
