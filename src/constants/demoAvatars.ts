import { ImageSourcePropType } from 'react-native';

const DEMO_AVATAR_MAP: Record<string, ImageSourcePropType> = {
  'demo://avatar-1': require('../../assets/demo-avatars/avatar-1.jpg'),
  'demo://avatar-2': require('../../assets/demo-avatars/avatar-2.jpg'),
  'demo://avatar-3': require('../../assets/demo-avatars/avatar-3.jpg'),
  'demo://avatar-4': require('../../assets/demo-avatars/avatar-4.jpg'),
  'demo://avatar-5': require('../../assets/demo-avatars/avatar-5.jpg'),
  'demo://avatar-6': require('../../assets/demo-avatars/avatar-6.jpg'),
  'demo://avatar-7': require('../../assets/demo-avatars/avatar-7.jpg'),
  'demo://avatar-8': require('../../assets/demo-avatars/avatar-8.jpg'),
  'demo://avatar-9': require('../../assets/demo-avatars/avatar-9.jpg'),
  'demo://avatar-10': require('../../assets/demo-avatars/avatar-10.jpg'),
  'demo://avatar-11': require('../../assets/demo-avatars/avatar-11.jpg'),
};

/**
 * Resolves either a bundled demo://avatar-N asset or a remote http(s) URL.
 */
export function resolveAvatarSource(
  avatarUrl?: string | null
): ImageSourcePropType | null {
  if (!avatarUrl) return null;
  const trimmed = avatarUrl.trim();
  if (!trimmed) return null;
  if (DEMO_AVATAR_MAP[trimmed]) {
    return DEMO_AVATAR_MAP[trimmed];
  }
  return { uri: trimmed };
}
