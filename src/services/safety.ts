/**
 * Supabase service layer for Moderation, Reporting & Safety (Step 14).
 */

import { PickedMedia, resolveStorageUrls, uploadToBucket } from './storage';
import { supabase } from './supabase';

export type ReportTargetType =
  | 'user'
  | 'team'
  | 'opportunity'
  | 'showcase'
  | 'message'
  | 'review';
export type ReportReason = 'spam' | 'harassment' | 'inappropriate' | 'scam' | 'other';

export interface ContentReport {
  id: string;
  reporter_id: string;
  target_type: ReportTargetType;
  target_id: string;
  reason: ReportReason;
  details: string;
  status: 'open' | 'reviewed' | 'resolved';
  created_at: string;
}

export interface BlockedUser {
  blocked_id: string;
  created_at: string;
  full_name?: string;
  username?: string | null;
}

export async function submitContentReport(params: {
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  details?: string;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('content_reports').insert({
    reporter_id: params.reporterId,
    target_type: params.targetType,
    target_id: params.targetId,
    reason: params.reason,
    details: (params.details ?? '').trim(),
  });
  return { error: error?.message ?? null };
}

export async function blockUser(
  blockerId: string,
  blockedId: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('user_blocks').upsert(
    { blocker_id: blockerId, blocked_id: blockedId },
    { onConflict: 'blocker_id,blocked_id' }
  );
  return { error: error?.message ?? null };
}

export async function unblockUser(
  blockerId: string,
  blockedId: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('user_blocks')
    .delete()
    .eq('blocker_id', blockerId)
    .eq('blocked_id', blockedId);
  return { error: error?.message ?? null };
}

export async function fetchBlockedUsers(
  blockerId: string
): Promise<{ data: BlockedUser[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };
  const { data, error } = await supabase
    .from('user_blocks')
    .select('blocked_id, created_at, profiles!user_blocks_blocked_id_fkey(full_name, username)')
    .eq('blocker_id', blockerId)
    .order('created_at', { ascending: false });

  if (error) return { data: [], error: error.message };
  return {
    data: ((data as any[]) ?? []).map((r) => ({
      blocked_id: r.blocked_id,
      created_at: r.created_at,
      full_name: r.profiles?.full_name ?? 'User',
      username: r.profiles?.username ?? null,
    })),
    error: null,
  };
}

export interface SecurityAuditLog {
  id: string;
  event_type: string;
  details: string;
  created_at: string;
}

export async function fetchSecurityAuditLogs(
  userId: string
): Promise<SecurityAuditLog[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('security_audit_logs')
    .select('id, event_type, details, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(10);
  return (data as SecurityAuditLog[] | null) ?? [];
}

export async function verifyCampusEmailDomain(): Promise<{
  domain: string | null;
  error: string | null;
}> {
  if (!supabase) return { domain: null, error: 'Supabase is not configured.' };
  const { data, error } = await supabase.rpc('verify_campus_email');
  return { domain: (data as string) ?? null, error: error?.message ?? null };
}

export async function verifyGithubAccount(
  githubUrl: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.rpc('verify_github_profile', {
    p_github_url: githubUrl,
  });
  return { error: error?.message ?? null };
}

export async function signOutOtherDevices(): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.auth.signOut({ scope: 'others' });
  return { error: error?.message ?? null };
}

export async function changeMyPassword(
  newPassword: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  if (newPassword.length < 8) {
    return { error: 'Password must be at least 8 characters.' };
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  return { error: error?.message ?? null };
}

export async function deleteMyAccount(): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.rpc('delete_my_account');
  if (!error) {
    await supabase.auth.signOut();
  }
  return { error: error?.message ?? null };
}

export interface VerificationRequestItem {
  id: string;
  user_id: string;
  verification_type: 'student' | 'college' | 'professional';
  institution_name: string;
  doc_path: string;
  signed_doc_url?: string;
  status: 'pending' | 'approved' | 'rejected';
  review_note: string;
  created_at: string;
  applicant_name?: string;
}

export async function verifyInstitutionalStudentEmail(): Promise<{
  domain: string | null;
  error: string | null;
}> {
  if (!supabase) return { domain: null, error: 'Supabase is not configured.' };
  const { data, error } = await supabase.rpc('verify_institutional_student_email');
  return { domain: (data as string) ?? null, error: error?.message ?? null };
}

export async function submitVerificationRequest(params: {
  userId: string;
  verificationType: 'student' | 'college' | 'professional';
  institutionName: string;
  document?: PickedMedia | null;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };

  let docPath = '';
  if (params.document) {
    const clean = params.document.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const up = await uploadToBucket({
      bucket: 'verification-docs',
      path: `${params.userId}/id_${Date.now()}_${clean}`,
      uri: params.document.uri,
      mimeType: params.document.mimeType,
    });
    if (up.error) return { error: up.error };
    docPath = up.path ?? '';
  }

  const { error } = await supabase.from('verification_requests').insert({
    user_id: params.userId,
    verification_type: params.verificationType,
    institution_name: params.institutionName.trim(),
    doc_path: docPath,
  });
  return { error: error?.message ?? null };
}

export async function fetchMyVerificationRequests(
  userId: string
): Promise<VerificationRequestItem[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('verification_requests')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  return (data as VerificationRequestItem[] | null) ?? [];
}

export interface PrivacySettings {
  show_contact_links: boolean;
  show_online_status: boolean;
  show_portfolio_public: boolean;
  allow_team_invites: 'everyone' | 'connections' | 'none';
}

export async function updatePrivacySettings(
  userId: string,
  settings: PrivacySettings
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase
    .from('profiles')
    .update(settings)
    .eq('id', userId);
  return { error: error?.message ?? null };
}

export interface LoginSessionItem {
  id: string;
  device_label: string;
  platform: string;
  is_suspicious: boolean;
  created_at: string;
}

export async function recordAndFetchLoginSessions(
  userId: string,
  platform: string
): Promise<LoginSessionItem[]> {
  if (!supabase) return [];
  const { data: existing } = await supabase
    .from('login_sessions')
    .select('id, device_label, platform, is_suspicious, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(10);

  const list = (existing as LoginSessionItem[] | null) ?? [];
  const seenPlatform = list.some((s) => s.platform === platform);
  if (list.length === 0 || !seenPlatform) {
    await supabase.from('login_sessions').insert({
      user_id: userId,
      device_label: `${platform.toUpperCase()} App`,
      platform,
      is_suspicious: list.length > 0 && !seenPlatform,
    });
  }
  return list;
}

export async function fetchAdminModerationOverview(): Promise<{
  isAdmin: boolean;
  reports: ContentReport[];
  verifications: VerificationRequestItem[];
}> {
  if (!supabase) return { isAdmin: false, reports: [], verifications: [] };
  const { data: isAdmin } = await supabase.rpc('is_app_admin');
  if (!isAdmin) return { isAdmin: false, reports: [], verifications: [] };

  const [{ data: reps }, { data: verifs }] = await Promise.all([
    supabase.from('content_reports').select('*').order('created_at', { ascending: false }).limit(40),
    supabase
      .from('verification_requests')
      .select('*, profile:profiles!verification_requests_user_id_fkey(full_name)')
      .order('created_at', { ascending: false })
      .limit(40),
  ]);

  const docPaths = ((verifs as any[]) ?? []).map((v) => v.doc_path).filter(Boolean);
  const signedMap = await resolveStorageUrls('verification-docs', docPaths);

  return {
    isAdmin: true,
    reports: (reps as ContentReport[] | null) ?? [],
    verifications: ((verifs as any[]) ?? []).map((v) => ({
      ...v,
      applicant_name: v.profile?.full_name ?? 'User',
      signed_doc_url: v.doc_path ? signedMap[v.doc_path] : undefined,
    })),
  };
}

export async function adminReviewVerification(params: {
  requestId: string;
  approved: boolean;
  note?: string;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.rpc('admin_review_verification', {
    p_request_id: params.requestId,
    p_approved: params.approved,
    p_note: params.note ?? '',
  });
  return { error: error?.message ?? null };
}

export async function adminTakeModerationAction(params: {
  reportId: string | null;
  targetUserId: string | null;
  action: 'warning' | 'restrict' | 'suspend' | 'restore' | 'dismiss_report';
  reason?: string;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.rpc('admin_take_moderation_action', {
    p_report_id: params.reportId,
    p_target_user_id: params.targetUserId,
    p_action: params.action,
    p_reason: params.reason ?? '',
  });
  return { error: error?.message ?? null };
}

export async function fetchMyReports(
  reporterId: string
): Promise<{ data: ContentReport[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase is not configured.' };
  const { data, error } = await supabase
    .from('content_reports')
    .select('id, reporter_id, target_type, target_id, reason, details, status, created_at')
    .eq('reporter_id', reporterId)
    .order('created_at', { ascending: false })
    .limit(30);

  if (error) return { data: [], error: error.message };
  return { data: (data as ContentReport[]) ?? [], error: null };
}
