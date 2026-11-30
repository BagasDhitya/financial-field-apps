'use client';

import { useActionState } from 'react';

import { signIn, type SignInState } from './actions';
import styles from './Dashboard.module.css';

const INITIAL: SignInState = { error: null, user: '' };

export type SignInFormProps = {
	/** Where to go after signing in; checked again on the server. */
	next: string;
};

/**
 * The dashboard's sign-in form (ADR-0027 1.1.0): username and password with
 * the browser's autofill names, one error message for both, the username kept
 * after a refusal, and a busy state while the server checks. It posts to a server action, so nothing is kept in
 * the browser except the httpOnly session cookie the server sets.
 */
export function SignInForm({ next }: SignInFormProps) {
	const [state, action, pending] = useActionState(signIn, INITIAL);
	const invalid = state.error !== null;
	return (
		<form action={action} className={styles.loginForm}>
			<input type="hidden" name="ke" value={next} />
			<div className={styles.loginField}>
				<label htmlFor="dashboard-username">Nama pengguna</label>
				<input
					id="dashboard-username"
					name="username"
					type="text"
					autoComplete="username"
					autoCapitalize="none"
					// Kept after a refusal; the form resets to it, the password to empty.
					defaultValue={state.user}
					spellCheck={false}
					required
					aria-invalid={invalid || undefined}
					aria-describedby={invalid ? 'dashboard-signin-error' : undefined}
					className={styles.loginInput}
				/>
			</div>
			<div className={styles.loginField}>
				<label htmlFor="dashboard-password">Kata sandi</label>
				<input
					id="dashboard-password"
					name="password"
					type="password"
					autoComplete="current-password"
					required
					aria-invalid={invalid || undefined}
					aria-describedby={invalid ? 'dashboard-signin-error' : undefined}
					className={styles.loginInput}
				/>
			</div>
			{invalid ? (
				<p id="dashboard-signin-error" role="alert" className={styles.loginError}>
					{state.error}
				</p>
			) : null}
			<button type="submit" className={`button ${styles.loginButton}`} disabled={pending}>
				{pending ? 'Memeriksa…' : 'Masuk'}
			</button>
		</form>
	);
}
