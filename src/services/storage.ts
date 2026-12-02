/**
 * Shared Supabase Storage upload & signed-URL helpers for Expo Go.
 * Supports avatars (public), showcase-media (RLS-protected), and team-files (RLS-protected).
 */

import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

import { supabase } from './supabase';

export type StorageBucket =
  | 'avatars'
  | 'showcase-media'
  | 'team-files'
  | 'learning-submissions'
  | 'verification-docs';

export interface PickedMedia {
  uri: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
}

/**
 * Prompts the user to pick an image from their photo library.
 */
export async function pickImageAsset(options?: {
  aspect?: [number, number];
  allowsEditing?: boolean;
}): Promise<{ asset: PickedMedia | null; error: string | null }> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    return { asset: null, error: 'Photo library permission is required to upload images.' };
  }

  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: options?.allowsEditing ?? true,
    aspect: options?.aspect ?? [16, 9],
    quality: 0.8,
  });

  if (res.canceled || !res.assets?.length) {
    return { asset: null, error: null };
  }

  const a = res.assets[0];
  const ext = (a.fileName?.split('.').pop() || a.uri.split('.').pop() || 'jpg').toLowerCase();
  const safeName = a.fileName || `image_${Date.now()}.${ext}`;
  return {
    asset: {
      uri: a.uri,
      fileName: safeName,
      mimeType: a.mimeType || `image/${ext === 'jpg' ? 'jpeg' : ext}`,
      fileSize: a.fileSize ?? 0,
    },
    error: null,
  };
}

/**
 * Prompts the user to pick any file/document from device storage.
 */
export async function pickDocumentAsset(): Promise<{
  asset: PickedMedia | null;
  error: string | null;
}> {
  const res = await DocumentPicker.getDocumentAsync({
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (res.canceled || !res.assets?.length) {
    return { asset: null, error: null };
  }

  const a = res.assets[0];
  return {
    asset: {
      uri: a.uri,
      fileName: a.name || `file_${Date.now()}`,
      mimeType: a.mimeType || 'application/octet-stream',
      fileSize: a.size ?? 0,
    },
    error: null,
  };
}

/**
 * Uploads a local file URI to Supabase Storage using ArrayBuffer.
 * Returns the storage path on success.
 */
export async function uploadToBucket(params: {
  bucket: StorageBucket;
  path: string;
  uri: string;
  mimeType: string;
}): Promise<{ path: string | null; publicUrl: string | null; error: string | null }> {
  if (!supabase) return { path: null, publicUrl: null, error: 'Supabase is not configured.' };

  try {
    const response = await fetch(params.uri);
    const arrayBuffer = await response.arrayBuffer();

    const { error } = await supabase.storage
      .from(params.bucket)
      .upload(params.path, arrayBuffer, {
        contentType: params.mimeType,
        upsert: true,
      });

    if (error) {
      return { path: null, publicUrl: null, error: error.message };
    }

    if (params.bucket === 'avatars') {
      const { data } = supabase.storage.from('avatars').getPublicUrl(params.path);
      return { path: params.path, publicUrl: `${data.publicUrl}?t=${Date.now()}`, error: null };
    }

    const { data: signed } = await supabase.storage
      .from(params.bucket)
      .createSignedUrl(params.path, 3600);

    return {
      path: params.path,
      publicUrl: signed?.signedUrl ?? null,
      error: null,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Upload failed.';
    return { path: null, publicUrl: null, error: msg };
  }
}

/**
 * Resolves a list of storage paths (or external http URLs) into displayable URLs.
 */
export async function resolveStorageUrls(
  bucket: StorageBucket,
  rawPaths: string[]
): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  const storagePaths: string[] = [];

  for (const raw of rawPaths) {
    if (!raw) continue;
    if (/^https?:\/\//i.test(raw)) {
      result[raw] = raw;
    } else {
      storagePaths.push(raw);
    }
  }

  if (!supabase || storagePaths.length === 0) return result;

  if (bucket === 'avatars') {
    for (const p of storagePaths) {
      const { data } = supabase.storage.from('avatars').getPublicUrl(p);
      result[p] = data.publicUrl;
    }
    return result;
  }

  const { data } = await supabase.storage
    .from(bucket)
    .createSignedUrls(storagePaths, 3600);

  if (data) {
    for (const entry of data) {
      if (entry.path && entry.signedUrl) {
        result[entry.path] = entry.signedUrl;
      }
    }
  }

  return result;
}
