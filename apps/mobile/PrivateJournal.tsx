import React, { useEffect, useRef, useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { requireOptionalNativeModule } from 'expo';
import { randomUUID } from 'expo-crypto';
import {
  deleteJournalEntry, readJournal, saveJournalEntry, type JournalEntry, type JournalStorage,
} from '../../packages/journal-engine/src';

const storage = requireOptionalNativeModule<JournalStorage>('SatsangPrivateJournal');
type Editor = { entry?: JournalEntry; draft: string };

function JournalButton({ title, onPress, disabled = false }: {
  title: string; onPress: () => void; disabled?: boolean;
}) {
  return <Pressable
    accessibilityRole="button"
    accessibilityState={{ disabled }}
    disabled={disabled}
    onPress={onPress}
    style={[s.button, disabled && s.disabled]}
  >
    <Text style={s.buttonText}>{title}</Text>
  </Pressable>;
}

export default function PrivateJournal({ onClose }: { onClose: () => void }) {
  const [entries, setEntries] = useState<JournalEntry[] | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const writing = useRef(false);

  useEffect(() => {
    if (!storage) return;
    let mounted = true;
    readJournal(storage).then((loaded) => {
      if (mounted) setEntries(loaded);
    }).catch(() => {
      if (mounted) setLoadFailed(true);
    });
    return () => { mounted = false; };
  }, [loadAttempt]);

  function goBack() {
    if (writing.current) return;
    if (!editor) {
      onClose();
      return;
    }
    if (editor.draft === (editor.entry?.text ?? '')) {
      setEditor(null);
      return;
    }
    Alert.alert('Discard this draft?', 'You’ll lose your unsaved edits.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard draft', style: 'destructive', onPress: () => setEditor(null) },
    ], { cancelable: true });
  }

  async function saveChanges(operation: () => Promise<JournalEntry[]>, failureTitle: string) {
    if (writing.current) return;
    writing.current = true;
    setSaving(true);
    try {
      setEntries(await operation());
      setEditor(null);
    } catch {
      Alert.alert(failureTitle, 'Try again.');
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }

  function saveEntry() {
    if (!storage || !entries || !editor?.draft.trim()) return;
    const vault = storage;
    void saveChanges(() => saveJournalEntry(vault, entries, {
      id: editor.entry?.id ?? randomUUID(),
      text: editor.draft,
      updatedAt: new Date().toISOString(),
    }), 'Could not save the entry');
  }

  function confirmDelete() {
    if (!storage || !entries || !editor?.entry) return;
    const vault = storage;
    const { id } = editor.entry;
    Alert.alert('Delete this entry?', 'This removes the entry from your journal.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete entry', style: 'destructive', onPress: () => {
        void saveChanges(() => deleteJournalEntry(vault, entries, id), 'Could not delete the entry');
      } },
    ], { cancelable: true });
  }

  function renderContent() {
    if (!storage) return <Text accessibilityRole="alert" style={s.body}>Open the installed Satsang app to use the private journal.</Text>;
    if (loadFailed) return <>
      <Text accessibilityRole="alert" style={s.body}>The journal is unavailable. Check that your device is unlocked, then try again.</Text>
      <JournalButton title="Retry" onPress={() => {
        setLoadFailed(false);
        setLoadAttempt((attempt) => attempt + 1);
      }} />
    </>;
    if (!entries) return <Text accessibilityLiveRegion="polite" style={s.body}>Opening the journal…</Text>;
    if (editor) return <>
      <TextInput
        accessibilityLabel="Journal entry"
        placeholder="Write an entry"
        placeholderTextColor="#655A4D"
        value={editor.draft}
        onChangeText={(draft) => setEditor((active) => active ? { ...active, draft } : active)}
        multiline
        editable={!saving}
        autoCorrect={false}
        spellCheck={false}
        autoComplete="off"
        importantForAutofill="no"
        style={s.input}
      />
      <JournalButton title={saving ? 'Saving…' : 'Save entry'} onPress={saveEntry} disabled={saving || !editor.draft.trim()} />
      {editor.entry && <JournalButton title="Delete entry" onPress={confirmDelete} disabled={saving} />}
    </>;

    return <>
      <Text style={s.body}>Entries are saved on this device.</Text>
      <JournalButton title="New entry" onPress={() => setEditor({ draft: '' })} />
      {!entries.length && <Text style={s.body}>No entries yet.</Text>}
      {entries.map((entry) => <Pressable
        key={entry.id}
        accessibilityRole="button"
        onPress={() => setEditor({ entry, draft: entry.text })}
        style={s.entry}
      >
        <Text numberOfLines={2} style={s.entryText}>{entry.text}</Text>
        <Text style={s.date}>{new Date(entry.updatedAt).toLocaleDateString()}</Text>
      </Pressable>)}
    </>;
  }

  return <Modal animationType="slide" onRequestClose={goBack}>
    <SafeAreaProvider>
      <SafeAreaView style={s.screen}>
        <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={s.header}>
            <Text accessibilityRole="header" style={s.title}>{editor ? 'Journal entry' : 'Private journal'}</Text>
            <JournalButton title={editor ? 'Back to entries' : 'Close journal'} onPress={goBack} disabled={saving} />
          </View>
          <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
            {renderContent()}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  </Modal>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF6EE' },
  header: { padding: 16, gap: 10, borderBottomWidth: 1, borderBottomColor: '#DCD1BE' },
  content: { padding: 16, gap: 12, width: '100%', maxWidth: 900, alignSelf: 'center' },
  title: { fontSize: 28, fontWeight: '700', color: '#3F3226' },
  body: { fontSize: 16, lineHeight: 24, color: '#3F3226' },
  input: { minHeight: 190, borderWidth: 1, borderColor: '#AA9677', borderRadius: 12, padding: 14,
    backgroundColor: '#FFFDF8', fontSize: 16, lineHeight: 24, textAlignVertical: 'top', color: '#3F3226' },
  button: { backgroundColor: '#EDE2CC', padding: 12, borderRadius: 10, alignItems: 'center' },
  buttonText: { fontWeight: '600', color: '#533B1B', fontSize: 15 },
  disabled: { opacity: 0.5 },
  entry: { backgroundColor: '#FFFDF8', borderWidth: 1, borderColor: '#DCD1BE', borderRadius: 12,
    padding: 14, gap: 6 },
  entryText: { fontSize: 16, lineHeight: 24, color: '#3F3226' },
  date: { fontSize: 13, color: '#655A4D' },
});
