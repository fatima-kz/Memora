import { supabase } from '@/lib/supabase';

const MEDIA_BUCKET = 'media';

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer as ArrayBuffer;
}

export async function uploadBase64(
  userId: string,
  base64: string,
  contentType: string,
  ext: string,
): Promise<string> {
  const path = `${userId}/${Date.now()}.${ext}`;
  const arrayBuffer = base64ToArrayBuffer(base64);
  const { data, error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, arrayBuffer, {
      contentType,
      upsert: false,
    });
  if (error) throw error;
  return data.path;
}

export async function deleteMedia(path: string): Promise<void> {
  await supabase.storage.from(MEDIA_BUCKET).remove([path]);
}

export async function getSignedUrl(path: string, expiresIn = 120): Promise<string> {
  const { data, error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .createSignedUrl(path, expiresIn);
  if (error) throw error;
  return data.signedUrl;
}
