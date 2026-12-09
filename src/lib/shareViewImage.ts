import * as Sharing from 'expo-sharing';
import type { RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

export class SharingUnavailableError extends Error {
  constructor() {
    super('Sharing is not available on this device');
    this.name = 'SharingUnavailableError';
  }
}

/** Captures a rendered view as a PNG and opens the system share sheet with it. */
export async function shareViewAsImage(
  view: RefObject<View | null>,
  { dialogTitle }: { dialogTitle?: string } = {},
) {
  if (!view.current) {
    throw new Error('The view to share is not mounted');
  }

  if (!(await Sharing.isAvailableAsync())) {
    throw new SharingUnavailableError();
  }

  const uri = await captureRef(view, { format: 'png', quality: 1, result: 'tmpfile' });

  await Sharing.shareAsync(uri, {
    mimeType: 'image/png',
    UTI: 'public.png',
    dialogTitle,
  });
}
