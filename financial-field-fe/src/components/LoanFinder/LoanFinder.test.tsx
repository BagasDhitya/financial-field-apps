// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LoanFinder } from './LoanFinder';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

describe('LoanFinder (REQ-HOME-007, ADR-0028)', () => {
	it.each([
		['an empty list', []],
		['no list at all', undefined],
	])('renders with %s: no count, no estimate, the form still works', (_label, products) => {
		render(
			<LoanFinder
				sectionSlug="kredit-mobil"
				href="/bandingkan/kredit-mobil"
				products={products}
			/>,
		);
		expect(screen.getByText('Lihat cicilan termurah dalam 10 detik.')).toBeInTheDocument();
		expect(
			screen.getByText('Belum ada penawaran yang cocok. Coba ubah uang muka atau tenor.'),
		).toBeInTheDocument();
		expect(screen.getByRole('button', { name: /Bandingkan Sekarang/ })).toBeEnabled();
	});
});
