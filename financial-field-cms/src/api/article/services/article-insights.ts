export type HeadingLevel = 2 | 3;

export interface ExtractedHeading {
  level: HeadingLevel;
  text: string;
  anchorId: string;
  order: number;
}

export interface ActivityFeedItem {
  id: string;
  articleDocumentId: string | null;
  articleTitle: string;
  action: string;
  fromStatus: string | null;
  toStatus: string | null;
  decision: string | null;
  comment: string | null;
  actorRole: string | null;
  actorName: string | null;
  actorProfileId: string | null;
  occurredAt: string;
}

export function extractTextFromBlocks(content: unknown): string {
  if (!content) return "";
  if (typeof content === "string") return content;

  if (Array.isArray(content)) {
    return content
      .map((node) => extractTextFromBlocks(node))
      .filter(Boolean)
      .join(" ");
  }

  if (typeof content === "object") {
    const node = content as Record<string, unknown>;
    const parts: string[] = [];

    if (typeof node.text === "string") {
      parts.push(node.text);
    }
    if (typeof node.alt === "string" && node.alt.trim()) {
      parts.push(node.alt.trim());
    }
    if (Array.isArray(node.children)) {
      parts.push(extractTextFromBlocks(node.children));
    }

    return parts.filter(Boolean).join(" ");
  }

  return "";
}

export function countWords(content: unknown): number {
  const plainText = extractTextFromBlocks(content).replace(/\s+/g, " ").trim();
  if (!plainText) return 0;
  return plainText.split(" ").filter(Boolean).length;
}

function slugifyHeading(text: string, fallbackIndex: number): string {
  const base = text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  return base || `section-${fallbackIndex}`;
}

export function extractHeadingsH2H3(content: unknown): ExtractedHeading[] {
  if (!Array.isArray(content)) return [];

  const headings: ExtractedHeading[] = [];
  const usedIds = new Map<string, number>();

  for (const node of content) {
    if (!node || typeof node !== "object") continue;
    const block = node as Record<string, unknown>;
    if (block.type !== "heading") continue;

    const level = Number(block.level);
    if (level !== 2 && level !== 3) continue;

    const text = extractTextFromBlocks(block.children)
      .replace(/\s+/g, " ")
      .trim();
    if (!text) continue;

    const baseId = slugifyHeading(text, headings.length + 1);
    const seenCount = usedIds.get(baseId) ?? 0;
    usedIds.set(baseId, seenCount + 1);
    const anchorId = seenCount === 0 ? baseId : `${baseId}-${seenCount + 1}`;

    headings.push({
      level: level as HeadingLevel,
      text,
      anchorId,
      order: headings.length + 1,
    });
  }

  return headings;
}

export function buildArticleInsights(article: Record<string, any>) {
  const content = article?.content;
  const headings = extractHeadingsH2H3(content);
  const sourceReference =
    typeof article?.source_reference === "string"
      ? article.source_reference.trim()
      : "";

  return {
    documentId: article?.documentId ?? null,
    title: article?.title ?? "",
    reviewStatus: article?.review_status ?? "draft",
    sourceReference: sourceReference || null,
    hasSourceReference: Boolean(sourceReference),
    wordCount: countWords(content),
    headings,
    headingCount: headings.length,
  };
}

export function aggregateRecentActivities(
  articles: Array<Record<string, any>>,
  limit = 20,
): ActivityFeedItem[] {
  if (!Array.isArray(articles)) return [];

  const items: ActivityFeedItem[] = [];

  for (const article of articles) {
    const history = Array.isArray(article?.review_history)
      ? article.review_history
      : [];
    const docId = article?.documentId ?? null;
    const title = article?.title ?? "(Tanpa Judul)";

    history.forEach((entry: Record<string, any>, idx: number) => {
      if (!entry || typeof entry !== "object") return;
      const occurredAt =
        typeof entry.occurred_at === "string" ? entry.occurred_at : "";

      items.push({
        id: `${docId ?? "article"}-${occurredAt || "no-date"}-${idx}`,
        articleDocumentId: docId,
        articleTitle: title,
        action: String(entry.action ?? "unknown"),
        fromStatus: entry.from_status ?? null,
        toStatus: entry.to_status ?? null,
        decision: entry.decision ?? null,
        comment: entry.comment ?? null,
        actorRole: entry.actor_role ?? null,
        actorName: entry.actor_name ?? null,
        actorProfileId: entry.actor_profile_id ?? null,
        occurredAt,
      });
    });
  }

  items.sort((a, b) => {
    const timeA = Date.parse(a.occurredAt) || 0;
    const timeB = Date.parse(b.occurredAt) || 0;
    return timeB - timeA;
  });

  return limit > 0 ? items.slice(0, limit) : items;
}

export function summarizeArticleStatuses(
  articles: Array<Record<string, any>>,
): Record<string, number> {
  const counts: Record<string, number> = {
    draft: 0,
    pending_review: 0,
    in_review: 0,
    revision_required: 0,
    approved: 0,
    scheduled: 0,
    published: 0,
  };

  if (!Array.isArray(articles)) return counts;

  for (const article of articles) {
    const status = String(article?.review_status ?? "draft");
    counts[status] = (counts[status] ?? 0) + 1;
  }

  return counts;
}
