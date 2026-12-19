import { createContext } from 'preact';
import { useCallback, useContext, useEffect, useState } from 'preact/hooks';
import { ensureProfiles, getActiveProfileId, getSettings, saveSettings, setActiveProfileId, type Profile, type Settings } from './db/repo';
import { setIgnoreSilentSwitch, setSoundEnabled } from './platform/sound';
import { useRoute } from './router';
import { t } from './strings';
import { Today } from './screens/Today';
import { Player } from './screens/Player';
import { LogRun } from './screens/LogRun';
import { History } from './screens/History';
import { Library } from './screens/Library';
import { SettingsScreen } from './screens/Settings';
import { PoseSheet } from './screens/PoseSheet';

export interface AppState {
  profiles: Profile[];
  profileId: string;
  settings: Settings;
  setProfileId(id: string): Promise<void>;
  updateSettings(s: Settings): Promise<void>;
  reloadProfiles(): Promise<void>;
}

const Ctx = createContext<AppState | null>(null);
export const useApp = (): AppState => useContext(Ctx)!;

export function App() {
  const route = useRoute();
  const [state, setState] = useState<Omit<AppState, 'setProfileId' | 'updateSettings' | 'reloadProfiles'> | null>(null);

  const load = useCallback(async () => {
    const [profiles, profileId, settings] = await Promise.all([ensureProfiles(t.settings.defaultNames), getActiveProfileId(), getSettings()]);
    setSoundEnabled(settings.soundOn);
    setIgnoreSilentSwitch(settings.beepOnSilent);
    setState({ profiles, profileId, settings });
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (!state) return null;
  const app: AppState = {
    ...state,
    setProfileId: async (id) => { await setActiveProfileId(id); setState({ ...state, profileId: id }); },
    updateSettings: async (s) => { await saveSettings(s); setSoundEnabled(s.soundOn); setIgnoreSilentSwitch(s.beepOnSilent); setState({ ...state, settings: s }); },
    reloadProfiles: load,
  };

  const [path, param] = route.split('/').filter(Boolean);
  let screen;
  switch (path) {
    case 'play': screen = <Player key={app.profileId} />; break;
    case 'run': screen = <LogRun />; break;
    case 'history': screen = <History />; break;
    case 'library': screen = <Library id={param} />; break;
    case 'settings': screen = <SettingsScreen />; break;
    case 'poses': screen = <PoseSheet />; break;
    default: screen = <Today />;
  }
  const tab = path ?? 'today';
  return (
    <Ctx.Provider value={app}>
      {screen}
      {path !== 'play' && (
        <nav class="tabs">
          <a href="#/" class={tab === 'today' || tab === 'run' ? 'active' : ''}>{t.nav.today}</a>
          <a href="#/history" class={tab === 'history' ? 'active' : ''}>{t.nav.history}</a>
          <a href="#/library" class={tab === 'library' ? 'active' : ''}>{t.nav.library}</a>
          <a href="#/settings" class={tab === 'settings' ? 'active' : ''}>{t.nav.settings}</a>
        </nav>
      )}
    </Ctx.Provider>
  );
}
