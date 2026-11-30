import type { Metadata } from 'next';

import { LeadsView } from '@/features/dashboard/LeadsView';

export const metadata: Metadata = { title: 'Leads' };

export default function DashboardLeads() {
	return <LeadsView />;
}
