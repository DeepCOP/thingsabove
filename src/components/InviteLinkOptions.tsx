import type { InviteLinkSetup } from '@/src/lib/planOnlyMode';
import { useBible } from '@/src/state/BibleContext';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  Modal,
  Pressable,
  Switch,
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
  disabled?: boolean;
};

type VersionOption = { id: string | null; shortLabel: string; label?: string };

/** Options for the shared invite link: plan-only view and a Bible version. */
export default function InviteLinkOptions({ value, onChange, disabled = false }: Props) {
  const { t } = useTranslation('plans');
  const dark = useColorScheme() === 'dark';
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { versions } = useBible();
  const [pickerOpen, setPickerOpen] = useState(false);
  const iconColor = dark ? '#d1d5db' : '#4b5563';
  const selectedVersion = versions.find((version) => version.id === value.versionId);
  const selectedVersionLabel = value.versionId
    ? (selectedVersion?.shortLabel ?? value.versionId)
    : t('inviteVersionNotSet');
  const options: VersionOption[] = [
    { id: null, shortLabel: t('inviteVersionNone') },
    ...[...versions]
      .sort((a, b) => a.shortLabel.localeCompare(b.shortLabel))
      .map((version) => ({ id: version.id, shortLabel: version.shortLabel, label: version.label })),
  ];
  const closePicker = () => setPickerOpen(false);

  return (
    <View className="mt-4 rounded-2xl border border-gray-200 p-4 dark:border-neutral-800">
      <Text className="text-base font-semibold text-gray-900 dark:text-white">
        {t('inviteLinkOptions')}
      </Text>

      <View className="mt-3 flex-row items-center">
        <View className="flex-1 pr-4">
          <Text className="font-semibold text-gray-900 dark:text-white">{t('planOnlyView')}</Text>
          <Text className="mt-1 text-xs leading-5 text-gray-600 dark:text-gray-400">
            {t('planOnlyViewLinkHint')}
          </Text>
        </View>
        <Switch
          accessibilityLabel={t('planOnlyView')}
          disabled={disabled}
          value={value.planOnly}
          onValueChange={(planOnly) => onChange({ ...value, planOnly })}
        />
      </View>

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={t('inviteBibleVersion')}
        accessibilityValue={{ text: selectedVersionLabel }}
        accessibilityState={{ disabled, expanded: pickerOpen }}
        disabled={disabled}
        onPress={() => setPickerOpen(true)}
        className="mt-4 min-h-12 flex-row items-center">
        <View className="flex-1 pr-4">
          <Text className="font-semibold text-gray-900 dark:text-white">
            {t('inviteBibleVersion')}
          </Text>
          <Text className="mt-1 text-xs leading-5 text-gray-600 dark:text-gray-400">
            {t('inviteBibleVersionHint')}
          </Text>
        </View>
        <Text className="mr-2 font-semibold text-gray-900 dark:text-white">
          {selectedVersionLabel}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={iconColor} accessible={false} />
      </TouchableOpacity>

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
                {t('inviteBibleVersion')}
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
              data={options}
              keyExtractor={(option) => option.id ?? 'none'}
              style={{ flexGrow: 0 }}
              contentContainerStyle={{ padding: 8 }}
              accessibilityRole="radiogroup"
              renderItem={({ item }) => {
                const selected = item.id === value.versionId;
                return (
                  <TouchableOpacity
                    accessibilityRole="radio"
                    accessibilityLabel={
                      item.label ? `${item.shortLabel}, ${item.label}` : item.shortLabel
                    }
                    accessibilityState={{ checked: selected }}
                    onPress={() => {
                      onChange({ ...value, versionId: item.id });
                      closePicker();
                    }}
                    className={`min-h-12 flex-row items-center rounded-xl px-3 py-3 ${
                      selected ? 'bg-blue-50 dark:bg-blue-950' : ''
                    }`}>
                    <View className="mr-3 flex-1">
                      <Text
                        className={`text-base ${
                          selected
                            ? 'font-semibold text-blue-700 dark:text-blue-300'
                            : 'text-gray-900 dark:text-white'
                        }`}>
                        {item.shortLabel}
                      </Text>
                      {item.label ? (
                        <Text className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                          {item.label}
                        </Text>
                      ) : null}
                    </View>
                    {selected ? (
                      <Ionicons
                        name="checkmark"
                        size={22}
                        color={dark ? '#93c5fd' : '#1d4ed8'}
                        accessible={false}
                      />
                    ) : null}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}
