/**
 * Slate ↔ Strapi Blocks. The dashboard's rich
 * editor (RichBody.tsx) keeps its document in the same JSON the public renderer
 * reads (components/ArticleBody via src/lib/blocks.ts), so what a writer types
 * is exactly what the article shows and what the CMS would store. These are
 * pure functions, unit-tested in slate-blocks.test.ts; the editor and the
 * server action only call them.
 *
 * Any block the editor does not edit (an image, a code block, anything the CMS
 * adds later) round-trips untouched through a non-editable `raw` node, so no
 * content is ever lost by opening a draft in the editor.
 */

import type {
	BlockNode,
	InlineNode,
	LinkNode,
	ListItemNode,
	ListNode,
	TextNode,
} from '@/lib/blocks';

/** A Slate text leaf: the CMS's marks, without the text node's `type` tag. */
export type SlateText = {
	text: string;
	bold?: boolean;
	italic?: boolean;
	underline?: boolean;
	strikethrough?: boolean;
	code?: boolean;
};

/** A Slate inline link, mirroring the CMS LinkNode. */
export type SlateLink = { type: 'link'; url: string; children: SlateText[] };

export type SlateInline = SlateText | SlateLink;

export type SlateListItem = { type: 'list-item'; children: SlateInline[] };

export type SlateList = {
	type: 'list';
	format: 'ordered' | 'unordered';
	children: (SlateListItem | SlateList)[];
};

/** A block the editor keeps but does not edit (image, code, future CMS blocks). */
export type SlateRaw = { type: 'raw'; block: BlockNode; children: [{ text: '' }] };

export type SlateElement =
	| { type: 'paragraph'; children: SlateInline[] }
	| { type: 'quote'; children: SlateInline[] }
	| { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; children: SlateInline[] }
	| SlateList
	| SlateListItem
	| SlateRaw;

export type SlateNode = SlateElement;

const MARKS = ['bold', 'italic', 'underline', 'strikethrough', 'code'] as const;

/** An empty paragraph: Slate requires at least one node with one text leaf. */
export function emptyDocument(): SlateElement[] {
	return [{ type: 'paragraph', children: [{ text: '' }] }];
}

// ---- Strapi Blocks → Slate ---------------------------------------------------------

function textToSlate(node: TextNode): SlateText {
	const leaf: SlateText = { text: typeof node.text === 'string' ? node.text : '' };
	for (const mark of MARKS) {
		if (node[mark]) {
			leaf[mark] = true;
		}
	}
	return leaf;
}

function inlineToSlate(nodes: InlineNode[] | undefined): SlateInline[] {
	const out: SlateInline[] = (nodes ?? []).map((node) =>
		node.type === 'link'
			? { type: 'link', url: node.url, children: (node.children ?? []).map(textToSlate) }
			: textToSlate(node),
	);
	return out.length > 0 ? out : [{ text: '' }];
}

function listToSlate(node: ListNode): SlateList {
	const children = node.children.map((child) =>
		child.type === 'list'
			? listToSlate(child)
			: ({
					type: 'list-item',
					children: inlineToSlate(child.children),
				} satisfies SlateListItem),
	);
	return {
		type: 'list',
		format: node.format === 'ordered' ? 'ordered' : 'unordered',
		children:
			children.length > 0 ? children : [{ type: 'list-item', children: [{ text: '' }] }],
	};
}

/** The CMS Blocks body as a Slate document; always at least one node. */
export function blocksToSlate(blocks: BlockNode[]): SlateElement[] {
	const out: SlateElement[] = [];
	for (const block of blocks) {
		switch (block.type) {
			case 'paragraph':
			case 'quote':
				out.push({ type: block.type, children: inlineToSlate(block.children) });
				break;
			case 'heading':
				out.push({
					type: 'heading',
					level: block.level,
					children: inlineToSlate(block.children),
				});
				break;
			case 'list':
				out.push(listToSlate(block));
				break;
			default:
				// image, code and anything else: keep it, do not edit it.
				out.push({ type: 'raw', block, children: [{ text: '' }] });
		}
	}
	return out.length > 0 ? out : emptyDocument();
}

// ---- Slate → Strapi Blocks ---------------------------------------------------------

function slateToText(leaf: SlateText): TextNode {
	const node: TextNode = { type: 'text', text: typeof leaf.text === 'string' ? leaf.text : '' };
	for (const mark of MARKS) {
		if (leaf[mark]) {
			node[mark] = true;
		}
	}
	return node;
}

function isLink(node: SlateInline): node is SlateLink {
	return 'type' in node && node.type === 'link';
}

function slateToInline(children: SlateInline[]): InlineNode[] {
	const out: InlineNode[] = children.map((child) =>
		isLink(child)
			? ({
					type: 'link',
					url: child.url,
					children: child.children.map(slateToText),
				} satisfies LinkNode)
			: slateToText(child),
	);
	return out.length > 0 ? out : [{ type: 'text', text: '' }];
}

function slateToList(node: SlateList): ListNode {
	const children: (ListItemNode | ListNode)[] = node.children.map((child) =>
		child.type === 'list'
			? slateToList(child)
			: ({
					type: 'list-item',
					children: slateToInline(child.children),
				} satisfies ListItemNode),
	);
	return { type: 'list', format: node.format === 'ordered' ? 'ordered' : 'unordered', children };
}

/** A Slate document as CMS Blocks JSON, ready for the article's `content`. */
export function slateToBlocks(nodes: SlateElement[]): BlockNode[] {
	const out: BlockNode[] = [];
	for (const node of nodes) {
		switch (node.type) {
			case 'paragraph':
			case 'quote':
				out.push({ type: node.type, children: slateToInline(node.children) });
				break;
			case 'heading':
				out.push({
					type: 'heading',
					level: node.level,
					children: slateToInline(node.children),
				});
				break;
			case 'list':
				out.push(slateToList(node));
				break;
			case 'raw':
				out.push(node.block);
				break;
			default:
				break;
		}
	}
	return out;
}

/** Plain text of a Slate document, for the live word count (Manual Book §2). */
export function slatePlainText(nodes: SlateElement[]): string {
	const walk = (list: readonly { text?: string; children?: unknown[] }[]): string =>
		list
			.map((node) =>
				typeof node.text === 'string'
					? node.text
					: Array.isArray(node.children)
						? walk(node.children as { text?: string; children?: unknown[] }[])
						: '',
			)
			.join(' ');
	return walk(nodes as unknown as { text?: string; children?: unknown[] }[])
		.replace(/\s+/g, ' ')
		.trim();
}

/** Words in a Slate document (mirrors the CMS's countWords on the serialized body). */
export function slateWordCount(nodes: SlateElement[]): number {
	const text = slatePlainText(nodes);
	return text ? text.split(' ').filter(Boolean).length : 0;
}
