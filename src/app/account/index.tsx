import { router } from 'expo-router';
import { Bell, Briefcase, ClipboardList, LogOut, Shield, UserCog } from 'lucide-react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { BackButton, PageTitle } from '@/components/blocks';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme/tokens';


/** "Account" — Your account hub. */
export default function AccountScreen() {
  const { profile, myProvider } = useApp();
  const icon = (I: typeof Bell) => <I size={18} color={colors.green} />;
  return (
    <SignInGate>
      <Screen>
        <BackButton to="/" />
        <PageTitle
          title="Your account"
          subtitle={`${profile?.full_name || 'Your name'} • One account for hiring and working`}
        />
        <Button variant="outline" align="start" icon={icon(ClipboardList)} label="My jobs" onPress={() => router.push('/jobs')} />
        <Button variant="outline" align="start" icon={icon(Bell)} label="Notifications" onPress={() => router.push('/account/notifications')} />
        <Button
          variant="outline"
          align="start"
          icon={icon(UserCog)}
          label="Role preferences"
          onPress={() => router.push('/account/role')}
        />
        <Button
          variant="outline"
          align="start"
          icon={icon(Briefcase)}
          label="Business settings"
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
      </Screen>
    </SignInGate>
  );
}
