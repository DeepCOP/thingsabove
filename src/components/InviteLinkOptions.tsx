import { DEFAULT_BIBLE_VERSION_ID } from '@/src/bible/manifest';
import type { InviteLinkSetup } from '@/src/lib/focusedMode';
import { useBible } from '@/src/state/BibleContext';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  Modal,
  Pressable,
  Text,
  TouchableOpacity,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = {
  value: InviteLinkSetup;
  onChange: (next: InviteLinkSetup) => void;
  planTitle?: string | null;
  disabled?: boolean;
};

type VersionOption = { id: string; label: string };

const versionOptionLabel = (version: { label?: string; shortLabel: string }) =>
  version.label && version.label !== version.shortLabel
    ? `${version.label} (${version.shortLabel})`
    : version.shortLabel;

export default function InviteLinkOptions({ value, onChange, planTitle, disabled = false }: Props) {
  const { t } = useTranslation('plans');
  const dark = useColorScheme() === 'dark';
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { versions, preferencesReady, preferredVersionId } = useBible();
  const [pickerOpen, setPickerOpen] = useState(false);
  const checkedColor = dark ? '#ffffff' : '#111827';
  const uncheckedColor = dark ? '#6b7280' : '#9ca3af';
  const iconColor = dark ? '#d1d5db' : '#4b5563';

  const libraryVersions = versions.filter((version) => version.isAdded);
  const featuredIds = [...new Set([preferredVersionId, DEFAULT_BIBLE_VERSION_ID])];
  const featured: VersionOption[] = featuredIds.flatMap((id) => {
    const version = libraryVersions.find((entry) => entry.id === id);
    return version ? [{ id: version.id, label: versionOptionLabel(version) }] : [];
  });
  const others: VersionOption[] = libraryVersions
    .filter((version) => !featured.some((option) => option.id === version.id))
    .sort((a, b) => a.shortLabel.localeCompare(b.shortLabel))
    .map((version) => ({ id: version.id, label: versionOptionLabel(version) }));

  // A version removed from the library can no longer be offered in the link.
  const versionInLibrary =
    !value.versionId || libraryVersions.some((version) => version.id === value.versionId);
  useEffect(() => {
    if (preferencesReady && !versionInLibrary) onChange({ ...value, versionId: null });
  }, [preferencesReady, versionInLibrary, onChange, value]);

  const selectedId = versionInLibrary ? value.versionId : null;
  const selectedOther = others.find((option) => option.id === selectedId);
  const closePicker = () => setPickerOpen(false);
  const select = (versionId: string | null) => onChange({ ...value, versionId });

  const renderRadio = ({
    key,
    label,
    selected,
    detail,
    onPress,
    opensList = false,
  }: {
    key: string;
    label: string;
    selected: boolean;
    detail?: string;
    onPress: () => void;
    opensList?: boolean;
  }) => (
    <TouchableOpacity
      key={key}
      accessibilityRole={opensList ? 'button' : 'radio'}
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      accessibilityState={opensList ? { selected, disabled } : { checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      className="min-h-12 flex-row items-center py-2">
      <Ionicons
        name={selected ? 'radio-button-on' : 'radio-button-off'}
        size={26}
        color={selected ? checkedColor : uncheckedColor}
        accessible={false}
      />
      <View className="ml-3 flex-1">
        <Text className="text-base text-gray-900 dark:text-white">{label}</Text>
        {detail ? (
          <Text className="mt-0.5 text-sm text-gray-600 dark:text-gray-400">{detail}</Text>
        ) : null}
      </View>
      {opensList ? (
        <Ionicons name="chevron-forward" size={18} color={iconColor} accessible={false} />
      ) : null}
    </TouchableOpacity>
  );

  return (
    <View className="mt-4 rounded-2xl border border-gray-200 p-4 dark:border-neutral-800">
      <Text
        accessibilityRole="header"
        className="text-lg font-semibold text-gray-900 dark:text-white">
        {t('inviteLinkOptions')}
      </Text>
      {planTitle ? (
        <Text className="mt-1 text-sm text-gray-600 dark:text-gray-400">{planTitle}</Text>
      ) : null}

      <View className="my-4 h-px bg-gray-200 dark:bg-neutral-800" />

      <TouchableOpacity
        accessibilityRole="checkbox"
        accessibilityState={{ checked: value.focusedMode, disabled }}
        accessibilityHint={t('focusedModeParticipantsHint')}
        disabled={disabled}
        onPress={() => onChange({ ...value, focusedMode: !value.focusedMode })}
        className="min-h-11 flex-row items-center">
        <Ionicons
          name={value.focusedMode ? 'checkmark-circle' : 'ellipse-outline'}
          size={28}
          color={value.focusedMode ? checkedColor : uncheckedColor}
          accessible={false}
        />
        <Text className="ml-3 flex-1 text-base text-gray-900 dark:text-white">
          {t('enableFocusedModeForParticipants')}
        </Text>
      </TouchableOpacity>
      <Text className="mt-2 text-sm leading-5 text-gray-600 dark:text-gray-400">
        {t('focusedModeParticipantsHint')}
      </Text>

      <Text className="mt-4 text-sm font-semibold text-gray-600 dark:text-gray-400">
        {t('invitePreferredBibleVersion')}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('invitePreferredBibleVersion')}>
        {renderRadio({
          key: 'keep',
          label: t('inviteKeepMemberVersion'),
          selected: selectedId === null,
          onPress: () => select(null),
        })}
        {featured.map((option) =>
          renderRadio({
            key: option.id,
            label: option.label,
            selected: selectedId === option.id,
            onPress: () => select(option.id),
          }),
        )}
        {others.length > 0
          ? renderRadio({
              key: 'other',
              label: t('inviteOtherVersion'),
              selected: !!selectedOther,
              detail: selectedOther?.label,
              onPress: () => setPickerOpen(true),
              opensList: true,
            })
          : null}
      </View>

      <Modal visible={pickerOpen} transparent animationType="fade" onRequestClose={closePicker}>
        <View
          className="flex-1 items-center justify-center px-6"
          style={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}>
          <Pressable
            accessible={false}
            importantForAccessibility="no"
            className="absolute inset-0 bg-black/40"
            onPress={closePicker}
          />
          <View
            accessibilityViewIsModal
            onAccessibilityEscape={closePicker}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-neutral-700 dark:bg-neutral-900"
            style={{ maxHeight: Math.min(560, height - insets.top - insets.bottom - 48) }}>
            <View className="flex-row items-center border-b border-gray-100 px-4 py-2 dark:border-neutral-800">
              <Text
                accessibilityRole="header"
                className="mr-3 flex-1 text-lg font-semibold text-gray-900 dark:text-white">
                {t('inviteOtherVersionsTitle')}
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={t('close', { ns: 'app' })}
                onPress={closePicker}
                className="h-11 w-11 items-center justify-center rounded-full">
                <Ionicons name="close" size={24} color={iconColor} accessible={false} />
              </TouchableOpacity>
            </View>
            <FlatList
              data={others}
              keyExtractor={(option) => option.id}
              style={{ flexGrow: 0 }}
              contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8 }}
              accessibilityRole="radiogroup"
              renderItem={({ item }) =>
                renderRadio({
                  key: item.id,
                  label: item.label,
                  selected: selectedId === item.id,
                  onPress: () => {
                    select(item.id);
                    closePicker();
                  },
                })
              }
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}
