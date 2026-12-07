import { ReactionSummary } from '@/src/types/types';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, TouchableOpacity, View } from 'react-native';

type Props = {
  /** May be missing on query data cached by app versions without reactions. */
  reactions: ReactionSummary[] | null | undefined;
  /** Emoji offered in the picker. */
  emojis: readonly string[];
  onToggle: (emoji: string) => void;
  disabled?: boolean;
  /** `onDark` is for content shown on a dark bubble in both color schemes. */
  tone?: 'default' | 'onDark';
  className?: string;
};

const styles = {
  default: {
    chip: 'border-gray-200 bg-gray-50 dark:border-neutral-800 dark:bg-neutral-900',
    chipActive: 'border-blue-300 bg-blue-50 dark:border-blue-700 dark:bg-blue-950/50',
    count: 'text-gray-600 dark:text-gray-400',
    countActive: 'text-blue-700 dark:text-blue-300',
    picker: 'border-gray-200 bg-white dark:border-neutral-800 dark:bg-neutral-900',
    pickerActive: 'bg-blue-50 dark:bg-blue-950/50',
    icon: '#6b7280',
  },
  onDark: {
    chip: 'border-neutral-500 bg-neutral-700',
    chipActive: 'border-blue-300 bg-blue-500/30',
    count: 'text-gray-200',
    countActive: 'text-white',
    picker: 'border-neutral-500 bg-neutral-700',
    pickerActive: 'bg-blue-500/30',
    icon: '#e5e7eb',
  },
} as const;

export default function ReactionBar({
  reactions: reactionsProp,
  emojis,
  onToggle,
  disabled = false,
  tone = 'default',
  className,
}: Props) {
  const { t } = useTranslation('app');
  const [pickerOpen, setPickerOpen] = useState(false);
  const palette = styles[tone];
  const reactions = reactionsProp ?? [];
  const reactedEmojis = new Set(reactions.filter((r) => r.reacted).map((r) => r.emoji));

  const handleToggle = (emoji: string) => {
    if (disabled) return;

    Haptics.selectionAsync().catch(() => {});
    setPickerOpen(false);
    onToggle(emoji);
  };

  const labelFor = (emoji: string) =>
    reactedEmojis.has(emoji) ? t('removeReaction', { emoji }) : t('reactWith', { emoji });

  return (
    <View className={className}>
      <View className="flex-row flex-wrap items-center gap-2">
        {reactions.map((reaction) => (
          <TouchableOpacity
            key={reaction.emoji}
            accessibilityRole="button"
            accessibilityLabel={`${labelFor(reaction.emoji)} (${reaction.count})`}
            accessibilityState={{ selected: reaction.reacted, disabled }}
            disabled={disabled}
            onPress={() => handleToggle(reaction.emoji)}
            className={`flex-row items-center gap-1 rounded-full border px-2 py-1 ${
              reaction.reacted ? palette.chipActive : palette.chip
            }`}>
            <Text className="text-sm">{reaction.emoji}</Text>
            <Text
              className={`text-xs font-medium ${
                reaction.reacted ? palette.countActive : palette.count
              }`}>
              {reaction.count}
            </Text>
          </TouchableOpacity>
        ))}

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={t('addReaction')}
          accessibilityState={{ expanded: pickerOpen, disabled }}
          disabled={disabled}
          hitSlop={8}
          onPress={() => setPickerOpen((open) => !open)}
          className={`rounded-full border px-2 py-1 ${pickerOpen ? palette.chipActive : palette.chip}`}>
          <Ionicons name={pickerOpen ? 'close' : 'happy-outline'} size={16} color={palette.icon} />
        </TouchableOpacity>
      </View>

      {pickerOpen ? (
        <View
          className={`mt-2 flex-row gap-1 self-start rounded-full border px-2 py-1 ${palette.picker}`}>
          {emojis.map((emoji) => (
            <TouchableOpacity
              key={emoji}
              accessibilityRole="button"
              accessibilityLabel={labelFor(emoji)}
              accessibilityState={{ selected: reactedEmojis.has(emoji) }}
              onPress={() => handleToggle(emoji)}
              className={`rounded-full px-1.5 py-1 ${
                reactedEmojis.has(emoji) ? palette.pickerActive : ''
              }`}>
              <Text className="text-xl">{emoji}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
    </View>
  );
}
