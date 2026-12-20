import { Button } from '@/components/Button';
import { OptionList } from '@/components/OptionList';
import { Screen } from '@/components/Screen';
import { Toggle } from '@/components/Toggle';
import { BackButton, Notice, PageTitle, SectionTitle } from '@/components/blocks';
import { LANGUAGES, type Lang } from '@/i18n/strings';
import { usePrefs } from '@/state/Preferences';
import { router } from 'expo-router';

/** Language and data saver. Open to everyone, signed in or not. */
export default function LanguageAndData() {
  const { lang, setLang, dataSaver, setDataSaver } = usePrefs();
  return (
    <Screen>
      <BackButton />
      <PageTitle title="Language and data" subtitle="Choose how Find talks to you and how much data it uses." />
      <SectionTitle>Language</SectionTitle>
      <OptionList
        selected={lang}
        onSelect={(v) => setLang(v as Lang)}
        options={LANGUAGES.map((l) => ({ label: l.native === l.name ? l.name : `${l.native} (${l.name})`, value: l.code }))}
      />
      {lang !== 'en' ? (
        <Notice tone="info" title="Some screens are still in English" body="Main screens are translated. The rest show in English for now." />
      ) : null}
      <SectionTitle>Data saver</SectionTitle>
      <Toggle
        value={dataSaver}
        onChange={setDataSaver}
        label="Save data"
        description="Photos load only when you tap them, uploads are smaller, and lists refresh less often."
      />
      <Button variant="secondary" label="Done" onPress={() => router.back()} />
    </Screen>
  );
}
