import React, { useEffect, useState, type ComponentType } from 'react';
import { AppState, Text, TextInput, type StyleProp, type TextStyle } from 'react-native';
import { joinPrivateGroup, listPrivateGroups, type CommunityClient, type PrivateGroup } from './community-client.cjs';
import UpcomingSessions from './UpcomingSessions';

type Member = { id: string; email?: string };
type GroupList = { userId: string; refresh: number } & (
  | { status: 'loading' | 'error' }
  | { status: 'ready'; groups: PrivateGroup[] }
);

type Props = {
  client: CommunityClient;
  discardSession: () => void;
  Button: ComponentType<{ label: string; onPress: () => void; disabled?: boolean }>;
  styles: { heading: StyleProp<TextStyle>; body: StyleProp<TextStyle>; input: StyleProp<TextStyle>; muted: StyleProp<TextStyle> };
};

export default function SatsangMembership({ client, discardSession, Button, styles }: Props) {
  const [member, setMember] = useState<Member | null | undefined>(undefined);
  const [groups, setGroups] = useState<GroupList>();
  const [refresh, setRefresh] = useState(0);
  const [active, setActive] = useState(AppState.currentState === 'active' || !AppState.currentState);
  const [pending, setPending] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    setMember(undefined);
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      setMember((previous) => user && previous?.id === user.id && previous.email === user.email
        ? previous
        : user ? { id: user.id, email: user.email } : null);
      if (!user) {
        setGroups(undefined);
        setCode('');
      }
    });
    function updateAppState(state: string | null) {
      const isActive = state === 'active' || !state;
      setActive(isActive);
      if (isActive) void client.auth.startAutoRefresh();
      else {
        setGroups(undefined);
        void client.auth.stopAutoRefresh();
      }
    }
    updateAppState(AppState.currentState);
    const appState = AppState.addEventListener('change', updateAppState);
    return () => {
      subscription.unsubscribe();
      appState.remove();
      void client.auth.stopAutoRefresh();
    };
  }, [client]);

  const userId = member?.id;
  useEffect(() => {
    if (!userId || !active) return;
    let current = true;
    setGroups({ userId, refresh, status: 'loading' });
    listPrivateGroups(client).then((items) => {
      if (current) setGroups({ userId, refresh, status: 'ready', groups: items });
    }).catch(() => {
      if (current) setGroups({ userId, refresh, status: 'error' });
    });
    return () => { current = false; };
  }, [client, userId, active, refresh]);

  async function signIn() {
    setPending(true);
    setMessage('');
    setPassword('');
    try {
      const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (error) setMessage(error.status === 400 || error.status === 401
        ? 'Check your email and password and try again.'
        : 'Could not sign in. Check your connection and try again.');
      else setEmail('');
    } catch {
      setMessage('Could not sign in. Check your connection and try again.');
    } finally {
      setPending(false);
    }
  }

  async function redeem() {
    setPending(true);
    setMessage('');
    try {
      const result = await joinPrivateGroup(client, code);
      if (result === 'invalid') setMessage('Paste the complete invite code.');
      else if (result === 'unavailable') setMessage('This invite is unavailable for your account.');
      else {
        setCode('');
        setMessage('Invitation accepted.');
        setRefresh((count) => count + 1);
      }
    } catch {
      setMessage('Could not redeem the invite. Check your connection and try again.');
    } finally {
      setPending(false);
    }
  }

  async function signOut() {
    setPending(true);
    setMessage('');
    setGroups(undefined);
    try {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) discardSession();
    } catch {
      discardSession();
    } finally {
      setCode('');
      setMember(null);
      setPending(false);
    }
  }

  if (member === undefined) return <Text style={styles.muted}>Checking sign-in…</Text>;

  if (!member) return <>
    <Text style={styles.body}>Sign in with your confirmed Satsang account to join a group.</Text>
    <TextInput accessibilityLabel="Account email" placeholder="Email" style={styles.input}
      keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email"
      value={email} onChangeText={setEmail} editable={!pending} />
    <TextInput accessibilityLabel="Account password" placeholder="Password" style={styles.input}
      secureTextEntry autoCapitalize="none" autoComplete="current-password"
      value={password} onChangeText={setPassword} editable={!pending} />
    <Button label={pending ? 'Signing in…' : 'Sign in'} onPress={() => void signIn()}
      disabled={pending || !email.trim() || !password} />
    {!!message && <Text accessibilityLiveRegion="polite" style={styles.body}>{message}</Text>}
  </>;

  const currentGroups = active && groups?.userId === member.id && groups.refresh === refresh ? groups : undefined;
  return <>
    <Text style={styles.muted}>{member.email ?? 'Signed in'}</Text>
    {currentGroups?.status === 'ready'
      ? (currentGroups.groups.length
        ? currentGroups.groups.map((group) => <Text key={group.id} style={styles.body}>{group.name}</Text>)
        : <Text style={styles.body}>You haven’t joined a private group yet.</Text>)
      : <Text accessibilityLiveRegion="polite" style={styles.muted}>
        {currentGroups?.status === 'error' ? 'Could not load groups. Check your connection and refresh.' : 'Loading private groups…'}
      </Text>}
    <Button label="Refresh groups and sessions" onPress={() => setRefresh((count) => count + 1)}
      disabled={pending || currentGroups?.status === 'loading'} />
    {currentGroups?.status === 'ready' && currentGroups.groups.length > 0 &&
      <UpcomingSessions key={`${member.id}:${refresh}`} client={client} styles={styles} />}
    <TextInput accessibilityLabel="Group invite code" placeholder="Invite code" style={styles.input}
      autoCapitalize="none" autoCorrect={false} autoComplete="off" secureTextEntry
      value={code} onChangeText={setCode} editable={!pending} />
    <Button label="Join with code" onPress={() => void redeem()} disabled={pending || !code.trim()} />
    {!!message && <Text accessibilityLiveRegion="polite" style={styles.body}>{message}</Text>}
    <Button label="Sign out" onPress={() => void signOut()} disabled={pending} />
  </>;
}
