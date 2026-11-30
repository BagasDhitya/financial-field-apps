/**
 * Editorial roles, states and permissions exactly as SPC-auth-and-permissions
 * §1–3 (ADR-0003). The dashboard only shows them (ADR-0027): Strapi enforces
 * them on the server (REQ-EDIT-001/002), and every action here is a disabled
 * preview.
 */

/** The roles a preview can take, in SPC-auth §1 order. Sales joins in Phase 4. */
export const ROLES = [
	{ key: 'penulis', label: 'Penulis', strapi: 'Writer', who: 'Penulis konten, sering lepas' },
	{
		key: 'pemeriksa',
		label: 'Pemeriksa CFP',
		strapi: 'Checker',
		who: 'Perencana keuangan bersertifikat',
	},
	{ key: 'admin', label: 'Admin', strapi: 'Admin', who: 'Pemimpin redaksi dan operasional' },
	{
		key: 'superadmin',
		label: 'Superadmin',
		strapi: 'Super Admin',
		who: 'Pemilik platform',
	},
] as const;

export type RoleKey = (typeof ROLES)[number]['key'];

/** The Phase 4 role (SPC-auth §1): no Strapi role yet. */
export const SALES_ROLE = {
	label: 'Sales',
	who: 'Katalog produk dan leads (Fase 4)',
} as const;

/** A cell of the matrix: allowed, allowed with a condition, not allowed, or not applicable. */
export type Permission = { allowed: boolean | null; note?: string };

const yes = (note?: string): Permission => ({ allowed: true, note });
const no: Permission = { allowed: false };
const na: Permission = { allowed: null };

/** SPC-auth §3, row by row, in the spec's order. */
export const PERMISSIONS: { action: string; cells: Record<RoleKey, Permission> }[] = [
	{
		action: 'Membuat draf artikel',
		cells: { penulis: yes('milik sendiri'), pemeriksa: yes(), admin: yes(), superadmin: yes() },
	},
	{
		action: 'Menyunting draf',
		cells: {
			penulis: yes('milik sendiri, saat draf atau perlu revisi'),
			pemeriksa: yes('saat diajukan'),
			admin: yes(),
			superadmin: yes(),
		},
	},
	{
		action: 'Membaca draf orang lain',
		cells: {
			penulis: no,
			pemeriksa: yes('yang ditugaskan atau diajukan'),
			admin: yes(),
			superadmin: yes(),
		},
	},
	{
		action: 'Mengirim untuk ditinjau',
		cells: { penulis: yes('milik sendiri'), pemeriksa: na, admin: yes(), superadmin: yes() },
	},
	{
		action: 'Meminta perubahan',
		cells: { penulis: no, pemeriksa: yes(), admin: yes(), superadmin: yes() },
	},
	{
		action: 'Mencatat pemeriksaan fakta',
		cells: { penulis: no, pemeriksa: yes(), admin: no, superadmin: no },
	},
	{
		action: 'Menyetujui',
		cells: { penulis: no, pemeriksa: no, admin: yes(), superadmin: yes() },
	},
	{ action: 'Menolak', cells: { penulis: no, pemeriksa: no, admin: yes(), superadmin: yes() } },
	{
		action: 'Menerbitkan / membatalkan terbit',
		cells: {
			penulis: no,
			pemeriksa: no,
			admin: yes('hanya saat disetujui'),
			superadmin: yes('hanya saat disetujui'),
		},
	},
	{
		action: 'Mengelola kategori dan tag',
		cells: { penulis: no, pemeriksa: no, admin: yes(), superadmin: yes() },
	},
	{
		action: 'Mengelola Site Settings, halaman statis dan redirect',
		cells: { penulis: no, pemeriksa: no, admin: yes(), superadmin: yes() },
	},
	{
		action: 'Mengelola katalog perbandingan',
		cells: { penulis: no, pemeriksa: no, admin: yes(), superadmin: yes() },
	},
	{
		action: 'Mengelola pengguna, peran, token API dan webhook',
		cells: { penulis: no, pemeriksa: no, admin: no, superadmin: yes() },
	},
	{
		action: 'Membaca log peristiwa editorial',
		cells: {
			penulis: yes('artikel sendiri'),
			pemeriksa: yes(),
			admin: yes(),
			superadmin: yes(),
		},
	},
];

/** The workflow actions an article page offers, each tied to its matrix row. */
export const ARTICLE_ACTIONS = [
	{ label: 'Kirim untuk ditinjau', row: 'Mengirim untuk ditinjau' },
	{ label: 'Minta perubahan', row: 'Meminta perubahan' },
	{ label: 'Catat pemeriksaan fakta', row: 'Mencatat pemeriksaan fakta' },
	{ label: 'Setujui', row: 'Menyetujui' },
	{ label: 'Tolak', row: 'Menolak' },
	{ label: 'Terbitkan', row: 'Menerbitkan / membatalkan terbit' },
] as const;

/** SPC-auth §2: the approval states of a draft version, with their Indonesian labels. */
export const EDITORIAL_STATES = [
	{ key: 'draft', label: 'Draf' },
	{ key: 'submitted', label: 'Diajukan' },
	{ key: 'changes_requested', label: 'Perlu revisi' },
	{ key: 'fact_checked', label: 'Sudah diperiksa' },
	{ key: 'approved', label: 'Disetujui' },
	{ key: 'rejected', label: 'Ditolak' },
	{ key: 'published', label: 'Terbit' },
	{ key: 'unpublished', label: 'Ditarik' },
] as const;

/** SPC-auth §2 transitions: from, to, who. */
export const TRANSITIONS: [from: string, to: string, by: string][] = [
	['Draf', 'Diajukan', 'Penulis mengajukan'],
	['Diajukan', 'Perlu revisi', 'Pemeriksa atau Admin meminta perubahan (wajib komentar)'],
	['Perlu revisi', 'Diajukan', 'Penulis mengajukan ulang'],
	['Diajukan', 'Sudah diperiksa', 'Pemeriksa mencatat pemeriksaan fakta'],
	['Sudah diperiksa', 'Perlu revisi', 'Admin meminta perubahan'],
	['Sudah diperiksa', 'Disetujui', 'Admin atau Superadmin menyetujui'],
	['Diajukan', 'Disetujui', 'Admin atau Superadmin, bila pemeriksaan fakta tidak wajib'],
	['Diajukan', 'Ditolak', 'Admin atau Superadmin menolak (wajib komentar)'],
	['Sudah diperiksa', 'Ditolak', 'Admin atau Superadmin menolak'],
	['Disetujui', 'Terbit', 'Admin atau Superadmin menerbitkan'],
	['Terbit', 'Diajukan', 'Perubahan apa pun pada artikel terbit'],
	['Terbit', 'Ditarik', 'Admin atau Superadmin membatalkan terbit'],
	['Ditarik', 'Diajukan', 'Penulis atau Admin merevisi'],
];

/** The role a preview asks for, or Admin when the value is missing or unknown. */
export function roleOf(value: string | undefined): (typeof ROLES)[number] {
	return ROLES.find((role) => role.key === value) ?? ROLES[2];
}

/** The matrix cell for an action and a role; null when the action is not in the matrix. */
export function permissionFor(row: string, role: RoleKey): Permission | null {
	return PERMISSIONS.find((entry) => entry.action === row)?.cells[role] ?? null;
}
