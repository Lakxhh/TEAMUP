/**
 * Navigation-related TypeScript definitions for TeamUp's primary tabs and routes.
 */
export type TabIconName =
  | 'home'
  | 'search'
  | 'opportunities'
  | 'teams'
  | 'messages';

export type MainTabConfig = {
  name: 'index' | 'search' | 'opportunities' | 'teams' | 'messages';
  title: string;
  icon: TabIconName;
};
