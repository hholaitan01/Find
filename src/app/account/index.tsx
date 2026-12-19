import { router } from 'expo-router';
import { Bell, Briefcase, ChevronRight, ClipboardList, LogOut, Shield, UserCog } from 'lucide-react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { BackButton, PageTitle } from '@/components/blocks';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme/tokens';

const roleLabel = { seeker: 'Hiring', provider: 'Working', both: 'Hiring and working' } as const;

/** "Account" — Your account hub. */
export default function AccountScreen() {
  const { profile, myProvider } = useApp();
  const icon = (I: typeof Bell) => <I size={18} color={colors.green} />;
  return (
    <SignInGate title="Your account" subtitle="Sign in to see your jobs, updates and settings.">
      <Screen>
        <BackButton to="/" />
        <PageTitle
          title="Your account"
          subtitle={`${profile?.full_name || 'Your name'} • One account for hiring and working`}
        />
        <Button variant="outline" align="start" icon={icon(ClipboardList)} label="Your jobs" detail="›" onPress={() => router.push('/jobs')} />
        <Button variant="outline" align="start" icon={icon(Bell)} label="Updates" onPress={() => router.push('/account/notifications')} />
        <Button
          variant="outline"
          align="start"
          icon={icon(UserCog)}
          label="Preferred role"
          detail={profile ? roleLabel[profile.role] : undefined}
          onPress={() => router.push('/account/role')}
        />
        <Button
          variant="outline"
          align="start"
          icon={icon(Briefcase)}
          label={myProvider ? 'Business settings' : 'Offer your services'}
          onPress={() => router.push(myProvider ? '/business/settings' : '/onboarding/provider-setup')}
        />
        <Button variant="outline" align="start" icon={icon(Shield)} label="Privacy and safety" onPress={() => router.push('/account/privacy')} />
        <Button
          variant="outline"
          align="start"
          icon={<LogOut size={18} color={colors.urgentText} />}
          label="Sign out"
          onPress={() => router.push('/account/sign-out')}
        />
        <Button variant="ghost" label="Phone, email and name" icon={<ChevronRight size={16} color={colors.greenDark} />} onPress={() => router.push('/account/details')} />
      </Screen>
    </SignInGate>
  );
}
