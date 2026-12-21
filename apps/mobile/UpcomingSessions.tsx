import React, { useEffect, useState } from 'react';
import { Text, View, type StyleProp, type TextStyle } from 'react-native';
import { listUpcomingSessions, type CommunityClient, type UpcomingSession } from './community-client.cjs';

type Props = {
  client: CommunityClient;
  styles: { heading: StyleProp<TextStyle>; body: StyleProp<TextStyle>; muted: StyleProp<TextStyle> };
};

export default function UpcomingSessions({ client, styles }: Props) {
  const [sessions, setSessions] = useState<UpcomingSession[] | null>();

  useEffect(() => {
    let current = true;
    listUpcomingSessions(client).then((items) => {
      if (current) setSessions(items);
    }).catch(() => {
      if (current) setSessions(null);
    });
    return () => { current = false; };
  }, [client]);

  const formatter = new Intl.DateTimeFormat(undefined, {
    weekday: 'short', year: 'numeric', month: 'short', day: 'numeric',
    hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  });

  return <View style={{ gap: 8 }}>
    <Text accessibilityRole="header" style={styles.heading}>Upcoming sessions</Text>
    {sessions?.length ? sessions.map((session) => {
      const start = new Date(session.starts_at);
      return <View key={session.id}>
        <Text style={styles.body}>{session.title}</Text>
        <Text style={styles.muted}>{session.community_name}</Text>
        <Text style={styles.muted}>{Number.isFinite(start.getTime()) ? formatter.format(start) : 'Start time unavailable'}</Text>
      </View>;
    }) : <Text accessibilityLiveRegion="polite" style={styles.muted}>
      {sessions === undefined ? 'Loading upcoming sessions…' : sessions === null
        ? 'Could not load sessions. Check your connection and refresh.'
        : 'No upcoming sessions.'}
    </Text>}
  </View>;
}
