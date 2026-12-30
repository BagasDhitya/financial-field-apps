import { describe, expect, it } from 'vitest';

import type { BlockNode } from '@/lib/blocks';

import {
	blocksToSlate,
	emptyDocument,
	slatePlainText,
	slateToBlocks,
	slateWordCount,
	type SlateElement,
} from './slate-blocks';

/** A representative body: marks, a link, headings, a list, and an uneditable image. */
const BLOCKS: BlockNode[] = [
	{ type: 'heading', level: 2, children: [{ type: 'text', text: 'Judul bagian' }] },
	{
		type: 'paragraph',
		children: [
			{ type: 'text', text: 'Teks ' },
			{ type: 'text', text: 'tebal', bold: true },
			{ type: 'text', text: ' dan ' },
			{
				type: 'link',
				url: 'https://contoh.id',
				children: [{ type: 'text', text: 'tautan' }],
			},
			{ type: 'text', text: '.' },
		],
	},
	{
		type: 'list',
		format: 'unordered',
		children: [
			{ type: 'list-item', children: [{ type: 'text', text: 'Satu' }] },
			{ type: 'list-item', children: [{ type: 'text', text: 'Dua' }] },
		],
	},
	{
		type: 'image',
		image: { url: 'https://cdn/x.jpg', mime: 'image/jpeg', width: 10, height: 10 },
	},
];

describe('slate-blocks', () => {
	it('round-trips a body through Slate without loss', () => {
		expect(slateToBlocks(blocksToSlate(BLOCKS))).toEqual(BLOCKS);
	});

	it('keeps an uneditable block (image) as a raw node and emits it unchanged', () => {
		const slate = blocksToSlate(BLOCKS);
		const raw = slate.find((node) => node.type === 'raw');
		expect(raw).toBeDefined();
		expect(slateToBlocks(slate).at(-1)).toEqual(BLOCKS.at(-1));
	});

	it('drops the text node type tag on leaves and restores it', () => {
		const [heading] = blocksToSlate([
			{ type: 'paragraph', children: [{ type: 'text', text: 'x', italic: true }] },
		]) as SlateElement[];
		expect(heading).toEqual({ type: 'paragraph', children: [{ text: 'x', italic: true }] });
	});

	it('gives an empty document one empty paragraph', () => {
		expect(blocksToSlate([])).toEqual(emptyDocument());
		expect(slateToBlocks(emptyDocument())).toEqual([
			{ type: 'paragraph', children: [{ type: 'text', text: '' }] },
		]);
	});

	it('counts words across blocks, ignoring the image', () => {
		const slate = blocksToSlate(BLOCKS);
		expect(slatePlainText(slate)).toContain('Judul bagian');
		// "Judul bagian" + "Teks tebal dan tautan ." + "Satu Dua"
		expect(slateWordCount(slate)).toBe(9);
	});
});
