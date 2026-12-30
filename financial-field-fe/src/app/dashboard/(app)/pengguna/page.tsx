import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { currentWorkflowSession } from '@/lib/workflow/session';
import { workflowClient } from '@/lib/workflow/source';

import styles from '@/features/dashboard/Dashboard.module.css';
import { PageHead, Panel } from '@/features/dashboard/parts';
import { createUserAction, updateUserAction } from '@/features/dashboard/workflow/actions';
import { ActionButton, ActionForm, SubmitButton } from '@/features/dashboard/workflow/forms';

export const metadata: Metadata = { title: 'Akun pengguna' };

const ROLE_LABEL: Record<string, string> = {
	writer: 'Penulis',
	cfp: 'Peninjau (CFP)',
	admin: 'Admin',
};

/** Admin: account management — list staff and add writer/CFP accounts (Manual Book §1). */
export default async function UsersPage() {
	const session = await currentWorkflowSession();
	if (!session) {
		return null;
	}
	if (session.role !== 'admin') {
		notFound();
	}
	const users = await workflowClient().listUsers(session);

	return (
		<>
			<PageHead title="Akun pengguna" lead="Kelola akun penulis dan peninjau." />
			<div className={styles.grid2}>
				<Panel title="Daftar akun">
					<div className={styles.tableWrap}>
						<table className={styles.table}>
							<thead>
								<tr>
									<th>Nama</th>
									<th>Email</th>
									<th>Peran</th>
									<th>Status</th>
									<th>
										<span className="visually-hidden">Aksi</span>
									</th>
								</tr>
							</thead>
							<tbody>
								{users.length === 0 ? (
									<tr>
										<td colSpan={5} className={styles.muted}>
											Belum ada akun.
										</td>
									</tr>
								) : (
									users.map((user) => (
										<tr key={user.id}>
											<td>
												{user.writer_profile?.full_name ?? user.username}
											</td>
											<td>{user.email}</td>
											<td>
												{user.role
													? (ROLE_LABEL[user.role] ?? user.role)
													: '—'}
											</td>
											<td>{user.blocked ? 'Diblokir' : 'Aktif'}</td>
											<td>
												<ActionButton
													action={updateUserAction}
													hidden={{
														id: String(user.id),
														blocked: user.blocked ? 'false' : 'true',
													}}
													label={user.blocked ? 'Aktifkan' : 'Blokir'}
													variant={user.blocked ? 'secondary' : 'danger'}
													confirm={
														user.blocked
															? `Aktifkan kembali akun ${user.email}?`
															: `Blokir akun ${user.email}? Pengguna tidak akan bisa masuk.`
													}
												/>
											</td>
										</tr>
									))
								)}
							</tbody>
						</table>
					</div>
				</Panel>
				<Panel title="Tambah akun">
					<ActionForm action={createUserAction} okText="Akun dibuat.">
						<label className={styles.wfLabel}>
							Nama lengkap
							<input name="full_name" className={styles.wfInput} required />
						</label>
						<label className={styles.wfLabel}>
							Email
							<input type="email" name="email" className={styles.wfInput} required />
						</label>
						<label className={styles.wfLabel}>
							Kata sandi sementara
							<input
								type="text"
								name="password"
								className={styles.wfInput}
								required
							/>
						</label>
						<label className={styles.wfLabel}>
							Peran
							<select name="role" className={styles.wfInput} defaultValue="writer">
								<option value="writer">Penulis</option>
								<option value="cfp">Peninjau (CFP)</option>
							</select>
						</label>
						<SubmitButton>Buat akun</SubmitButton>
					</ActionForm>
				</Panel>
			</div>
		</>
	);
}
