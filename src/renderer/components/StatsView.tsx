import React, { useMemo } from 'react';
import { CalendarDays, Clock, History } from 'lucide-react';
import type { FocusSession, TreeInstance } from '../core/types';
import { formatMinutesSummary } from '../core/growth';
import { getSpecies } from '../core/species';

export interface StatsViewProps {
  sessions: FocusSession[];
  trees: TreeInstance[];
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const StatsView: React.FC<StatsViewProps> = ({ sessions, trees }) => {
  const treeLookup = useMemo(() => {
    const map = new Map<string, TreeInstance>();
    for (const t of trees) map.set(t.id, t);
    return map;
  }, [trees]);

  const metrics = useMemo(() => {
    const now = new Date();
    const todayKey = toLocalDateKey(now);
    const sevenDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    let todaySec = 0;
    let weekSec = 0;
    let allTimeSec = 0;
    const activeDaySet = new Set<string>();
    const tagTotals: Record<string, number> = {};
    const dailyTotals: Record<string, number> = {};

    for (const s of sessions) {
      const ended = new Date(s.endedAt);
      const key = toLocalDateKey(ended);
      allTimeSec += s.elapsedSeconds;
      activeDaySet.add(key);

      if (key === todayKey) todaySec += s.elapsedSeconds;
      if (ended >= sevenDaysAgo) {
        weekSec += s.elapsedSeconds;
        dailyTotals[key] = (dailyTotals[key] ?? 0) + s.elapsedSeconds;
      }

      const tag = s.tag || 'General';
      tagTotals[tag] = (tagTotals[tag] ?? 0) + s.elapsedSeconds;
    }

    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i));
      const key = toLocalDateKey(d);
      const seconds = dailyTotals[key] ?? 0;
      return {
        key,
        label: d.toLocaleDateString(undefined, { weekday: 'short' }),
        minutes: Math.round(seconds / 60),
        seconds,
        isToday: key === todayKey
      };
    });

    const maxDayMinutes = Math.max(30, ...last7Days.map((d) => d.minutes));

    const tagBreakdown = Object.entries(tagTotals)
      .sort(([, a], [, b]) => b - a)
      .map(([tag, seconds]) => ({
        tag,
        seconds,
        share: allTimeSec > 0 ? Math.round((seconds / allTimeSec) * 100) : 0
      }));

    return {
      todaySec,
      weekSec,
      allTimeSec,
      activeDays: activeDaySet.size,
      last7Days,
      maxDayMinutes,
      tagBreakdown
    };
  }, [sessions]);

  const formatSessionTimestamp = (iso: string) =>
    new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

  return (
    <div className="h-full overflow-y-auto px-6 py-5">
      <div className="mx-auto flex max-w-[920px] flex-col gap-5">
        {/* Top Summary Strip — quiet hairline bar, non-punitive active days */}
        <section
          className="grid grid-cols-2 divide-y rounded-[10px] border sm:grid-cols-4 sm:divide-x sm:divide-y-0"
          style={{
            backgroundColor: 'var(--grove-card)',
            borderColor: 'var(--grove-border)'
          }}
        >
          <div className="px-4 py-3.5" style={{ borderColor: 'var(--grove-border)' }}>
            <div className="text-xs" style={{ color: 'var(--grove-muted)' }}>
              Today
            </div>
            <div className="tabular-nums mt-1 text-xl font-semibold" style={{ color: 'var(--grove-ink)' }}>
              {formatMinutesSummary(metrics.todaySec)}
            </div>
          </div>
          <div className="px-4 py-3.5" style={{ borderColor: 'var(--grove-border)' }}>
            <div className="text-xs" style={{ color: 'var(--grove-muted)' }}>
              Past 7 days
            </div>
            <div className="tabular-nums mt-1 text-xl font-semibold" style={{ color: 'var(--grove-ink)' }}>
              {formatMinutesSummary(metrics.weekSec)}
            </div>
          </div>
          <div className="px-4 py-3.5" style={{ borderColor: 'var(--grove-border)' }}>
            <div className="text-xs" style={{ color: 'var(--grove-muted)' }}>
              All-time focus
            </div>
            <div className="tabular-nums mt-1 text-xl font-semibold" style={{ color: 'var(--grove-ink)' }}>
              {formatMinutesSummary(metrics.allTimeSec)}
            </div>
          </div>
          <div className="px-4 py-3.5" style={{ borderColor: 'var(--grove-border)' }}>
            <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--grove-muted)' }}>
              <CalendarDays size={13} strokeWidth={1.5} />
              Active days
            </div>
            <div className="tabular-nums mt-1 text-xl font-semibold" style={{ color: 'var(--grove-ink)' }}>
              {metrics.activeDays}
            </div>
          </div>
        </section>

        {/* Chart + Tag Breakdown Split (varied proportions 3:2) */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
          {/* 7-Day Bar Chart */}
          <section
            className="flex flex-col rounded-[10px] border p-4 md:col-span-3"
            style={{
              backgroundColor: 'var(--grove-card)',
              borderColor: 'var(--grove-border)'
            }}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold" style={{ color: 'var(--grove-ink)' }}>
                Last 7 days
              </h2>
              <span className="tabular-nums text-xs" style={{ color: 'var(--grove-muted)' }}>
                Peak {metrics.maxDayMinutes}m
              </span>
            </div>

            <div className="flex h-[168px] items-end gap-2.5 pt-2">
              {metrics.last7Days.map((day) => {
                const heightPct =
                  day.minutes === 0
                    ? 4
                    : Math.max(8, Math.round((day.minutes / metrics.maxDayMinutes) * 100));
                return (
                  <div key={day.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                    <span
                      className="tabular-nums text-[10px]"
                      style={{
                        color: day.minutes > 0 ? 'var(--grove-ink)' : 'var(--grove-muted)',
                        opacity: day.minutes > 0 ? 1 : 0.45
                      }}
                    >
                      {day.minutes > 0 ? `${day.minutes}m` : '0'}
                    </span>
                    <div className="flex w-full flex-1 items-end">
                      <div
                        className="w-full rounded-t-[4px] transition-[height] duration-300"
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor:
                            day.minutes === 0
                              ? 'var(--grove-surface)'
                              : day.isToday
                                ? 'var(--grove-accent)'
                                : 'var(--grove-border-strong)'
                        }}
                        title={`${day.label}: ${formatMinutesSummary(day.seconds)}`}
                      />
                    </div>
                    <span
                      className="text-[11px] font-medium"
                      style={{
                        color: day.isToday ? 'var(--grove-accent)' : 'var(--grove-muted)'
                      }}
                    >
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Tag Breakdown */}
          <section
            className="flex flex-col rounded-[10px] border p-4 md:col-span-2"
            style={{
              backgroundColor: 'var(--grove-card)',
              borderColor: 'var(--grove-border)'
            }}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold" style={{ color: 'var(--grove-ink)' }}>
                Focus by tag
              </h2>
              <Clock size={14} strokeWidth={1.5} style={{ color: 'var(--grove-muted)' }} />
            </div>

            {metrics.tagBreakdown.length === 0 ? (
              <div className="flex flex-1 items-center justify-center text-xs" style={{ color: 'var(--grove-muted)' }}>
                Complete a session to see tag distribution.
              </div>
            ) : (
              <div className="space-y-3">
                {metrics.tagBreakdown.slice(0, 6).map((item) => (
                  <div key={item.tag} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium" style={{ color: 'var(--grove-ink)' }}>
                        {item.tag}
                      </span>
                      <span className="tabular-nums shrink-0" style={{ color: 'var(--grove-muted)' }}>
                        {formatMinutesSummary(item.seconds)} · {item.share}%
                      </span>
                    </div>
                    <div
                      className="h-1.5 w-full overflow-hidden rounded-[3px]"
                      style={{ backgroundColor: 'var(--grove-surface)' }}
                    >
                      <div
                        className="h-full"
                        style={{
                          width: `${Math.max(4, item.share)}%`,
                          backgroundColor: 'var(--grove-accent)'
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Recent Session Log */}
        <section
          className="overflow-hidden rounded-[10px] border"
          style={{
            backgroundColor: 'var(--grove-card)',
            borderColor: 'var(--grove-border)'
          }}
        >
          <div
            className="flex items-center justify-between border-b px-4 py-3"
            style={{ borderColor: 'var(--grove-border)' }}
          >
            <div className="flex items-center gap-2">
              <History size={15} strokeWidth={1.5} style={{ color: 'var(--grove-muted)' }} />
              <h2 className="text-sm font-semibold" style={{ color: 'var(--grove-ink)' }}>
                Recent sessions
              </h2>
            </div>
            <span className="tabular-nums text-xs" style={{ color: 'var(--grove-muted)' }}>
              {sessions.length} total
            </span>
          </div>

          {sessions.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs" style={{ color: 'var(--grove-muted)' }}>
              No sessions banked yet. Start a focus timer in Grow to record your first session.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr
                    className="border-b"
                    style={{
                      borderColor: 'var(--grove-border)',
                      backgroundColor: 'var(--grove-surface)',
                      color: 'var(--grove-muted)'
                    }}
                  >
                    <th className="px-4 py-2 font-medium">When</th>
                    <th className="px-4 py-2 font-medium">Tree</th>
                    <th className="px-4 py-2 font-medium">Tag</th>
                    <th className="px-4 py-2 font-medium">Mode</th>
                    <th className="px-4 py-2 text-right font-medium">Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.slice(0, 30).map((session) => {
                    const tree = treeLookup.get(session.treeId);
                    const treeLabel = tree
                      ? tree.nickname || getSpecies(tree.speciesId).name
                      : 'Tree';
                    return (
                      <tr
                        key={session.id}
                        className="border-b last:border-b-0"
                        style={{ borderColor: 'var(--grove-border)' }}
                      >
                        <td className="whitespace-nowrap px-4 py-2.5" style={{ color: 'var(--grove-muted)' }}>
                          {formatSessionTimestamp(session.endedAt)}
                        </td>
                        <td className="px-4 py-2.5 font-medium" style={{ color: 'var(--grove-ink)' }}>
                          {treeLabel}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className="inline-block rounded-[4px] border px-2 py-0.5 text-[11px]"
                            style={{
                              borderColor: 'var(--grove-border)',
                              backgroundColor: 'var(--grove-surface)',
                              color: 'var(--grove-ink)'
                            }}
                          >
                            {session.tag}
                          </span>
                        </td>
                        <td className="px-4 py-2.5" style={{ color: 'var(--grove-muted)' }}>
                          {session.mode === 'stopwatch'
                            ? 'Flow'
                            : session.completedTarget
                              ? 'Countdown'
                              : 'Banked early'}
                        </td>
                        <td
                          className="tabular-nums whitespace-nowrap px-4 py-2.5 text-right font-medium"
                          style={{ color: 'var(--grove-ink)' }}
                        >
                          {formatMinutesSummary(session.elapsedSeconds)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
