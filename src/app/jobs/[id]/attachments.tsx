import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Camera, FileText } from 'lucide-react-native';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, Notice, PageTitle, Photo, Row } from '@/components/blocks';
import { Chip } from '@/components/Chip';
import { fileSize, uploadJobAttachment, type PickedFile, type Stage } from '@/lib/jobs';
import { useApp } from '@/state/AppState';
import { uploadQuality } from '@/state/Preferences';
import { colors } from '@/theme/tokens';

const MAX_BYTES = 10 * 1024 * 1024;

/** "Attachments", "Attachment photo / document", "Attachment sent" and "Attachment error". */
export default function Attachments() {
  const { id, stage: initialStage } = useLocalSearchParams<{ id: string; stage?: Stage }>();
  const [stage, setStage] = useState<Stage>(initialStage ?? 'other');
  const { userId } = useApp();
  const qc = useQueryClient();
  const [file, setFile] = useState<PickedFile | null>(null);
  const [state, setState] = useState<'pick' | 'review' | 'sent' | 'error'>('pick');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const choose = (f: PickedFile) => {
    if (f.size && f.size > MAX_BYTES) {
      setProblem('That file is larger than 10 MB. Choose a smaller one.');
      return;
    }
    setProblem(null);
    setFile(f);
    setState('review');
  };

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: uploadQuality(0.7) });
    const a = res.canceled ? null : res.assets?.[0];
    if (!a) return;
    choose({
      uri: a.uri,
      name: a.fileName ?? `photo-${Date.now()}.jpg`,
      mimeType: a.mimeType ?? 'image/jpeg',
      size: a.fileSize ?? null,
      kind: 'photo',
    });
  };

  const pickDocument = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'],
      copyToCacheDirectory: true,
    });
    const a = res.canceled ? null : res.assets?.[0];
    if (!a) return;
    choose({ uri: a.uri, name: a.name, mimeType: a.mimeType ?? 'application/octet-stream', size: a.size ?? null, kind: a.mimeType?.startsWith('image/') ? 'photo' : 'document' });
  };

  const upload = async () => {
    if (!file || !userId) return;
    setBusy(true);
    try {
      await uploadJobAttachment(userId, id, file, file.kind === 'photo' ? stage : 'other');
      qc.invalidateQueries({ queryKey: ['job-attachments', id] });
      setState('sent');
    } catch {
      setState('error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SignInGate>
      <Screen>
        {state === 'pick' ? (
          <>
            <BackButton />
            <PageTitle title="Share job details" subtitle="Add a photo or document." />
            {problem ? <Notice tone="error" title="File too large" body={problem} /> : null}
            <Button variant="outline" align="start" label="Add photo" icon={<Camera size={16} color={colors.green} />} onPress={pickPhoto} />
            <Button variant="outline" align="start" label="Add document" icon={<FileText size={16} color={colors.green} />} onPress={pickDocument} />
            <Button variant="ghost" label="Cancel" onPress={() => router.back()} />
          </>
        ) : null}

        {state === 'review' && file ? (
          <>
            <PageTitle title={file.kind === 'photo' ? 'Review your photo' : 'Review your document'} subtitle={`${file.kind === 'photo' ? 'Work photo' : 'Document'} • Ready to share`} />
            {file.kind === 'photo' ? <Photo image={file.uri} height={240} label={file.name} /> : null}
            <Notice tone="info" title={[file.name, fileSize(file.size)].filter(Boolean).join(' • ')} />
            {file.kind === 'photo' ? (
              <>
                <Text variant="label">When was this taken?</Text>
                <Row style={{ flexWrap: 'wrap' }}>
                  {(['before', 'after', 'other'] as const).map((s) => (
                    <Chip key={s} label={s === 'before' ? 'Before the work' : s === 'after' ? 'After the work' : 'Other'} state={stage === s ? 'selected' : 'default'} onPress={() => setStage(s)} />
                  ))}
                </Row>
              </>
            ) : null}
            <Button label={file.kind === 'photo' ? 'Send photo' : 'Send document'} loading={busy} onPress={upload} />
            <Button variant="secondary" label={file.kind === 'photo' ? 'Remove photo' : 'Remove document'} onPress={() => setState('pick')} />
          </>
        ) : null}

        {state === 'sent' ? (
          <>
            <PageTitle title="Attachment sent" subtitle="Your attachment is now part of the job conversation." />
            <Notice title="Shared successfully" body={file?.name} />
            <Button label="Back to job" onPress={() => router.back()} />
          </>
        ) : null}

        {state === 'error' ? (
          <>
            <PageTitle title="Upload paused" subtitle="Your file is ready to retry." />
            <Notice tone="error" title="Unable to upload" body="Check your connection, then try again." />
            <Button label="Retry upload" loading={busy} onPress={upload} />
            <Button variant="secondary" label="Choose another file" onPress={() => setState('pick')} />
            <Text variant="small" color="muted">
              {file?.name}
            </Text>
          </>
        ) : null}
      </Screen>
    </SignInGate>
  );
}
