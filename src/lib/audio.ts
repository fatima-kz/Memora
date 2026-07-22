import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system/legacy';

let recordingInstance: Audio.Recording | null = null;

export async function ensureAudioPermission(): Promise<boolean> {
  const { status } = await Audio.requestPermissionsAsync();
  return status === 'granted';
}

export async function startRecording(): Promise<{ uri: string }> {
  // Clean up any previous recording first
  if (recordingInstance) {
    try {
      await recordingInstance.stopAndUnloadAsync();
    } catch {}
    recordingInstance = null;
  }

  const ok = await ensureAudioPermission();
  if (!ok) throw new Error('Microphone permission denied');

  await Audio.setAudioModeAsync({
    allowsRecordingIOS: true,
    playsInSilentModeIOS: true,
  });

  recordingInstance = new Audio.Recording();
  await recordingInstance.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
  await recordingInstance.startAsync();

  // Wait a moment to ensure file is created
  await new Promise((r) => setTimeout(r, 200));

  const uri = recordingInstance.getURI();
  if (!uri) throw new Error('Recording did not create a file');
  return { uri };
}

export async function stopRecording(): Promise<{ uri: string }> {
  if (!recordingInstance) throw new Error('No active recording');
  await recordingInstance.stopAndUnloadAsync();
  const uri = recordingInstance.getURI();
  recordingInstance = null;
  if (!uri) throw new Error('Recording produced no file');
  return { uri };
}

export async function fileToBlob(uri: string): Promise<Blob> {
  const base64 = await FileSystem.readAsStringAsync(uri, {
    encoding: 'base64' as never,
  });
  if (!base64) throw new Error('Recording file is empty');
  return new Blob([base64], { type: 'audio/m4a' });
}

export function audioContentType(): string {
  return 'audio/m4a';
}
