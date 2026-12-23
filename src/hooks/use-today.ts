import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

function dayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Today as 'yyyy-MM-dd', redrawing the screen when the day changes while the app stays open. */
export function useToday() {
  const [today, setToday] = useState(dayKey);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const now = new Date();
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = setTimeout(() => {
        setToday(dayKey());
        schedule();
      }, midnight.getTime() - now.getTime() + 1000);
    };
    schedule();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setToday(dayKey());
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);

  return today;
}
