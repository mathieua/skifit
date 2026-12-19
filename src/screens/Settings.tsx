import { useState } from 'preact/hooks';
import { useApp } from '../app';
import { buildBackup, ImportError, importBackup, parseBackup, saveFile, toCsv } from '../db/backup';
import { saveProfile } from '../db/repo';
import { isoDay } from '../logic/week';
import { beepEnd, setSoundEnabled, unlock } from '../platform/sound';
import { t } from '../strings';

const S = t.settings;

export function SettingsScreen() {
  const app = useApp();
  const [msg, setMsg] = useState<string | null>(null);
  const [names, setNames] = useState<Record<string, string>>(() => Object.fromEntries(app.profiles.map((p) => [p.id, p.name])));

  async function rename(id: string) {
    const name = names[id]?.trim();
    if (!name) return;
    await saveProfile({ id, name });
    await app.reloadProfiles();
  }

  async function exportJson() {
    const b = await buildBackup();
    await saveFile(`skifit-backup-${isoDay(new Date())}.json`, 'application/json', JSON.stringify(b, null, 1));
  }
  async function exportCsv() {
    const b = await buildBackup();
    await saveFile(`skifit-log-${isoDay(new Date())}.csv`, 'text/csv', toCsv(b));
  }
  async function importFile(e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const b = parseBackup(await file.text());
      if (!confirm(S.importConfirm)) return;
      const c = await importBackup(b);
      await app.reloadProfiles();
      setMsg(S.imported(c.sessions, c.runs));
    } catch (err) {
      setMsg(err instanceof ImportError ? S.importError : String(err));
    }
  }

  const st = app.settings;
  const num = (v: string, min: number, max: number, fallback: number) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
  };

  return (
    <main class="screen">
      <h1>{S.title}</h1>

      <section class="card">
        <h2>{S.profiles}</h2>
        {app.profiles.map((p) => (
          <div class="row" style="margin-bottom:10px">
            <input aria-label={S.name} value={names[p.id] ?? ''} class="grow"
              onInput={(e) => setNames({ ...names, [p.id]: (e.target as HTMLInputElement).value })}
              onBlur={() => rename(p.id)} />
            {p.id === app.profileId
              ? <span class="chip">{S.active}</span>
              : <button class="small" onClick={() => app.setProfileId(p.id)}>{S.use}</button>}
          </div>
        ))}
        <p class="small muted">{S.profilesHelp}</p>
      </section>

      <section class="card">
        <label class="field toggle">
          <span><strong>{S.sound}</strong></span>
          <input type="checkbox" checked={st.soundOn} onChange={(e) => { const on = (e.target as HTMLInputElement).checked; setSoundEnabled(on); void app.updateSettings({ ...st, soundOn: on }); }} />
        </label>
        <label class="field toggle" style="margin-top:10px">
          <span><strong>{S.beepOnSilent}</strong><br /><span class="small muted help-text">{S.beepOnSilentHelp}</span></span>
          <input type="checkbox" checked={st.beepOnSilent} onChange={(e) => void app.updateSettings({ ...st, beepOnSilent: (e.target as HTMLInputElement).checked })} />
        </label>
        <button class="small" onClick={() => { unlock(); beepEnd(); }}>{S.testSound}</button>
        <p class="small muted" style="margin-top:8px">{S.soundHelp}</p>
        <div class="row" style="margin-top:12px">
          <label class="field grow"><span>{S.rest}</span>
            <input type="number" inputMode="numeric" min={15} max={300} value={st.restDefault}
              onChange={(e) => app.updateSettings({ ...st, restDefault: num((e.target as HTMLInputElement).value, 15, 300, st.restDefault) })} /></label>
          <label class="field grow"><span>{S.restCore}</span>
            <input type="number" inputMode="numeric" min={15} max={300} value={st.restCore}
              onChange={(e) => app.updateSettings({ ...st, restCore: num((e.target as HTMLInputElement).value, 15, 300, st.restCore) })} /></label>
        </div>
        <p class="small muted">{S.restHelp}</p>
      </section>

      <section class="card stack">
        <h2>{S.data}</h2>
        <p class="small">{S.about}</p>
        <button onClick={exportJson}>{S.exportJson}</button>
        <button onClick={exportCsv}>{S.exportCsv}</button>
        <label class="btn" style="cursor:pointer">
          {S.importJson}
          <input type="file" accept="application/json,.json" onChange={importFile} style="display:none" />
        </label>
        {msg && <p class="note" role="status">{msg}</p>}
      </section>

      <section class="card">
        <p class="small muted">{S.install}</p>
      </section>
    </main>
  );
}
