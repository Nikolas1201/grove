import React, { useState } from 'react';
import {
  Bell,
  Download,
  Plus,
  Upload,
  Volume2,
  X
} from 'lucide-react';
import type { AppSettings, TimerMode } from '../core/types';
import { playChime } from '../core/audio';

export interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportBackup: () => Promise<string | null>;
  onImportBackup: () => Promise<{ ok: boolean; error?: string }>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onExportBackup,
  onImportBackup
}) => {
  const [newTag, setNewTag] = useState('');
  const [backupNotice, setBackupNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );

  const handleAddTag = () => {
    const clean = newTag.trim();
    if (!clean) return;
    if (settings.tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setNewTag('');
      return;
    }
    onUpdateSettings({ tags: [...settings.tags, clean] });
    setNewTag('');
  };

  const handleRemoveTag = (tag: string) => {
    if (settings.tags.length <= 1) return;
    onUpdateSettings({ tags: settings.tags.filter((t) => t !== tag) });
  };

  const handleExport = async () => {
    const saved = await onExportBackup();
    if (saved) {
      setBackupNotice({ kind: 'ok', text: `Backup exported to ${saved}` });
    }
  };

  const handleImport = async () => {
    const res = await onImportBackup();
    if (res.ok) {
      setBackupNotice({ kind: 'ok', text: 'Backup imported and forest restored.' });
    } else if (res.error) {
      setBackupNotice({ kind: 'err', text: res.error });
    }
  };

  return (
    <div className="h-full overflow-y-auto px-6 py-5">
      <div className="mx-auto flex max-w-[680px] flex-col gap-5">
        <div>
          <h1 className="text-base font-semibold" style={{ color: 'var(--grove-ink)' }}>
            Settings
          </h1>
          <p className="text-xs" style={{ color: 'var(--grove-muted)' }}>
            Preferences are stored locally on this machine alongside your forest data.
          </p>
        </div>

        {/* Appearance & Focus Defaults */}
        <section
          className="divide-y rounded-[10px] border"
          style={{
            backgroundColor: 'var(--grove-card)',
            borderColor: 'var(--grove-border)'
          }}
        >
          {/* Theme */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5" style={{ borderColor: 'var(--grove-border)' }}>
            <div>
              <div className="text-sm font-medium" style={{ color: 'var(--grove-ink)' }}>
                Theme
              </div>
              <div className="text-xs" style={{ color: 'var(--grove-muted)' }}>
                Match Windows appearance or pick light / dark botanical mode
              </div>
            </div>
            <div
              className="inline-flex rounded-[6px] border p-0.5"
              style={{ borderColor: 'var(--grove-border)', backgroundColor: 'var(--grove-surface)' }}
            >
              {(['system', 'light', 'dark'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onUpdateSettings({ theme: t })}
                  className="grove-control h-7 rounded-[5px] px-3 text-xs font-medium capitalize"
                  style={{
                    backgroundColor: settings.theme === t ? 'var(--grove-card)' : 'transparent',
                    color: settings.theme === t ? 'var(--grove-ink)' : 'var(--grove-muted)'
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Default Timer Mode & Duration */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5" style={{ borderColor: 'var(--grove-border)' }}>
            <div>
              <div className="text-sm font-medium" style={{ color: 'var(--grove-ink)' }}>
                Default timer setup
              </div>
              <div className="text-xs" style={{ color: 'var(--grove-muted)' }}>
                Starting mode and countdown length (1–180 min)
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Default timer mode"
                value={settings.defaultMode}
                onChange={(e) => onUpdateSettings({ defaultMode: e.target.value as TimerMode })}
                className="h-8 rounded-[6px] border px-2 text-xs font-medium outline-none"
                style={{
                  backgroundColor: 'var(--grove-surface)',
                  borderColor: 'var(--grove-border)',
                  color: 'var(--grove-ink)'
                }}
              >
                <option value="countdown">Countdown</option>
                <option value="stopwatch">Flow (Stopwatch)</option>
              </select>
              <input
                aria-label="Default duration minutes"
                type="number"
                min={1}
                max={180}
                value={settings.defaultMinutes}
                onChange={(e) => {
                  const val = Number.parseInt(e.target.value, 10);
                  if (!Number.isNaN(val)) {
                    onUpdateSettings({ defaultMinutes: Math.max(1, Math.min(180, val)) });
                  }
                }}
                className="h-8 w-16 rounded-[6px] border px-2 text-xs tabular-nums outline-none"
                style={{
                  backgroundColor: 'var(--grove-surface)',
                  borderColor: 'var(--grove-border)',
                  color: 'var(--grove-ink)'
                }}
              />
              <span className="text-xs" style={{ color: 'var(--grove-muted)' }}>
                min
              </span>
            </div>
          </div>

          {/* Auto-start breaks */}
          <label className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3.5" style={{ borderColor: 'var(--grove-border)' }}>
            <div>
              <div className="text-sm font-medium" style={{ color: 'var(--grove-ink)' }}>
                Auto-start 5m break
              </div>
              <div className="text-xs" style={{ color: 'var(--grove-muted)' }}>
                Begin a 5-minute rest automatically when a countdown finishes
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.autoStartBreaks}
              onChange={(e) => onUpdateSettings({ autoStartBreaks: e.target.checked })}
              className="h-4 w-4 accent-[var(--grove-accent)]"
            />
          </label>

          {/* Minimize to tray */}
          <label className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3.5" style={{ borderColor: 'var(--grove-border)' }}>
            <div>
              <div className="text-sm font-medium" style={{ color: 'var(--grove-ink)' }}>
                Hide to system tray during active session
              </div>
              <div className="text-xs" style={{ color: 'var(--grove-muted)' }}>
                Closing the window keeps your focus timer running quietly in the tray
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.minimizeToTray}
              onChange={(e) => onUpdateSettings({ minimizeToTray: e.target.checked })}
              className="h-4 w-4 accent-[var(--grove-accent)]"
            />
          </label>
        </section>

        {/* Audio & Notifications */}
        <section
          className="divide-y rounded-[10px] border"
          style={{
            backgroundColor: 'var(--grove-card)',
            borderColor: 'var(--grove-border)'
          }}
        >
          <div className="space-y-3 px-4 py-3.5" style={{ borderColor: 'var(--grove-border)' }}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Volume2 size={15} strokeWidth={1.5} style={{ color: 'var(--grove-muted)' }} />
                <div>
                  <div className="text-sm font-medium" style={{ color: 'var(--grove-ink)' }}>
                    Wooden chimes
                  </div>
                  <div className="text-xs" style={{ color: 'var(--grove-muted)' }}>
                    Gentle synthesized tones for completions and stage growth
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                aria-label="Enable sound chimes"
                checked={settings.soundEnabled}
                onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
                className="h-4 w-4 accent-[var(--grove-accent)]"
              />
            </div>

            <div className="flex items-center gap-3 pl-6">
              <label htmlFor="sound-volume-slider" className="text-xs" style={{ color: 'var(--grove-muted)' }}>
                Volume
              </label>
              <input
                id="sound-volume-slider"
                type="range"
                min={0}
                max={1}
                step={0.05}
                disabled={!settings.soundEnabled}
                value={settings.soundVolume}
                onChange={(e) => onUpdateSettings({ soundVolume: Number(e.target.value) })}
                className="flex-1 accent-[var(--grove-accent)]"
              />
              <span className="tabular-nums w-9 text-right text-xs" style={{ color: 'var(--grove-muted)' }}>
                {Math.round(settings.soundVolume * 100)}%
              </span>
              <button
                type="button"
                disabled={!settings.soundEnabled}
                onClick={() => playChime('preview', settings.soundVolume, true)}
                className="grove-control h-7 rounded-[6px] border px-2.5 text-xs font-medium disabled:opacity-45"
                style={{
                  borderColor: 'var(--grove-border)',
                  backgroundColor: 'var(--grove-surface)',
                  color: 'var(--grove-ink)'
                }}
              >
                Preview
              </button>
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3.5" style={{ borderColor: 'var(--grove-border)' }}>
            <div className="flex items-center gap-2">
              <Bell size={15} strokeWidth={1.5} style={{ color: 'var(--grove-muted)' }} />
              <div>
                <div className="text-sm font-medium" style={{ color: 'var(--grove-ink)' }}>
                  Desktop notifications
                </div>
                <div className="text-xs" style={{ color: 'var(--grove-muted)' }}>
                  Show Windows toast alerts on completion, breaks, and tree maturity
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.notificationsEnabled}
              onChange={(e) => onUpdateSettings({ notificationsEnabled: e.target.checked })}
              className="h-4 w-4 accent-[var(--grove-accent)]"
            />
          </label>
        </section>

        {/* Session Tags */}
        <section
          className="space-y-3 rounded-[10px] border px-4 py-3.5"
          style={{
            backgroundColor: 'var(--grove-card)',
            borderColor: 'var(--grove-border)'
          }}
        >
          <div>
            <div className="text-sm font-medium" style={{ color: 'var(--grove-ink)' }}>
              Session tags
            </div>
            <div className="text-xs" style={{ color: 'var(--grove-muted)' }}>
              Categorize focus time without cluttering your timer
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {settings.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-[6px] border px-2.5 py-1 text-xs font-medium"
                style={{
                  borderColor: 'var(--grove-border)',
                  backgroundColor: 'var(--grove-surface)',
                  color: 'var(--grove-ink)'
                }}
              >
                {tag}
                {settings.tags.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    className="opacity-65 hover:opacity-100"
                    aria-label={`Remove tag ${tag}`}
                  >
                    <X size={12} strokeWidth={1.5} />
                  </button>
                )}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="new-tag-input" className="sr-only">
              New tag name
            </label>
            <input
              id="new-tag-input"
              type="text"
              maxLength={24}
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddTag();
              }}
              placeholder="Add a tag..."
              className="h-8 flex-1 rounded-[6px] border px-2.5 text-xs outline-none"
              style={{
                backgroundColor: 'var(--grove-canvas)',
                borderColor: 'var(--grove-border)',
                color: 'var(--grove-ink)'
              }}
            />
            <button
              type="button"
              onClick={handleAddTag}
              className="grove-control h-8 gap-1 rounded-[6px] border px-3 text-xs font-medium"
              style={{
                borderColor: 'var(--grove-border-strong)',
                backgroundColor: 'var(--grove-surface)',
                color: 'var(--grove-ink)'
              }}
            >
              <Plus size={13} strokeWidth={1.5} />
              Add
            </button>
          </div>
        </section>

        {/* Local JSON Backup */}
        <section
          className="space-y-3 rounded-[10px] border px-4 py-3.5"
          style={{
            backgroundColor: 'var(--grove-card)',
            borderColor: 'var(--grove-border)'
          }}
        >
          <div>
            <div className="text-sm font-medium" style={{ color: 'var(--grove-ink)' }}>
              Local data backup
            </div>
            <div className="text-xs" style={{ color: 'var(--grove-muted)' }}>
              Export your trees, sessions, and settings to JSON or restore from a saved file
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="grove-control h-8 gap-1.5 rounded-[6px] border px-3 text-xs font-medium"
              style={{
                borderColor: 'var(--grove-border-strong)',
                backgroundColor: 'var(--grove-surface)',
                color: 'var(--grove-ink)'
              }}
            >
              <Download size={13} strokeWidth={1.5} />
              Export JSON
            </button>
            <button
              type="button"
              onClick={handleImport}
              className="grove-control h-8 gap-1.5 rounded-[6px] border px-3 text-xs font-medium"
              style={{
                borderColor: 'var(--grove-border-strong)',
                backgroundColor: 'var(--grove-surface)',
                color: 'var(--grove-ink)'
              }}
            >
              <Upload size={13} strokeWidth={1.5} />
              Import JSON
            </button>
          </div>

          {backupNotice && (
            <p
              className="text-xs"
              style={{
                color: backupNotice.kind === 'ok' ? 'var(--grove-accent)' : 'var(--grove-harvest)'
              }}
            >
              {backupNotice.text}
            </p>
          )}
        </section>
      </div>
    </div>
  );
};
