import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/** A sheet sits at the bottom of the screen, so on iOS the keyboard would cover its buttons. */
export function useKeyboardInset() {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const show = Keyboard.addListener('keyboardWillShow', (e) => setInset(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardWillHide', () => setInset(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return inset;
}
