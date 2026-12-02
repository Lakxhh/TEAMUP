/**
 * Supabase service layer for Shared Project Files (Stage F + Storage Upgrade).
 */

import { PickedMedia, resolveStorageUrls, uploadToBucket } from './storage';
import { supabase } from './supabase';
import { TeamFile } from '../types/collaboration';

export async function fetchTeamFiles(
  teamId: string
): Promise<{ data: TeamFile[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };

  const { data, error } = await supabase
    .from('team_files')
    .select(
      'id, team_id, uploaded_by, folder, file_name, file_url, storage_path, mime_type, file_size, created_at, profiles!team_files_uploaded_by_fkey(full_name)'
    )
    .eq('team_id', teamId)
    .order('created_at', { ascending: false });

  if (error) return { data: [], error: error.message };

  const rows = (data as any[]) ?? [];
  const storagePaths = rows.map((r) => r.storage_path).filter(Boolean) as string[];
  const signedMap = await resolveStorageUrls('team-files', storagePaths);

  return {
    data: rows.map((r) => ({
      id: r.id,
      team_id: r.team_id,
      uploaded_by: r.uploaded_by,
      folder: r.folder || 'General',
      file_name: r.file_name,
      file_url: (r.storage_path && signedMap[r.storage_path]) || r.file_url || '',
      storage_path: r.storage_path ?? '',
      mime_type: r.mime_type ?? '',
      file_size: r.file_size ?? 0,
      created_at: r.created_at,
      uploader_name: r.profiles?.full_name ?? 'Teammate',
    })),
    error: null,
  };
}

export async function addTeamFile(params: {
  teamId: string;
  uploadedBy: string;
  folder: string;
  fileName: string;
  fileUrl: string;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };

  const { error } = await supabase.from('team_files').insert({
    team_id: params.teamId,
    uploaded_by: params.uploadedBy,
    folder: params.folder.trim() || 'General',
    file_name: params.fileName.trim(),
    file_url: params.fileUrl.trim(),
  });

  if (!error) {
    await supabase.from('team_activity').insert({
      team_id: params.teamId,
      user_id: params.uploadedBy,
      activity_type: 'file_uploaded',
      description: `Shared file "${params.fileName.trim()}" in ${params.folder.trim() || 'General'}.`,
    });
  }

  return { error: error?.message ?? null };
}

export async function uploadAndAddTeamFile(params: {
  teamId: string;
  uploadedBy: string;
  folder: string;
  asset: PickedMedia;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };

  const cleanName = params.asset.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${params.teamId}/${Date.now()}_${cleanName}`;
  const up = await uploadToBucket({
    bucket: 'team-files',
    path: storagePath,
    uri: params.asset.uri,
    mimeType: params.asset.mimeType,
  });

  if (up.error || !up.path) {
    return { error: up.error || 'Upload failed.' };
  }

  const { error } = await supabase.from('team_files').insert({
    team_id: params.teamId,
    uploaded_by: params.uploadedBy,
    folder: params.folder.trim() || 'General',
    file_name: params.asset.fileName,
    file_url: '',
    storage_path: up.path,
    mime_type: params.asset.mimeType,
    file_size: params.asset.fileSize,
  });

  if (!error) {
    await supabase.from('team_activity').insert({
      team_id: params.teamId,
      user_id: params.uploadedBy,
      activity_type: 'file_uploaded',
      description: `Uploaded "${params.asset.fileName}" to ${params.folder.trim() || 'General'}.`,
    });
  }

  return { error: error?.message ?? null };
}

export async function deleteTeamFile(fileId: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('team_files').delete().eq('id', fileId);
  return { error: error?.message ?? null };
}
