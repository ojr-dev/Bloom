import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { dayKey } from './dates';

/** Today's date, kept right when the app stays open past midnight or comes back the next day. */
export function useToday(): string {
  const [today, setToday] = useState(() => dayKey());
  useEffect(() => {
    const check = () => setToday(dayKey());
    const sub = AppState.addEventListener('change', check);
    const timer = setInterval(check, 30_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);
  return today;
}
