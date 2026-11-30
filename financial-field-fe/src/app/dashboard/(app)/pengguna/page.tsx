import type { Metadata } from 'next';

import { getWriterProfiles } from '@/lib/content/authors';

import { UsersView } from '@/features/dashboard/UsersView';

export const metadata: Metadata = { title: 'Pengguna & peran' };

export default async function DashboardUsers() {
	return <UsersView writers={await getWriterProfiles()} />;
}
