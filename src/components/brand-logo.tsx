import { StyleSheet } from 'react-native';

import { Image } from 'expo-image';

export function BrandLogo({ size = 56 }: Readonly<{ size?: number }>) {
  return (
    <Image
      source={require('@/assets/images/logo-mark.png')}
      style={[styles.logo, { width: size, height: size }]}
      contentFit="contain"
      accessibilityIgnoresInvertColors
    />
  );
}

const styles = StyleSheet.create({
  logo: { alignSelf: 'center' },
});
