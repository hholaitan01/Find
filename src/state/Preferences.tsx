import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { EN, STRINGS, type Lang, type StringKey } from '@/i18n/strings';

type Prefs = {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** Photos load only when tapped, and uploads are smaller. */
  dataSaver: boolean;
  setDataSaver: (on: boolean) => void;
  t: (key: StringKey) => string;
};

const KEY = 'find.prefs';
let saverNow = false;
/** For code outside React (image pickers): is data saver on right now? */
export const dataSaverOn = () => saverNow;
/** Photo quality for uploads: smaller files with data saver on. */
export const uploadQuality = (normal: number) => (saverNow ? Math.min(normal, 0.4) : normal);
const Ctx = createContext<Prefs | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');
  const [dataSaver, setDataSaverState] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      if (!raw) return;
      const p = JSON.parse(raw) as { lang?: Lang; dataSaver?: boolean };
      if (p.lang && p.lang in STRINGS) setLangState(p.lang);
      if (typeof p.dataSaver === 'boolean') setDataSaverState(p.dataSaver);
    });
  }, []);

  const persist = useCallback((next: { lang: Lang; dataSaver: boolean }) => AsyncStorage.setItem(KEY, JSON.stringify(next)), []);
  const setLang = useCallback(
    (l: Lang) => {
      setLangState(l);
      persist({ lang: l, dataSaver });
    },
    [dataSaver, persist],
  );
  const setDataSaver = useCallback(
    (on: boolean) => {
      setDataSaverState(on);
      persist({ lang, dataSaver: on });
    },
    [lang, persist],
  );
  useEffect(() => {
    saverNow = dataSaver;
  }, [dataSaver]);
  const t = useCallback((key: StringKey) => STRINGS[lang][key] ?? EN[key], [lang]);

  const value = useMemo(() => ({ lang, setLang, dataSaver, setDataSaver, t }), [lang, setLang, dataSaver, setDataSaver, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

const FALLBACK: Prefs = { lang: 'en', setLang: () => {}, dataSaver: false, setDataSaver: () => {}, t: (k) => EN[k] };

export function usePrefs() {
  return useContext(Ctx) ?? FALLBACK;
}
