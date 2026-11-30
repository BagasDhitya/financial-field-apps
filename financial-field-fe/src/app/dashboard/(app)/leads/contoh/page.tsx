import type { Metadata } from 'next';

import { LeadSampleView } from '@/features/dashboard/LeadsView';

export const metadata: Metadata = { title: 'Contoh struktur lead' };

export default function DashboardLeadSample() {
	return <LeadSampleView />;
}
