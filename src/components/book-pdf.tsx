import { type StyleProp, TurboModuleRegistry, UIManager, type ViewStyle } from 'react-native';
import type { ComponentType } from 'react';

type PdfProps = {
  source: { uri: string; cache?: boolean };
  page?: number;
  style?: StyleProp<ViewStyle>;
  trustAllCerts?: boolean;
  onLoadComplete?: (pages: number) => void;
  onPageChanged?: (page: number, pages: number) => void;
  onError?: (error: unknown) => void;
};

function load(): ComponentType<PdfProps> | null {
  // A build made before the viewer was added has the package's code but not its native half,
  // and that only fails once the viewer is drawn. So the native half is looked for first.
  if (!TurboModuleRegistry.get('ReactNativeBlobUtil') || !UIManager.hasViewManagerConfig('RNPDFPdfView')) {
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('react-native-pdf') as { default: ComponentType<PdfProps> }).default;
  } catch {
    return null;
  }
}

/** The native PDF viewer, or null in a build that does not have it. */
export const BookPdf = load();
