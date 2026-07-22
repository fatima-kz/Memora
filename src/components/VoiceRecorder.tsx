import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text } from 'react-native';
import { Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/theme/colors';
import { ensureAudioPermission, startRecording, stopRecording } from '@/lib/audio';

interface Props {
  onComplete: (uri: string) => void;
  disabled?: boolean;
}

export function VoiceRecorder({ onComplete, disabled }: Props) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [saving, setSaving] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  const begin = async () => {
    if (disabled || recording || saving || activeRef.current) return;
    activeRef.current = true;
    try {
      const ok = await ensureAudioPermission();
      if (!ok) {
        Alert.alert('Permission needed', 'Microphone permission was denied.');
        return;
      }
      await startRecording();
      setRecording(true);
      setSeconds(0);
      timer.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch (e) {
      Alert.alert('Recording failed', (e as Error).message);
    } finally {
      activeRef.current = false;
    }
  };

  const end = async () => {
    if (disabled || !recording || saving) return;
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setRecording(false);
    setSaving(true);
    try {
      const { uri } = await stopRecording();
      onComplete(uri);
    } catch (e) {
      Alert.alert('Save failed', (e as Error).message);
    } finally {
      setSaving(false);
      setSeconds(0);
    }
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  return (
    <Pressable
      onPress={recording ? end : begin}
      disabled={disabled || saving}
      style={({ pressed }) => [styles.button, recording && styles.recording, pressed && styles.pressed]}
    >
      {saving ? (
        <ActivityIndicator color={theme.text} />
      ) : (
        <>
          <Ionicons name={recording ? 'stop-circle' : 'mic'} size={26} color={recording ? '#fff' : theme.text} />
          <Text style={[styles.label, recording && styles.labelActive]}>
            {recording ? `${mm}:${ss} — tap to stop` : 'Tap to record'}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: theme.surface2,
    borderRadius: 16,
    paddingVertical: 18,
    borderWidth: 1,
    borderColor: theme.border,
  },
  recording: { backgroundColor: theme.voice, borderColor: theme.voice },
  pressed: { opacity: 0.9 },
  label: { color: theme.textMuted, fontSize: 14, fontWeight: '600' },
  labelActive: { color: '#fff' },
});
