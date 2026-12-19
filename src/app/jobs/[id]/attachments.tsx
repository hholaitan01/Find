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
import { BackButton, Notice, PageTitle, Photo } from '@/components/blocks';
import { fileSize, uploadJobAttachment, type PickedFile } from '@/lib/jobs';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme/tokens';

const MAX_BYTES = 10 * 1024 * 1024;

/** "Attachments", "Attachment photo / document", "Attachment sent" and "Attachment error". */
export default function Attachments() {
  const { id } = useLocalSearchParams<{ id: string }>();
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
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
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
      await uploadJobAttachment(userId, id, file);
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
            <PageTitle title="Share job details" subtitle="Add a photo of the problem or a document such as measurements or a written scope." />
            {problem ? <Notice tone="error" title="File too large" body={problem} /> : null}
            <Button variant="outline" align="start" label="Add a photo" icon={<Camera size={16} color={colors.green} />} onPress={pickPhoto} />
            <Button variant="outline" align="start" label="Add a document" icon={<FileText size={16} color={colors.green} />} onPress={pickDocument} />
            <Button variant="ghost" label="Back to job" onPress={() => router.back()} />
          </>
        ) : null}

        {state === 'review' && file ? (
          <>
            <PageTitle title={file.kind === 'photo' ? 'Review your photo' : 'Review your document'} subtitle="Only you and the other person on this job can see it." />
            {file.kind === 'photo' ? <Photo image={file.uri} height={240} label={file.name} /> : null}
            <Notice tone="info" title={file.name} body={[file.kind === 'photo' ? 'Photo' : 'Document', fileSize(file.size)].filter(Boolean).join(' • ')} />
            <Button label="Share" loading={busy} onPress={upload} />
            <Button variant="secondary" label="Choose another" onPress={() => setState('pick')} />
          </>
        ) : null}

        {state === 'sent' ? (
          <>
            <PageTitle title="Attachment sent" subtitle="It’s now part of the job agreement." />
            <Notice title="Shared successfully" body={file?.name} />
            <Button label="Back to job" onPress={() => router.back()} />
            <Button variant="secondary" label="Share another" onPress={() => setState('pick')} />
          </>
        ) : null}

        {state === 'error' ? (
          <>
            <PageTitle title="Upload paused" subtitle="Your file is ready to retry." />
            <Notice tone="error" title="Unable to upload" body="Check your connection, then try again." />
            <Button label="Try again" loading={busy} onPress={upload} />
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
