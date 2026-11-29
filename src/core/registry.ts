import type { ClipboardSuggestion, ToolCategoryId, ToolPlugin } from './types';

const MAX_CLIPBOARD_SCAN_CHARS = 200_000;

/**
 * Compute fuzzy match score between a query and a target string.
 * Higher score = stronger match. Returns 0 when unmatched.
 */
export function scoreFuzzyMatch(query: string, target: string): number {
  const q = query.trim().toLowerCase();
  const t = target.trim().toLowerCase();
  if (!q || !t) return 0;

  if (t === q) return 100;
  if (t.startsWith(q)) return 90 - Math.min(10, (t.length - q.length) * 0.2);

  const exactIdx = t.indexOf(q);
  if (exactIdx !== -1) {
    const isWordBoundary =
      exactIdx === 0 || /[\s\-_/.,]/.test(t[exactIdx - 1] ?? '');
    return isWordBoundary ? 82 : 70;
  }

  // Ordered subsequence matching with consecutive & word-boundary bonuses
  let qi = 0;
  let score = 0;
  let consecutive = 0;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      qi++;
      consecutive++;
      const isBoundary = ti === 0 || /[\s\-_/.,]/.test(t[ti - 1] ?? '');
      score += 4 + consecutive * 3 + (isBoundary ? 6 : 0);
    } else {
      consecutive = 0;
    }
  }

  if (qi < q.length) return 0;
  return Math.min(65, Math.round(score / q.length) + 20);
}

/**
 * Search registered tools by fuzzy matching across name, id, keywords, and description.
 */
export function searchTools(
  tools: readonly ToolPlugin[],
  query: string,
): ToolPlugin[] {
  const trimmed = query.trim();
  if (!trimmed) return [...tools];

  const tokens = trimmed.toLowerCase().split(/\s+/).filter(Boolean);

  const ranked = tools
    .map((tool) => {
      let totalScore = 0;
      for (const token of tokens) {
        const nameScore = scoreFuzzyMatch(token, tool.name) * 1.4;
        const shortScore = tool.shortName
          ? scoreFuzzyMatch(token, tool.shortName) * 1.3
          : 0;
        const idScore = scoreFuzzyMatch(token, tool.id) * 1.1;
        const descScore = scoreFuzzyMatch(token, tool.description) * 0.7;
        const keywordScore = tool.keywords.reduce(
          (best, kw) => Math.max(best, scoreFuzzyMatch(token, kw) * 1.25),
          0,
        );

        const tokenBest = Math.max(
          nameScore,
          shortScore,
          idScore,
          descScore,
          keywordScore,
        );
        if (tokenBest <= 0) {
          return { tool, score: 0 };
        }
        totalScore += tokenBest;
      }

      return { tool, score: totalScore / tokens.length };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name));

  return ranked.map((entry) => entry.tool);
}

/**
 * Run all plugin clipboard detectors against text and return ranked suggestions.
 */
export function detectClipboardTools(
  tools: readonly ToolPlugin[],
  text: string,
): ClipboardSuggestion[] {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > MAX_CLIPBOARD_SCAN_CHARS) {
    return [];
  }

  const suggestions: ClipboardSuggestion[] = [];
  for (const tool of tools) {
    if (!tool.detect) continue;
    try {
      const match = tool.detect(trimmed);
      if (match && match.score > 0) {
        suggestions.push({
          tool,
          match: {
            score: Math.min(100, Math.max(1, Math.round(match.score))),
            reason: match.reason,
          },
        });
      }
    } catch {
      // Never let a single plugin detector crash clipboard detection
    }
  }

  return suggestions.sort((a, b) => b.match.score - a.match.score);
}

export class ToolRegistry {
  private readonly plugins = new Map<string, ToolPlugin>();

  register(plugin: ToolPlugin): this {
    this.plugins.set(plugin.id, plugin);
    return this;
  }

  registerAll(plugins: readonly ToolPlugin[]): this {
    for (const plugin of plugins) {
      this.register(plugin);
    }
    return this;
  }

  getById(id: string): ToolPlugin | undefined {
    return this.plugins.get(id);
  }

  getAll(): ToolPlugin[] {
    return Array.from(this.plugins.values());
  }

  getByCategory(category: ToolCategoryId): ToolPlugin[] {
    return this.getAll().filter((tool) => tool.category === category);
  }

  search(query: string): ToolPlugin[] {
    return searchTools(this.getAll(), query);
  }

  detectClipboard(text: string): ClipboardSuggestion[] {
    return detectClipboardTools(this.getAll(), text);
  }
}
