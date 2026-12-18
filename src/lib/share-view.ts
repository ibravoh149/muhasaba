import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';

// Shares a picture of a view. Returns false when it can't (a build from before the
// native modules were added, or sharing isn't available), so the caller can fall
// back to sharing text.
export async function shareViewAsImage(ref: RefObject<ComponentRef<typeof View> | null>, dialogTitle: string): Promise<boolean> {
  if (!ref.current) return false;
  try {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const { captureRef } = require('react-native-view-shot') as typeof import('react-native-view-shot');
    const Sharing = require('expo-sharing') as typeof import('expo-sharing');
    /* eslint-enable @typescript-eslint/no-require-imports */
    if (!(await Sharing.isAvailableAsync())) return false;
    const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile' });
    await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle });
    return true;
  } catch {
    return false;
  }
}
