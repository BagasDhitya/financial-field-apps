'use client';

import { useCallback, useMemo, useState } from 'react';
import {
	createEditor,
	Editor,
	Element as SlateElementType,
	Transforms,
	type BaseEditor,
	type Descendant,
} from 'slate';
import type { HistoryEditor } from 'slate-history';
import { withHistory } from 'slate-history';
import type { ReactEditor } from 'slate-react';
import {
	Editable,
	Slate,
	useSlate,
	withReact,
	type RenderElementProps,
	type RenderLeafProps,
} from 'slate-react';

import type { BlockNode } from '@/lib/blocks';

import styles from '../Dashboard.module.css';

import {
	blocksToSlate,
	emptyDocument,
	slateToBlocks,
	slateWordCount,
	type SlateElement,
	type SlateText,
} from './slate-blocks';

/**
 * A loose element type for Slate's editor (the strict, discriminated shapes
 * live in slate-blocks.ts). Slate's Transforms are generic over one Element
 * type, so a single interface with optional props avoids the distributive
 * errors a union would raise, while staying structurally compatible with the
 * serializer's SlateElement.
 */
type EditorElement = {
	type: 'paragraph' | 'heading' | 'quote' | 'list' | 'list-item' | 'link' | 'raw';
	level?: 1 | 2 | 3 | 4 | 5 | 6;
	format?: 'ordered' | 'unordered';
	url?: string;
	block?: BlockNode;
	children: Descendant[];
};

declare module 'slate' {
	// Slate's CustomTypes is an interface; augmenting it requires `interface`.
	// eslint-disable-next-line @typescript-eslint/consistent-type-definitions
	interface CustomTypes {
		Editor: BaseEditor & ReactEditor & HistoryEditor;
		Element: EditorElement;
		Text: SlateText;
	}
}

type Mark = 'bold' | 'italic' | 'underline';

/** Links are inline; `raw` (preserved) blocks are void. */
function withSchema(editor: Editor): Editor {
	const { isInline, isVoid } = editor;
	editor.isInline = (element) => element.type === 'link' || isInline(element);
	editor.isVoid = (element) => element.type === 'raw' || isVoid(element);
	return editor;
}

function toggleMark(editor: Editor, mark: Mark): void {
	const active = Editor.marks(editor)?.[mark] === true;
	if (active) {
		Editor.removeMark(editor, mark);
	} else {
		Editor.addMark(editor, mark, true);
	}
}

function isListActive(editor: Editor, format: 'ordered' | 'unordered'): boolean {
	const [match] = Editor.nodes(editor, {
		match: (n) => SlateElementType.isElement(n) && n.type === 'list' && n.format === format,
	});
	return Boolean(match);
}

function isBlockActive(editor: Editor, type: EditorElement['type'], level?: number): boolean {
	const [match] = Editor.nodes(editor, {
		match: (n) =>
			SlateElementType.isElement(n) &&
			n.type === type &&
			(level === undefined || n.level === level),
	});
	return Boolean(match);
}

/** Set the current block(s) to a plain block type, unwrapping any list. */
function setBlock(editor: Editor, type: 'paragraph' | 'quote' | 'heading', level?: 2 | 3): void {
	Transforms.unwrapNodes(editor, {
		match: (n) => SlateElementType.isElement(n) && n.type === 'list',
		split: true,
	});
	const props: Partial<EditorElement> =
		type === 'heading' ? { type, level: level ?? 2 } : { type, level: undefined };
	Transforms.setNodes(editor, props);
}

/** Toggle the selection into (or out of) an ordered/unordered list. */
function toggleList(editor: Editor, format: 'ordered' | 'unordered'): void {
	const active = isListActive(editor, format);
	Transforms.unwrapNodes(editor, {
		match: (n) => SlateElementType.isElement(n) && n.type === 'list',
		split: true,
	});
	Transforms.setNodes(editor, {
		type: active ? 'paragraph' : 'list-item',
		level: undefined,
	});
	if (!active) {
		const list: EditorElement = { type: 'list', format, children: [] };
		Transforms.wrapNodes(editor, list, {
			match: (n) => SlateElementType.isElement(n) && n.type === 'list-item',
		});
	}
}

function toggleLink(editor: Editor): void {
	const url = window.prompt('Alamat tautan (https://… atau /path):');
	if (url === null) {
		return;
	}
	Transforms.unwrapNodes(editor, {
		match: (n) => SlateElementType.isElement(n) && n.type === 'link',
	});
	if (url.trim()) {
		const link: EditorElement = { type: 'link', url: url.trim(), children: [] };
		Transforms.wrapNodes(editor, link, { split: true });
	}
}

function Leaf({ attributes, children, leaf }: RenderLeafProps) {
	let node = children;
	if (leaf.bold) {
		node = <strong>{node}</strong>;
	}
	if (leaf.italic) {
		node = <em>{node}</em>;
	}
	if (leaf.underline) {
		node = <u>{node}</u>;
	}
	return <span {...attributes}>{node}</span>;
}

function Element({ attributes, children, element }: RenderElementProps) {
	switch (element.type) {
		case 'heading':
			return element.level === 3 ? (
				<h3 {...attributes}>{children}</h3>
			) : (
				<h2 {...attributes}>{children}</h2>
			);
		case 'quote':
			return <blockquote {...attributes}>{children}</blockquote>;
		case 'list':
			return element.format === 'ordered' ? (
				<ol {...attributes}>{children}</ol>
			) : (
				<ul {...attributes}>{children}</ul>
			);
		case 'list-item':
			return <li {...attributes}>{children}</li>;
		case 'link':
			return (
				<a {...attributes} href={element.url} className={styles.wfLink}>
					{children}
				</a>
			);
		case 'raw':
			return (
				<div {...attributes} contentEditable={false} className={styles.wfRawBlock}>
					<span>
						Blok {element.block?.type ?? 'konten'} dipertahankan apa adanya (tidak dapat
						disunting di sini).
					</span>
					{children}
				</div>
			);
		default:
			return <p {...attributes}>{children}</p>;
	}
}

function ToolbarButton({
	label,
	title,
	active,
	onClick,
}: {
	label: string;
	title: string;
	active: boolean;
	onClick: () => void;
}) {
	return (
		<button
			type="button"
			title={title}
			aria-pressed={active}
			className={`${styles.wfToolBtn} ${active ? styles.wfToolBtnOn : ''}`}
			// onMouseDown, not onClick: keep the editor selection.
			onMouseDown={(event) => {
				event.preventDefault();
				onClick();
			}}
		>
			{label}
		</button>
	);
}

function Toolbar() {
	const editor = useSlate();
	const marks = Editor.marks(editor);
	return (
		<div className={styles.wfToolbar} role="toolbar" aria-label="Format">
			<ToolbarButton
				label="B"
				title="Tebal"
				active={marks?.bold === true}
				onClick={() => toggleMark(editor, 'bold')}
			/>
			<ToolbarButton
				label="I"
				title="Miring"
				active={marks?.italic === true}
				onClick={() => toggleMark(editor, 'italic')}
			/>
			<ToolbarButton
				label="U"
				title="Garis bawah"
				active={marks?.underline === true}
				onClick={() => toggleMark(editor, 'underline')}
			/>
			<span className={styles.wfToolSep} aria-hidden="true" />
			<ToolbarButton
				label="H2"
				title="Judul tingkat 2"
				active={isBlockActive(editor, 'heading', 2)}
				onClick={() => setBlock(editor, 'heading', 2)}
			/>
			<ToolbarButton
				label="H3"
				title="Judul tingkat 3"
				active={isBlockActive(editor, 'heading', 3)}
				onClick={() => setBlock(editor, 'heading', 3)}
			/>
			<ToolbarButton
				label="¶"
				title="Paragraf"
				active={isBlockActive(editor, 'paragraph')}
				onClick={() => setBlock(editor, 'paragraph')}
			/>
			<ToolbarButton
				label="❝"
				title="Kutipan"
				active={isBlockActive(editor, 'quote')}
				onClick={() => setBlock(editor, 'quote')}
			/>
			<span className={styles.wfToolSep} aria-hidden="true" />
			<ToolbarButton
				label="• List"
				title="Daftar butir"
				active={isListActive(editor, 'unordered')}
				onClick={() => toggleList(editor, 'unordered')}
			/>
			<ToolbarButton
				label="1. List"
				title="Daftar bernomor"
				active={isListActive(editor, 'ordered')}
				onClick={() => toggleList(editor, 'ordered')}
			/>
			<ToolbarButton
				label="Tautan"
				title="Sisip/lepas tautan"
				active={isBlockActive(editor, 'link')}
				onClick={() => toggleLink(editor)}
			/>
		</div>
	);
}

/**
 * The writer's rich body editor. Slate keeps the document as the
 * CMS's Blocks JSON; a hidden field carries the serialized blocks to the server
 * action, which stores them as `content`. Replaces the plain textarea.
 */
export function RichBody({ name, initial }: { name: string; initial: BlockNode[] }) {
	const editor = useMemo(() => withSchema(withHistory(withReact(createEditor()))), []);
	const initialValue = useMemo<Descendant[]>(
		() => (initial.length > 0 ? blocksToSlate(initial) : emptyDocument()) as Descendant[],
		[initial],
	);
	const [serialized, setSerialized] = useState(() =>
		JSON.stringify(slateToBlocks(initialValue as unknown as SlateElement[])),
	);
	const [words, setWords] = useState(() =>
		slateWordCount(initialValue as unknown as SlateElement[]),
	);

	const renderElement = useCallback((props: RenderElementProps) => <Element {...props} />, []);
	const renderLeaf = useCallback((props: RenderLeafProps) => <Leaf {...props} />, []);

	const onChange = (value: Descendant[]) => {
		// Skip selection-only changes to keep the hidden field and count cheap.
		const changed = editor.operations.some((op) => op.type !== 'set_selection');
		if (!changed) {
			return;
		}
		const nodes = value as unknown as SlateElement[];
		setSerialized(JSON.stringify(slateToBlocks(nodes)));
		setWords(slateWordCount(nodes));
	};

	return (
		<div className={styles.wfField}>
			<span className={styles.wfLabel}>Isi artikel</span>
			<Slate editor={editor} initialValue={initialValue} onChange={onChange}>
				<div className={styles.wfEditor}>
					<Toolbar />
					<Editable
						className={styles.wfEditable}
						renderElement={renderElement}
						renderLeaf={renderLeaf}
						spellCheck
						aria-label="Isi artikel"
						onKeyDown={(event) => {
							if (!event.metaKey && !event.ctrlKey) {
								return;
							}
							const key = event.key.toLowerCase();
							const mark: Mark | null =
								key === 'b'
									? 'bold'
									: key === 'i'
										? 'italic'
										: key === 'u'
											? 'underline'
											: null;
							if (mark) {
								event.preventDefault();
								toggleMark(editor, mark);
							}
						}}
					/>
				</div>
			</Slate>
			<input type="hidden" name={name} value={serialized} readOnly />
			<p className={styles.wfHint}>
				{words} kata. Tebal, miring, judul, daftar, dan tautan didukung.
			</p>
		</div>
	);
}
