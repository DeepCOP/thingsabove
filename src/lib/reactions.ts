import { ReactionSummary } from '@/src/types/types';

// Keep these in sync with the CHECK constraints and toggle RPCs in
// supabase/migrations/20261204120000_add_emoji_reactions.sql.
export const COMMENT_REACTION_EMOJIS = ['❤️', '🙏', '🙌', '🤗', '😢', '🔥'] as const;

// 🙏 is left out because prayer requests already have the "Praying" toggle.
export const PRAYER_REACTION_EMOJIS = ['❤️', '🙌', '🤗', '😢', '🔥', '🎉'] as const;

/**
 * Reads the `reactions` column from an RPC row. Cached data saved by older app
 * versions has no such column, so anything unexpected becomes an empty list.
 */
export function normalizeReactions(value: unknown): ReactionSummary[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return [];

    const { emoji, count, reacted } = entry as Record<string, unknown>;
    const safeCount = Number(count);

    if (typeof emoji !== 'string' || !Number.isFinite(safeCount) || safeCount <= 0) {
      return [];
    }

    return [{ emoji, count: safeCount, reacted: reacted === true }];
  });
}

/** Optimistically adds or removes the viewer's reaction with `emoji`. */
export function toggleReactionInList(value: unknown, emoji: string): ReactionSummary[] {
  const reactions = normalizeReactions(value);
  const existing = reactions.find((reaction) => reaction.emoji === emoji);

  if (!existing) {
    return [...reactions, { emoji, count: 1, reacted: true }];
  }

  const nextCount = existing.count + (existing.reacted ? -1 : 1);

  if (nextCount <= 0) {
    return reactions.filter((reaction) => reaction.emoji !== emoji);
  }

  return reactions.map((reaction) =>
    reaction.emoji === emoji
      ? { ...reaction, count: nextCount, reacted: !reaction.reacted }
      : reaction,
  );
}
