import Link from 'next/link';
import type { ReactNode } from 'react';

import { routes } from '@/lib/routes';

import { signOut } from './actions';
import styles from './Dashboard.module.css';
import { DashboardNav } from './DashboardNav';

export type DashboardShellProps = { children: ReactNode };

/**
 * The staff dashboard's frame (ADR-0027): its own skip link, sidebar, top bar
 * and main, with none of the public site's header, footer, ads, consent
 * banner or analytics. The top bar says plainly that this is a preview on the
 * local demo data, not connected to the CMS; "Keluar" signs out (ADR-0027
 * 1.1.0).
 */
export function DashboardShell({ children }: DashboardShellProps) {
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
				<DashboardNav mode="sidebar" />
				<div className={styles.sidebarFoot}>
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
							Dashboard staf
						</Link>
						<div className={styles.topbarActions}>
							<form action={signOut}>
								<button type="submit" className={styles.signOut}>
									Keluar
								</button>
							</form>
							<DashboardNav mode="sheet" />
						</div>
					</div>
					<p className={styles.notice}>
						<strong>Pratinjau UI.</strong> Data contoh lokal; belum terhubung ke CMS,
						GA4, server iklan, atau sistem leads. Tidak ada yang disimpan.
					</p>
				</header>
				<main id="konten" tabIndex={-1} className={styles.main}>
					{children}
				</main>
			</div>
		</div>
	);
}
