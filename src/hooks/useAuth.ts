import { useContext } from 'react';

import { AuthContext, AuthContextValue } from '../context/AuthContext';

/**
 * Returns the active Supabase authentication context.
 * Must be called inside AuthProvider.
 */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
