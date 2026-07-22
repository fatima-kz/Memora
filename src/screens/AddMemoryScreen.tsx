import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useSaveMemory } from '@/api/mutations';
import { theme } from '@/theme/colors';
import { VoiceRecorder } from '@/components/VoiceRecorder';

type Mode = 'text' | 'voice' | 'photo';

export function AddMemoryScreen() {
  const [mode, setMode] = useState<Mode>('text');
  const [text, setText] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const save = useSaveMemory();
  const saving = save.isPending;

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Allow photo access to add photo memories.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'] as never,
      quality: 0.8,
    });
    const asset = res.assets?.[0];
    if (!res.canceled && asset) setImageUri(asset.uri);
  };

  const saveText = async () => {
    if (!text.trim()) return;
    try {
      const m = await save.mutateAsync({ kind: 'text', text });
      setDone(m.summary || 'Saved.');
      setText('');
    } catch (e) {
      Alert.alert('Save failed', (e as Error).message);
    }
  };

  const saveVoice = async (uri: string) => {
    try {
      const m = await save.mutateAsync({ kind: 'voice', fileUri: uri });
      setDone(m.summary || m.text || 'Saved.');
    } catch (e) {
      Alert.alert('Save failed', (e as Error).message);
    }
  };

  const savePhoto = async () => {
    if (!imageUri) return;
    try {
      const m = await save.mutateAsync({ kind: 'photo', fileUri: imageUri, text });
      setDone(m.summary || 'Saved.');
      setText('');
      setImageUri(null);
    } catch (e) {
      Alert.alert('Save failed', (e as Error).message);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Add memory</Text>
          <Text style={styles.sub}>Capture it now. Memora makes it searchable.</Text>

          <View style={styles.segments}>
            {(['text', 'voice', 'photo'] as Mode[]).map((m) => (
              <TouchableOpacity
                key={m}
                style={[styles.seg, mode === m && styles.segActive]}
                onPress={() => {
                  setMode(m);
                  setDone(null);
                }}
              >
                <Ionicons
                  name={(m === 'text' ? 'pencil' : m === 'voice' ? 'mic' : 'image') as 'pencil'}
                  size={16}
                  color={mode === m ? '#fff' : theme.textMuted}
                />
                <Text style={[styles.segText, mode === m && styles.segTextActive]}>
                  {m === 'text' ? 'Text' : m === 'voice' ? 'Voice' : 'Photo'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {mode === 'text' && (
            <View style={styles.field}>
              <TextInput
                style={styles.textarea}
                value={text}
                onChangeText={setText}
                placeholder="Need to remember…"
                placeholderTextColor={theme.textFaint}
                multiline
                textAlignVertical="top"
                autoFocus
              />
              <TouchableOpacity style={styles.saveBtn} onPress={saveText} disabled={saving || !text.trim()}>
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Save</Text>}
              </TouchableOpacity>
            </View>
          )}

          {mode === 'voice' && (
            <View style={styles.field}>
              <VoiceRecorder onComplete={saveVoice} disabled={saving} />
              <Text style={styles.hint}>
                {saving ? 'Transcribing & saving…' : 'Hold the button, speak, then release to save.'}
              </Text>
            </View>
          )}

          {mode === 'photo' && (
            <View style={styles.field}>
              {imageUri ? (
                <Image source={{ uri: imageUri }} style={styles.preview} resizeMode="cover" />
              ) : (
                <TouchableOpacity style={styles.pickBtn} onPress={pickImage}>
                  <Ionicons name="images-outline" size={28} color={theme.textMuted} />
                  <Text style={styles.pickText}>Choose a photo</Text>
                </TouchableOpacity>
              )}
              <TextInput
                style={styles.textarea}
                value={text}
                onChangeText={setText}
                placeholder="Add a caption (optional)"
                placeholderTextColor={theme.textFaint}
                multiline
                textAlignVertical="top"
              />
              <TouchableOpacity style={styles.saveBtn} onPress={savePhoto} disabled={saving || !imageUri}>
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Save</Text>}
              </TouchableOpacity>
              {imageUri && (
                <TouchableOpacity onPress={() => setImageUri(null)} style={{ alignSelf: 'center', marginTop: 10 }}>
                  <Text style={styles.clearImg}>Remove photo</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {done && (
            <View style={styles.doneCard}>
              <Ionicons name="checkmark-circle" size={20} color={theme.success} />
              <Text style={styles.doneText}>{done}</Text>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  content: { padding: 20, paddingBottom: 40 },
  title: { color: theme.text, fontSize: 24, fontWeight: '700' },
  sub: { color: theme.textMuted, fontSize: 14, marginTop: 2 },
  segments: { flexDirection: 'row', backgroundColor: theme.surface, borderRadius: 12, padding: 4, marginTop: 18 },
  seg: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 9,
  },
  segActive: { backgroundColor: theme.primary },
  segText: { color: theme.textMuted, fontSize: 13, fontWeight: '600' },
  segTextActive: { color: '#fff' },
  field: { marginTop: 18, gap: 12 },
  textarea: {
    backgroundColor: theme.surface,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: theme.text,
    fontSize: 15,
    minHeight: 120,
    borderWidth: 1,
    borderColor: theme.borderSoft,
  },
  saveBtn: {
    backgroundColor: theme.primary,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  hint: { color: theme.textMuted, fontSize: 13, textAlign: 'center', paddingHorizontal: 8, lineHeight: 18 },
  pickBtn: {
    backgroundColor: theme.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.borderSoft,
    borderStyle: 'dashed',
    height: 160,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pickText: { color: theme.textMuted, fontSize: 14 },
  preview: { width: '100%', height: 220, borderRadius: 14 },
  clearImg: { color: theme.danger, fontSize: 13, fontWeight: '600' },
  doneCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(61,214,140,0.12)',
    borderRadius: 12,
    padding: 12,
    marginTop: 16,
  },
  doneText: { color: theme.success, fontSize: 14, fontWeight: '600', flex: 1 },
});
