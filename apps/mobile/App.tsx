import React, { useEffect, useMemo, useRef, useState } from 'react';
import 'react-native-url-polyfill/auto';
import Constants from 'expo-constants';
import { Alert, AppState, BackHandler, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Storage from 'expo-sqlite/kv-store';
import {
  clearReadingHistory, exportLearningActivity, passageForLocalDay, readLearningActivity, recordPassage, toggleBookmark,
} from '../../packages/learning-engine/src';
import {
  guidedStudy, readStudyJourneyPosition, resolveStudyJourney, saveStudyJourneyPosition,
  type StudyJourneyPosition, type StudyJourneyStep,
} from '../../packages/learning-engine/src/guided-study';
import { validateMediaUrl } from '../../packages/media-engine/src';
import type { Passage } from '../../packages/shared-types/src';
import type { StudyEvidencePacket } from '../../packages/knowledge-engine/src/study-evidence';
import PrivateJournal from './PrivateJournal';
import SatsangMembership from './SatsangMembership';
import { createCommunityClient } from './community-client.cjs';
import { removeCachedLearningExport, shareLearningActivity } from './learning-export';
import { openScriptureReader, type ScriptureReader } from './scripture';

const tabs = ['Home', 'Library', 'Explore', 'Satsang', 'My Journey'] as const;
const communitySettings = Constants.expoConfig?.extra?.community;
const usbCommunityDemo = Platform.OS === 'android' && communitySettings?.usbDemo === true;

function openCommunityClient() {
  return createCommunityClient(communitySettings, __DEV__ || usbCommunityDemo);
}
type Tab = typeof tabs[number];
type ReaderState = { status: 'loading' | 'error' } | { status: 'ready'; reader: ScriptureReader };
type PassageView = { id: string; mode: 'reading' | 'practice' };

function Button({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[s.button, disabled && { opacity: 0.5 }]}
    >
      <Text style={s.buttonText}>{label}</Text>
    </Pressable>
  );
}

function Tile({ title, children }: { title: string; children: React.ReactNode }) {
  return <View style={s.tile}><Text accessibilityRole="header" style={s.heading}>{title}</Text>{children}</View>;
}

function SanskritText({ passage }: { passage: Passage }) {
  return <>
    <Text style={s.sanskrit}>{passage.sanskrit}</Text>
    <Text style={s.muted}>Sanskrit source · {passage.provenance.source} · {passage.provenance.version}</Text>
  </>;
}

function StudyGloss({ passage }: { passage: Passage }) {
  return <>
    <Text accessibilityRole="header" style={s.heading}>Study gloss</Text>
    <Text style={s.body}>{passage.gloss}</Text>
    <Text style={s.muted}>{passage.glossProvenance.source} · {passage.glossProvenance.version}</Text>
  </>;
}

function useAndroidBack(onExit: () => void) {
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onExit();
      return true;
    });
    return () => back.remove();
  }, [onExit]);
}

function VersePractice({ passage, onExit }: { passage: Passage; onExit: () => void }) {
  const [revealed, setRevealed] = useState(false);
  useAndroidBack(onExit);

  return <Tile title={`Practice ${passage.citation}`}>
    <Text style={s.body}>Try reciting the Sanskrit from memory.</Text>
    <Button label={revealed ? 'Hide Sanskrit' : 'Reveal Sanskrit'} onPress={() => setRevealed((visible) => !visible)} />
    {revealed && <SanskritText passage={passage} />}
    <Button label="Back to verse" onPress={onExit} />
  </Tile>;
}

function GuidedStudy({ steps, position, onMove, onExit }: {
  steps: readonly StudyJourneyStep<Passage>[];
  position: StudyJourneyPosition;
  onMove: (position: StudyJourneyPosition) => void;
  onExit: () => void;
}) {
  useAndroidBack(onExit);

  if (position === 'completed') {
    return <Tile title="Journey complete">
      <Text style={s.body}>You reached the end of {guidedStudy.title}.</Text>
      <Button label="Study again" onPress={() => onMove(guidedStudy.steps[0].passageId)} />
      <Button label="Back to My Journey" onPress={onExit} />
    </Tile>;
  }

  const index = steps.findIndex((step) => step.passageId === position);
  const step = steps[index];
  const previous = steps[index - 1];
  const next = steps[index + 1];
  return <Tile title={`Verse ${index + 1} of ${steps.length} · ${step.passage.citation}`}>
    <SanskritText passage={step.passage} />
    <StudyGloss passage={step.passage} />
    <Text accessibilityRole="header" style={s.heading}>Study question</Text>
    <Text style={s.body}>{step.question}</Text>
    <Button label={next ? 'Next verse' : 'Finish journey'} onPress={() => onMove(next?.passageId ?? 'completed')} />
    {previous && <Button label="Previous verse" onPress={() => onMove(previous.passageId)} />}
    <Button label="Back to My Journey" onPress={onExit} />
  </Tile>;
}

function useStudyDate() {
  const [date, setDate] = useState(() => new Date());

  useEffect(() => {
    const nextMidnight = new Date(date);
    nextMidnight.setHours(24, 0, 0, 0);
    const timer = setTimeout(() => setDate(new Date()), Math.max(0, nextMidnight.getTime() - Date.now()));
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') setDate(new Date());
    });
    return () => {
      clearTimeout(timer);
      appState.remove();
    };
  }, [date]);

  return date;
}

function Workspace() {
  const [tab, setTab] = useState<Tab>('Home');
  const [communityClient, setCommunityClient] = useState(openCommunityClient);
  const [selected, setSelected] = useState<PassageView | null>(null);
  const [query, setQuery] = useState('');
  const [saved, setSaved] = useState<string[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [journeyPosition, setJourneyPosition] = useState<StudyJourneyPosition | null>(null);
  const [journeyOpen, setJourneyOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [exporting, setExporting] = useState(false);
  const shareInProgress = useRef(false);
  const [zoom, setZoom] = useState('');
  const [youtube, setYoutube] = useState('');
  const [readerState, setReaderState] = useState<ReaderState>({ status: 'loading' });
  const [readerAttempt, setReaderAttempt] = useState(0);
  const studyDate = useStudyDate();
  const { width } = useWindowDimensions();

  useEffect(() => {
    let mounted = true;
    Promise.all([Storage.getItem('zoom'), Storage.getItem('youtube')])
      .then(([meeting, recording]) => {
        if (!mounted) return;
        const activity = readLearningActivity(Storage);
        setSaved(activity.bookmarks);
        setHistory(activity.readingHistory);
        setJourneyPosition(readStudyJourneyPosition(Storage));
        setZoom(meeting ?? '');
        setYoutube(recording ?? '');
        setReady(true);
      })
      .catch(() => {
        if (!mounted) return;
        setStorageError(true);
        setReady(true);
      });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    let mounted = true;
    let connection: ScriptureReader | undefined;
    openScriptureReader().then((reader) => {
      if (!mounted) {
        reader.close();
        return;
      }
      connection = reader;
      setReaderState({ status: 'ready', reader });
    }).catch(() => {
      if (mounted) setReaderState({ status: 'error' });
    });
    return () => {
      mounted = false;
      connection?.close();
    };
  }, [readerAttempt]);

  const reader = readerState.status === 'ready' ? readerState.reader : undefined;
  const byId = useMemo(() => new Map(reader?.passages.map((passage) => [passage.id, passage])), [reader]);
  const journeySteps = useMemo(() => resolveStudyJourney(byId), [byId]);
  const current = selected ? byId.get(selected.id) : undefined;
  const activeJourneyPosition = tab === 'My Journey' && journeyOpen ? journeyPosition : null;
  let contentKey: string = tab;
  if (tab === 'Library' && selected) contentKey = `Library:${selected.id}:${selected.mode}`;
  if (activeJourneyPosition && journeySteps) contentKey = `Guided study:${activeJourneyPosition}`;
  const evidence = useMemo(() => {
    if (!reader || !query.trim()) return undefined;
    try {
      return reader.studyEvidence(query);
    } catch {
      return null;
    }
  }, [reader, query]);
  const related = useMemo(() => {
    if (!reader || !current) return [];
    try {
      return reader.related(current.id);
    } catch {
      return null;
    }
  }, [reader, current]);

  function persistMediaLink(key: 'zoom' | 'youtube', value: string) {
    if (!storageError) Storage.setItem(key, value).catch(() => setStorageError(true));
  }

  function open(passage: Passage, mode: PassageView['mode'] = 'reading') {
    setSelected({ id: passage.id, mode });
    setTab('Library');
    try {
      setHistory(recordPassage(Storage, passage.id));
    } catch {
      setStorageError(true);
    }
  }

  function toggle(id: string) {
    try {
      setSaved(toggleBookmark(Storage, id));
    } catch {
      setStorageError(true);
    }
  }

  function openGuidedStudy() {
    try {
      const savedPosition = readStudyJourneyPosition(Storage);
      const position = savedPosition ?? guidedStudy.steps[0].passageId;
      if (savedPosition === null) saveStudyJourneyPosition(Storage, position);
      setJourneyPosition(position);
      setJourneyOpen(true);
    } catch {
      Alert.alert('Could not open the study journey', 'Try opening the journey again.');
    }
  }

  function moveGuidedStudy(position: StudyJourneyPosition) {
    try {
      saveStudyJourneyPosition(Storage, position);
      setJourneyPosition(position);
    } catch {
      Alert.alert('Could not save your place', 'Try again.');
    }
  }

  async function exportActivity() {
    if (shareInProgress.current) return;
    shareInProgress.current = true;
    setExporting(true);
    try {
      const available = await shareLearningActivity(exportLearningActivity(Storage));
      if (!available) Alert.alert('File sharing unavailable', 'This device cannot share a learning activity file.');
    } catch {
      Alert.alert('Could not export learning activity', 'Try exporting again.');
    } finally {
      shareInProgress.current = false;
      setExporting(false);
    }
  }

  function clearHistory() {
    if (shareInProgress.current) return;
    try {
      removeCachedLearningExport();
      clearReadingHistory(Storage);
      setHistory([]);
    } catch {
      Alert.alert('Could not clear reading history', 'Try clearing your history again.');
    }
  }

  function confirmHistoryReset() {
    Alert.alert(
      'Clear reading history?',
      'This clears Recently explored and resets Continue learning. Your bookmarks will be kept.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear history', style: 'destructive', onPress: clearHistory },
      ],
      { cancelable: true },
    );
  }

  async function launch(raw: string, provider: 'zoom' | 'youtube') {
    const safe = validateMediaUrl(raw, provider);
    if (!safe) {
      Alert.alert('Invalid link', 'Use an HTTPS meeting or video link from the selected provider.');
      return;
    }
    persistMediaLink(provider, safe);
    try {
      await Linking.openURL(safe);
    } catch {
      Alert.alert('Unable to open link', 'Check that your device can open this URL.');
    }
  }

  function passageButton(passage: Passage, accessibilityLabel?: string) {
    return (
      <Pressable key={passage.id} accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={() => open(passage)} style={s.list}>
        <Text style={s.heading}>{passage.citation}</Text>
        <Text style={s.body}>{passage.gloss}</Text>
      </Pressable>
    );
  }

  function renderStoredPassages(ids: readonly string[], empty: string) {
    const found = ids.map((id) => byId.get(id)).filter((passage) => passage !== undefined);
    return found.length ? found.map((passage) => passageButton(passage)) : <Text style={s.body}>{empty}</Text>;
  }

  function renderStudyEvidence(packet: StudyEvidencePacket) {
    if (packet.status === 'insufficient_evidence') {
      return <Text accessibilityLiveRegion="polite" style={s.body}>No supporting evidence in the sample corpus.</Text>;
    }

    return <>
      <Text accessibilityRole="header" style={s.heading}>Matching sources</Text>
      {packet.sources.map((source) => {
        const passage = byId.get(source.passageId);
        return passage && <View key={source.passageId} style={s.list}>
          <Text style={s.heading}>{source.citation}</Text>
          <Text style={s.muted}>Study gloss</Text>
          <Text style={s.body}>{source.studyGloss.text}</Text>
          <Text style={s.muted}>{source.studyGloss.provenance.source} · {source.studyGloss.provenance.version}</Text>
          <Button label={`Read ${source.citation} and its sources`} onPress={() => open(passage)} />
        </View>;
      })}
      {packet.studyQuestion && <>
        <Text accessibilityRole="header" style={s.heading}>Study question</Text>
        <Text style={s.body}>{packet.studyQuestion}</Text>
      </>}
      {packet.related.length > 0 && <>
        <Text accessibilityRole="header" style={s.heading}>Related by shared concepts</Text>
        {packet.related.map((connection) => {
          const passage = byId.get(connection.passageId);
          const labels = reader?.concepts.filter((concept) => connection.sharedConceptIds.includes(concept.id));
          return passage && <View key={connection.passageId} style={s.list}>
            <Text style={s.muted}>{labels?.map((concept) => concept.label).join(' · ')}</Text>
            <Button label={`Open related verse ${connection.citation}`} onPress={() => open(passage)} />
          </View>;
        })}
      </>}
    </>;
  }

  function renderContent() {
    if (!ready) return <Text>Loading local study data…</Text>;
    if (tab === 'Satsang') {
      return <>
        <Tile title={usbCommunityDemo ? 'Private groups · USB demo' : 'Private groups'}>
          {communityClient ? <SatsangMembership client={communityClient} Button={Button} styles={s}
            discardSession={() => setCommunityClient(openCommunityClient())} />
            : <Text style={s.muted}>This build has no private-group connection configured.</Text>}
        </Tile>
        <Tile title="Existing Zoom meeting">
          <TextInput accessibilityLabel="Zoom meeting URL" autoCapitalize="none" keyboardType="url" value={zoom} onChangeText={setZoom} placeholder="https://…zoom.us/j/…" style={s.input} />
          <Button label="Join Zoom" onPress={() => void launch(zoom, 'zoom')} />
        </Tile>
        <Tile title="Past Satsang recording">
          <TextInput accessibilityLabel="YouTube recording URL" autoCapitalize="none" keyboardType="url" value={youtube} onChangeText={setYoutube} placeholder="https://youtu.be/…" style={s.input} />
          <Button label="Watch on YouTube" onPress={() => void launch(youtube, 'youtube')} />
        </Tile>
      </>;
    }
    if (tab === 'My Journey') {
      if (activeJourneyPosition && journeySteps) {
        return <GuidedStudy
          steps={journeySteps}
          position={activeJourneyPosition}
          onMove={moveGuidedStudy}
          onExit={() => setJourneyOpen(false)}
        />;
      }
      const journeyAction = journeyPosition === 'completed' ? 'Review guided study'
        : journeyPosition ? 'Resume guided study' : 'Start guided study';
      return <>
        <Tile title="Private journal">
          <Button label="Open journal" onPress={() => setJournalOpen(true)} />
        </Tile>
        {reader ? <>
          <Tile title="Guided study">
            <Text style={s.heading}>{guidedStudy.title}</Text>
            {journeySteps ? <>
              <Text style={s.body}>Read three sample verses with a study question for each.</Text>
              <Button label={journeyAction} onPress={openGuidedStudy} />
            </> : <Text style={s.body}>The verses for this study journey are unavailable.</Text>}
          </Tile>
          <Tile title="Bookmarks">{renderStoredPassages(saved, 'No bookmarks yet.')}</Tile>
          <Tile title="Recently explored">{renderStoredPassages(history, 'No verses explored yet.')}</Tile>
        </> : <Text style={s.muted}>{readerState.status === 'loading' ? 'Opening the scripture library…' : 'Verse details are unavailable.'}</Text>}
        <Tile title="Learning activity">
          <Text style={s.body}>Export your bookmarks and reading history as a JSON file.</Text>
          <Button label={exporting ? 'Opening share options…' : 'Export learning activity'} onPress={() => void exportActivity()} disabled={exporting} />
          <Button label="Clear reading history" onPress={confirmHistoryReset} disabled={!history.length || exporting} />
        </Tile>
      </>;
    }
    if (!reader) {
      if (readerState.status === 'loading') return <Text>Opening the scripture library…</Text>;
      return <Tile title="Scripture library unavailable">
        <Text accessibilityRole="alert" style={s.body}>The local scripture database could not be opened.</Text>
        <Button label="Retry local library" onPress={() => {
          setReaderState({ status: 'loading' });
          setReaderAttempt((attempt) => attempt + 1);
        }} />
      </Tile>;
    }

    switch (tab) {
      case 'Home': {
        const first = reader.passages[0];
        const daily = passageForLocalDay(reader.passages, studyDate);
        const last = byId.get(history[0]);
        return <>
          {daily && <Tile title="Today's shloka">
            <Text style={s.sanskrit}>{daily.sanskrit}</Text><Text style={s.body}>{daily.gloss}</Text>
            <Button label={`Explore ${daily.citation}`} onPress={() => open(daily)} />
            <Button label={`Practice ${daily.citation}`} onPress={() => open(daily, 'practice')} />
          </Tile>}
          <Tile title="Continue learning">
            {last ? passageButton(last) : <Button label={`Start with ${first.citation}`} onPress={() => open(first)} />}
          </Tile>
          <Tile title="Your Satsang">
            <Text style={s.body}>Connect your existing Zoom meeting or a past YouTube recording.</Text>
            <Button label="Open Satsang" onPress={() => setTab('Satsang')} />
          </Tile>
          <Tile title="Explore an inquiry">
            <Button label="Find verses and concepts" onPress={() => setTab('Explore')} />
          </Tile>
        </>;
      }
      case 'Library': {
        if (!current) {
          const chapters = new Set(reader.passages.map((passage) => passage.chapter));
          return [...chapters].map((chapter) => <Tile key={chapter} title={`Chapter ${chapter}`}>
            {reader.passages.filter((passage) => passage.chapter === chapter).map((passage) => passageButton(passage))}
          </Tile>);
        }
        if (selected?.mode === 'practice') {
          return <VersePractice
            passage={current}
            onExit={() => setSelected({ id: current.id, mode: 'reading' })}
          />;
        }
        return <Tile title={current.citation}>
          <Button label="All sample verses" onPress={() => setSelected(null)} />
          <SanskritText passage={current} />
          <StudyGloss passage={current} />
          <Button label={saved.includes(current.id) ? 'Remove bookmark' : 'Bookmark verse'} onPress={() => toggle(current.id)} />
          <Button label="Practice from memory" onPress={() => setSelected({ id: current.id, mode: 'practice' })} />
          <Text accessibilityRole="header" style={s.heading}>Related passages</Text>
          {related === null ? <Text accessibilityRole="alert" style={s.body}>Related passages are unavailable.</Text>
            : related.length ? related.map((passage) => passageButton(passage, `Open related verse ${passage.citation}`))
              : <Text style={s.body}>No related sample passages.</Text>}
        </Tile>;
      }
      case 'Explore':
        return <Tile title="Explore scripture">
          <TextInput accessibilityLabel="Search scripture" value={query} onChangeText={setQuery} placeholder="Try equanimity or BG 2.47" style={s.input} />
          {evidence === null ? <Text accessibilityRole="alert" style={s.body}>Local search failed. Edit your query to try again.</Text>
            : evidence === undefined ? reader.concepts.map((concept) => <Button key={concept.id} label={concept.label} onPress={() => setQuery(concept.label)} />)
              : renderStudyEvidence(evidence)}
        </Tile>;
    }
  }

  return <SafeAreaView style={s.screen}>
    <View style={s.header}>
      <Text style={s.eyebrow}>SATSANG · PHASE 0</Text>
      <Text accessibilityRole="header" style={s.title}>{tab === 'Home' ? 'Namaste' : tab}</Text>
      <Text style={s.muted}>{reader ? `Prototype · ${reader.passages.length} sample verses · local data only` : 'Prototype · local data only'}</Text>
    </View>
    <ScrollView key={contentKey} contentContainerStyle={[s.content, { maxWidth: width > 750 ? 900 : undefined, alignSelf: width > 750 ? 'center' : undefined, width: '100%' }]} keyboardShouldPersistTaps="handled">
      {storageError && <Text accessibilityRole="alert" style={s.muted}>Local storage unavailable. Changes may not survive closing the app.</Text>}
      {renderContent()}
    </ScrollView>
    <View style={s.nav}>
      {tabs.map((item) => <Pressable key={item} accessibilityRole="tab" accessibilityState={{ selected: tab === item }}
        onPress={() => {
          setTab(item);
          setJourneyOpen(false);
          if (item === 'Library') setSelected(null);
        }} style={[s.navItem, tab === item && s.active]}>
        <Text style={s.navText}>{item}</Text>
      </Pressable>)}
    </View>
    {journalOpen && <PrivateJournal onClose={() => setJournalOpen(false)} />}
  </SafeAreaView>;
}

export default function App() {
  return <SafeAreaProvider><Workspace /></SafeAreaProvider>;
}

const s=StyleSheet.create({screen:{flex:1,backgroundColor:'#FAF6EE'},header:{paddingHorizontal:20,paddingTop:12,paddingBottom:12},eyebrow:{fontSize:12,color:'#78551D',fontWeight:'700',letterSpacing:1.4},title:{fontSize:32,fontWeight:'700',color:'#3F3226'},muted:{fontSize:13,color:'#655A4D',lineHeight:20},content:{padding:16,gap:14},tile:{backgroundColor:'#FFFDF8',borderColor:'#DCD1BE',borderWidth:1,borderRadius:16,padding:16,gap:12},heading:{fontSize:19,fontWeight:'600',color:'#3F3226'},body:{fontSize:16,lineHeight:24,color:'#3F3226'},sanskrit:{fontSize:22,lineHeight:38,color:'#4C3A26'},button:{backgroundColor:'#EDE2CC',padding:12,borderRadius:10,alignItems:'center'},buttonText:{fontWeight:'600',color:'#533B1B',fontSize:15},list:{paddingVertical:12,borderBottomWidth:1,borderColor:'#E6DDCF',gap:5},input:{borderWidth:1,borderColor:'#AA9677',borderRadius:10,padding:12,fontSize:16,color:'#3F3226'},nav:{flexDirection:'row',padding:6,borderTopWidth:1,borderColor:'#DCD1BE'},navItem:{flex:1,paddingVertical:12,alignItems:'center',borderRadius:10},active:{backgroundColor:'#EDE2CC'},navText:{fontSize:12,fontWeight:'600',color:'#533B1B',textAlign:'center'}});
