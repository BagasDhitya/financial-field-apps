import Link from 'next/link';

import { routes } from '@/lib/routes';

import styles from './Dashboard.module.css';
import { SignInForm } from './SignInForm';

export type SignInViewProps = {
	/** Where to go after signing in. */
	next: string;
	/** False while the account settings are missing or invalid: no sign-in can work. */
	configured: boolean;
};

/**
 * The dashboard's sign-in page (ADR-0027 1.1.0, 1.2.0): the first thing a dashboard
 * link shows without a session. Its own frame on the dashboard's ground, a
 * single card, no sidebar.
 */
export function SignInView({ next, configured }: SignInViewProps) {
	return (
		<div className={styles.loginPage}>
			<a href="#konten" className="skip-link">
				Langsung ke konten
			</a>
			<main id="konten" tabIndex={-1} className={styles.loginMain}>
				<div className={styles.loginCard}>
					<div className={styles.loginBrand}>
						<span className={styles.brandName}>Financial Field Indonesia</span>
						<span className={styles.brandSub}>Dashboard staf</span>
					</div>
					<div className={styles.head}>
						<h1 className={styles.loginTitle}>Masuk</h1>
						<p className={styles.muted}>
							Untuk tim redaksi, pemeriksa, dan operasional.
						</p>
					</div>
					{configured ? null : (
						<p className={styles.loginNotice} role="note">
							Dashboard belum bisa dibuka: nama pengguna dan kata sandi belum diatur
							di server.
						</p>
					)}
					<SignInForm next={next} />
					<p className={styles.loginFoot}>
						Pratinjau UI dengan data contoh lokal; belum terhubung ke CMS.
					</p>
				</div>
				<Link href={routes.home()} className={styles.loginBack}>
					← Kembali ke situs publik
				</Link>
			</main>
		</div>
	);
}
