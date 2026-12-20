import type { ImagePickerAsset } from 'expo-image-picker';
import { router } from 'expo-router';
import { Camera, FileBadge, IdCard } from 'lucide-react-native';
import { useState } from 'react';
import { Image, View } from 'react-native';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { OptionList } from '@/components/OptionList';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, Card, Loading, Notice, PageTitle, SectionTitle } from '@/components/blocks';
import { monthYear } from '@/lib/format';
import { CERTIFICATE_KINDS, capturePhoto, submitVerification, uploadVerificationPhoto, useMyVerification } from '@/lib/verification';
import { useApp } from '@/state/AppState';
import { colors, radius, space } from '@/theme/tokens';

/** "Get verified": NIN, selfie, ID photo and an optional trade certificate, reviewed by Find. */
export default function Verify() {
  return (
    <SignInGate tab="business">
      <VerifyScreen />
    </SignInGate>
  );
}

function PhotoSlot({ title, hint, asset, onPick, icon }: { title: string; hint: string; asset: ImagePickerAsset | null; onPick: () => void; icon: React.ReactNode }) {
  return (
    <Card>
      <View style={{ flexDirection: 'row', gap: space[8], alignItems: 'center' }}>
        {icon}
        <Text variant="label">{title}</Text>
      </View>
      <Text variant="small" color="muted">
        {hint}
      </Text>
      {asset ? <Image source={{ uri: asset.uri }} style={{ width: '100%', height: 180, borderRadius: radius[12] }} resizeMode="cover" /> : null}
      <Button size="sm" variant="secondary" label={asset ? 'Retake' : 'Take photo'} onPress={onPick} />
    </Card>
  );
}

function VerifyScreen() {
  const { userId, myProvider: p, refreshProfile } = useApp();
  const current = useMyVerification();
  const [nin, setNin] = useState('');
  const [selfie, setSelfie] = useState<ImagePickerAsset | null>(null);
  const [idDoc, setIdDoc] = useState<ImagePickerAsset | null>(null);
  const [cert, setCert] = useState<ImagePickerAsset | null>(null);
  const [certKind, setCertKind] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(false);

  if (!p) {
    return (
      <Screen tab="business">
        <BackButton to="/business" />
        <PageTitle title="Get verified" subtitle="Set up your business profile first." />
        <Button label="Set up my business" onPress={() => router.push('/onboarding/provider-setup')} />
      </Screen>
    );
  }
  if (current.isLoading) {
    return (
      <Screen tab="business">
        <BackButton to="/business" />
        <Loading />
      </Screen>
    );
  }

  const r = current.data;
  const ready = nin.replace(/\D/g, '').length === 11 && selfie && idDoc && (!cert || certKind);

  const submit = async () => {
    if (!userId || !selfie || !idDoc) return;
    setBusy(true);
    setError(null);
    try {
      const [selfiePath, idPath, certPath] = await Promise.all([
        uploadVerificationPhoto(userId, selfie, 'selfie'),
        uploadVerificationPhoto(userId, idDoc, 'id'),
        cert ? uploadVerificationPhoto(userId, cert, 'certificate') : Promise.resolve(null),
      ]);
      await submitVerification({ nin: nin.replace(/\D/g, ''), selfie_path: selfiePath, id_doc_path: idPath, certificate_path: certPath, certificate_kind: cert ? certKind : null });
      setRetry(false);
      await current.refetch();
      await refreshProfile();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Not submitted. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const status = (
    <>
      {p.id_verified ? (
        <Notice title="ID verified" body={`Your identity was checked${p.verified_at ? ` in ${monthYear(p.verified_at)}` : ''}. The Verified badge shows on your profile.`} />
      ) : null}
      {p.trade_verified ? <Notice title="Trade certified" body="Your professional certificate was checked." /> : null}
    </>
  );

  if (r?.status === 'submitted' && !retry) {
    return (
      <Screen tab="business">
        <BackButton to="/business" />
        <PageTitle title="Checking your details" subtitle="Most checks are done within one working day. We’ll notify you." />
        <Card>
          <Text variant="label">NIN ending {r.nin_last4}</Text>
          <Text variant="small" color="muted">
            Selfie and ID photo received{r.certificate_kind ? ` • ${r.certificate_kind}` : ''}
          </Text>
        </Card>
        <Button label="Back to dashboard" onPress={() => router.navigate('/business')} />
      </Screen>
    );
  }

  if ((p.id_verified && !retry) || (r?.status === 'approved' && !retry)) {
    return (
      <Screen tab="business">
        <BackButton to="/business" />
        <PageTitle title="You’re verified" subtitle="Customers see which checks you passed on your profile." />
        {status}
        {!p.trade_verified ? (
          <Button variant="secondary" label="Add a trade certificate" onPress={() => setRetry(true)} />
        ) : null}
        <Button label="View public profile" onPress={() => router.push('/business/profile')} />
      </Screen>
    );
  }

  return (
    <Screen tab="business">
      <BackButton to="/business" />
      <PageTitle title="Get verified" subtitle="Verified providers get more enquiries. Your NIN is checked, then only its last 4 digits are kept." />
      {r?.status === 'rejected' ? <Notice tone="warning" title="Your last check needs another look" body={r.reviewer_note ?? 'Retake your photos and try again.'} /> : null}

      <SectionTitle>1. Your NIN</SectionTitle>
      <Field
        placeholder="11-digit NIN"
        keyboardType="number-pad"
        maxLength={11}
        value={nin}
        onChangeText={(t) => setNin(t.replace(/\D/g, ''))}
        accessibilityLabel="National Identification Number"
      />

      <SectionTitle>2. Photos</SectionTitle>
      <PhotoSlot
        title="Selfie"
        hint="Face the camera in good light, no glasses or cap."
        asset={selfie}
        icon={<Camera size={18} color={colors.green} />}
        onPick={async () => setSelfie((await capturePhoto(true)) ?? selfie)}
      />
      <PhotoSlot
        title="ID card"
        hint="NIN slip, driver’s licence, voter’s card or passport. All four corners in the photo."
        asset={idDoc}
        icon={<IdCard size={18} color={colors.green} />}
        onPick={async () => setIdDoc((await capturePhoto(false)) ?? idDoc)}
      />

      <SectionTitle>3. Trade certificate (optional)</SectionTitle>
      <Text variant="small" color="muted">
        Adds a “Trade certified” check, e.g. COREN for electricians and engineers.
      </Text>
      <PhotoSlot
        title="Certificate"
        hint="A clear photo of the certificate."
        asset={cert}
        icon={<FileBadge size={18} color={colors.green} />}
        onPick={async () => setCert((await capturePhoto(false)) ?? cert)}
      />
      {cert ? <OptionList options={CERTIFICATE_KINDS.map((k) => ({ label: k, value: k }))} selected={certKind} onSelect={setCertKind} /> : null}

      {error ? <Notice tone="error" title="Not submitted" body={error} /> : null}
      <Button label="Submit for checking" disabled={!ready} loading={busy} onPress={submit} />
      <Button variant="ghost" label="Cancel" onPress={() => (retry ? setRetry(false) : router.navigate('/business'))} />
    </Screen>
  );
}
