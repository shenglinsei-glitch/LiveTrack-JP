import { dramaCalendarEvents } from '@/domain/drama';
import type {Drama} from '@/domain/types';
import React, { useEffect, useMemo, useState } from 'react';
import { PageShell } from '@/components/common/PageShell';
import { theme } from '@/components/common/theme';
import { TEXT } from '@/components/common/constants';
import { Artist, CalendarEvent, Exhibition, Movie, Anime, Gacha } from '@/domain/types';
import { EVENT_PRIORITY, buildCalendarEvents } from '@/domain/logic';
import { CalendarGrid } from '@/components/CalendarGrid';
import { CalendarEventList } from '@/components/CalendarEventList';
import {
  CalendarMode,
  buildCalendarWeeks,
  buildExhibitionMilestoneEvents,
  buildMusicEventMap,
  getSelectedDayEvents,
  getVisibleCalendarEventsForMode,
  getTodayKey,
  isNonParticipatingCalendarEvent,
} from '@/domain/calendarHelpers';
import {
  CALENDAR_EXPORT_FILE_NAME,
  buildCalendarExportCandidates,
  buildMergedCalendarExportItems,
  clearCalendarExportHistory,
  downloadCalendarIcs,
  getCalendarExportItemTimeLabel,
  readCalendarExportHistory,
  saveCalendarExportHistory,
} from '@/utils/calendarExport';

interface Props {
  artists: Artist[];
  exhibitions: Exhibition[];
  movies: Movie[];
  dramas: Drama[];
  onOpenDrama:(id:string)=>void;
  animes: Anime[];
  gachas: Gacha[];
  onOpenArtist: (artistId: string) => void;
  onOpenConcert: (artistId: string, tourId: string, concertId: string) => void;
  onOpenExhibition: (exhibitionId: string) => void;
  onOpenMovie: (movieId: string) => void;
  onOpenAnime: (animeId: string) => void;
  onOpenGacha: (gachaId: string) => void;
  onRefreshAll: () => void;
  isMenuOpenExternally?: boolean;
  onMenuClose?: () => void;
}

export const CalendarPage: React.FC<Props> = ({
  artists,
  exhibitions,
  movies,
  dramas, onOpenDrama,
  animes,
  gachas,
  onOpenArtist,
  onOpenConcert,
  onOpenExhibition,
  onOpenMovie,
  onOpenAnime,
  onOpenGacha,
  onRefreshAll,
  isMenuOpenExternally,
  onMenuClose,
}) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [weekStart, setWeekStart] = useState<'sun' | 'mon'>('mon');

  const [showAttended, setShowAttended] = useState(true);
  const [showSkipped, setShowSkipped] = useState(true);

  const [mode, setMode] = useState<CalendarMode>('all');
  const [isModeMenuOpen, setIsModeMenuOpen] = useState(false);

  const [isToolsOpen, setIsToolsOpen] = useState(false);
  const [isCalendarExportOpen, setIsCalendarExportOpen] = useState(false);
  const [selectedCalendarExportIds, setSelectedCalendarExportIds] = useState<string[]>([]);
  const [calendarExportHistoryCount, setCalendarExportHistoryCount] = useState(() => readCalendarExportHistory().length);

  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [touchCurrentX, setTouchCurrentX] = useState<number | null>(null);

  useEffect(() => {
    setSelectedDateKey(null);
  }, [currentDate.getFullYear(), currentDate.getMonth(), mode]);

  const allEvents = useMemo(() => [...buildCalendarEvents(artists, { showAttended, showSkipped }, movies, animes, gachas), ...dramaCalendarEvents(dramas,{showAttended,showSkipped})], [artists, showAttended, showSkipped, movies, animes, gachas, dramas]);

  const exhibitionMilestoneEvents = useMemo(() => buildExhibitionMilestoneEvents(exhibitions, { showAttended, showSkipped }), [exhibitions, showAttended, showSkipped]);

  const calendarEvents = useMemo(() => (mode === 'all' ? [...allEvents, ...exhibitionMilestoneEvents] : allEvents), [allEvents, exhibitionMilestoneEvents, mode]);

  const musicEventMap = useMemo(() => buildMusicEventMap(calendarEvents), [calendarEvents]);

  const calendarWeeks = useMemo(() => buildCalendarWeeks(currentDate, weekStart), [currentDate, weekStart]);

  const todayKey = useMemo(() => getTodayKey(), []);

  const handleDayClick = (day: number) => {
    const dateKey = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    setSelectedDateKey(dateKey === selectedDateKey ? null : dateKey);
  };

  const handleEventClick = (ev: CalendarEvent) => {
    if (ev.status === '参戦予定' || ev.status === '参戦済み') onOpenConcert(ev.artistId, ev.tourId, ev.concertId);
    else onOpenArtist(ev.artistId);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
    setTouchCurrentX(e.touches[0].clientX);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartX === null) return;
    setTouchCurrentX(e.touches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (touchStartX === null || touchCurrentX === null) {
      setTouchStartX(null);
      setTouchCurrentX(null);
      return;
    }
    const dx = touchCurrentX - touchStartX;
    const threshold = 70;
    if (Math.abs(dx) > threshold) {
      if (dx < 0) setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
      else setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
    }
    setTouchStartX(null);
    setTouchCurrentX(null);
  };

  const selectedDayEvents = useMemo(() => getSelectedDayEvents(selectedDateKey, mode, musicEventMap, exhibitions), [selectedDateKey, mode, musicEventMap, exhibitions]);

  const selectedExhibitionsForExport = useMemo(() => {
    if (mode === 'exhibition') return selectedDayEvents as Exhibition[];
    if (mode !== 'all') return [];

    const visitPlannedIds = new Set(
      (selectedDayEvents as CalendarEvent[])
        .filter((ev) => ev.type === '展覧' && ev.status === '鑑賞予定' && ev.exhibitionId)
        .map((ev) => ev.exhibitionId as string)
    );

    return exhibitions.filter((exhibition) => visitPlannedIds.has(exhibition.id));
  }, [exhibitions, mode, selectedDayEvents]);

  const calendarExportCandidates = useMemo(
    () => buildCalendarExportCandidates({
      dateKey: selectedDateKey,
      mode,
      artists,
      movies,
      dramas,
      selectedExhibitions: selectedExhibitionsForExport,
    }),
    [artists, mode, movies, dramas, selectedDateKey, selectedExhibitionsForExport]
  );

  const selectedCalendarExportItems = useMemo(
    () => calendarExportCandidates.filter((item) => selectedCalendarExportIds.includes(item.id)),
    [calendarExportCandidates, selectedCalendarExportIds]
  );

  useEffect(() => {
    if (!isCalendarExportOpen) return;
    setSelectedCalendarExportIds(calendarExportCandidates.map((item) => item.id));
  }, [calendarExportCandidates, isCalendarExportOpen]);

  const handleOpenCalendarExport = () => {
    setSelectedCalendarExportIds(calendarExportCandidates.map((item) => item.id));
    setIsCalendarExportOpen(true);
  };

  const handleToggleCalendarExportItem = (id: string) => {
    setSelectedCalendarExportIds((prev) => (
      prev.includes(id) ? prev.filter((itemId) => itemId !== id) : [...prev, id]
    ));
  };

  const handleToggleAllCalendarExportItems = () => {
    setSelectedCalendarExportIds((prev) => (
      prev.length === calendarExportCandidates.length ? [] : calendarExportCandidates.map((item) => item.id)
    ));
  };

  const handleExportCalendarItems = async () => {
    if (selectedCalendarExportItems.length === 0) return;
    const mergedItems = buildMergedCalendarExportItems(selectedCalendarExportItems);

    try {
      await downloadCalendarIcs(mergedItems);
      saveCalendarExportHistory(mergedItems);
      setCalendarExportHistoryCount(mergedItems.length);
      setIsCalendarExportOpen(false);
    } catch (error) {
      const err = error as { name?: string };
      if (err?.name === 'AbortError') return;
      window.alert('カレンダーファイルの作成に失敗しました。もう一度お試しください。');
    }
  };

  const handleClearCalendarExportHistory = () => {
    clearCalendarExportHistory();
    setCalendarExportHistoryCount(0);
  };

  const monthInputValue = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;

  const upcomingEndKey = useMemo(() => {
    const [year, month, day] = todayKey.split('-').map(Number);
    const end = new Date(year, month - 1, day + 15);
    return `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
  }, [todayKey]);

  const monthEvents = useMemo(() => {
    const sortCalendarEvents = (events: CalendarEvent[]) => [...events].sort((a, b) => {
      const dateCmp = a.dateKey.localeCompare(b.dateKey);
      if (dateCmp !== 0) return dateCmp;
      if (a.timeLabel && !b.timeLabel) return -1;
      if (!a.timeLabel && b.timeLabel) return 1;
      if (a.timeLabel && b.timeLabel) {
        const timeCmp = a.timeLabel.localeCompare(b.timeLabel);
        if (timeCmp !== 0) return timeCmp;
      }
      const priorityCmp = EVENT_PRIORITY[a.type] - EVENT_PRIORITY[b.type];
      if (priorityCmp !== 0) return priorityCmp;
      return a.title.localeCompare(b.title, 'ja');
    });

    const upcomingEvents = sortCalendarEvents(
      getVisibleCalendarEventsForMode(calendarEvents, mode)
        .filter((ev) => ev.dateKey >= todayKey)
        .filter((ev) => !isNonParticipatingCalendarEvent(ev))
    );
    const next15DaysEvents = upcomingEvents.filter((ev) => ev.dateKey <= upcomingEndKey);
    if (next15DaysEvents.length > 0) return next15DaysEvents;

    const nextEventDateKey = upcomingEvents[0]?.dateKey;
    return nextEventDateKey ? upcomingEvents.filter((ev) => ev.dateKey === nextEventDateKey) : [];
  }, [calendarEvents, mode, todayKey, upcomingEndKey]);

  const monthExhibitions = useMemo(() => {
    const toDateKey = (raw: string | null | undefined): string | null => {
      if (!raw) return null;
      const match = String(raw).match(/(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/);
      if (!match) return null;
      const [, y, m, d] = match;
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    };

    const sortExhibitions = (items: Exhibition[]) => [...items].sort((a, b) => {
      const startCmp = (toDateKey(a.startDate) || '').localeCompare(toDateKey(b.startDate) || '');
      if (startCmp !== 0) return startCmp;
      const endCmp = (toDateKey(a.endDate) || '').localeCompare(toDateKey(b.endDate) || '');
      if (endCmp !== 0) return endCmp;
      return a.title.localeCompare(b.title, 'ja');
    });

    const activeOrNext15Days = exhibitions.filter((exhibition) => {
      const start = toDateKey(exhibition.startDate);
      const end = toDateKey(exhibition.endDate);
      if (!start || !end) return false;
      return end >= todayKey && start <= upcomingEndKey;
    });
    if (activeOrNext15Days.length > 0) return sortExhibitions(activeOrNext15Days);

    const futureExhibitions = sortExhibitions(exhibitions.filter((exhibition) => {
      const start = toDateKey(exhibition.startDate);
      const end = toDateKey(exhibition.endDate);
      if (!start || !end) return false;
      return end >= todayKey;
    }));

    const nextExhibitionStartKey = futureExhibitions[0] ? toDateKey(futureExhibitions[0].startDate) : null;
    return nextExhibitionStartKey
      ? futureExhibitions.filter((exhibition) => toDateKey(exhibition.startDate) === nextExhibitionStartKey)
      : [];
  }, [exhibitions, todayKey, upcomingEndKey]);

  const handleNativeMonthChange = (value: string) => {
    const match = value.match(/^(\d{4})-(\d{2})$/);
    if (!match) return;
    const year = Number(match[1]);
    const month = Number(match[2]);
    if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) return;
    setCurrentDate(new Date(year, month - 1, 1));
  };

  return (
    <PageShell disablePadding horizontalPadding="16px">
      <div style={{ padding: 'calc(12px + env(safe-area-inset-top)) 0 140px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', alignItems: 'center', gap: '10px', marginBottom: '16px', height: '44px', width: '100%' }}>
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setIsModeMenuOpen(v => !v)}
              style={{
                ...modeBtnStyle,
                height: 44,
                padding: '0 16px',
                background: 'rgba(255,255,255,0.72)',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                border: '1px solid rgba(255,255,255,0.42)',
                boxShadow: '0 6px 18px rgba(15,23,42,0.05)',
                color: theme.colors.text,
                gap: 8,
              }}
            >
              <span>{mode === 'all' ? 'すべて' : mode === 'concert' ? '公演' : mode === 'exhibition' ? '展覧' : mode === 'drama' ? 'ドラマ' : mode === 'movie' ? '映画' : mode === 'anime' ? 'アニメ' : 'ガチャ'}</span>
              <span style={{ fontSize: 10, opacity: 0.45 }}>▼</span>
            </button>
            {isModeMenuOpen && (
              <>
                <div style={{ position: 'fixed', inset: 0, zIndex: 119 }} onClick={() => setIsModeMenuOpen(false)} />
                <div style={{ position: 'absolute', left: 0, top: 48, zIndex: 120, minWidth: 140, background: 'rgba(255,255,255,0.75)', backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)', border: '1px solid rgba(15,23,42,0.06)', borderRadius: 20, boxShadow: '0 18px 44px -18px rgba(15,23,42,0.18)', padding: 8 }}>
                  {[
                    { key: 'all', label: 'すべて' },
                    { key: 'concert', label: '公演' },
                    { key: 'exhibition', label: '展覧' },
                    { key: 'movie', label: '映画' },
                    {key:'drama',label:'ドラマ'},
                    { key: 'anime', label: 'アニメ' },
                    { key: 'gacha', label: 'ガチャ' },
                  ].map((item) => (
                    <button key={item.key} onClick={() => { setMode(item.key as CalendarMode); setIsModeMenuOpen(false); }} style={{ width: '100%', border: 'none', background: mode === item.key ? 'rgba(83,190,232,0.12)' : 'transparent', color: mode === item.key ? theme.colors.primary : theme.colors.text, borderRadius: 14, padding: '10px 12px', textAlign: 'left', fontSize: 14, fontWeight: 800, cursor: 'pointer' }}>{item.label}</button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div />

          <div style={{ position: 'relative' }}>
            <button onClick={() => setIsToolsOpen(v => !v)} style={{ border: '1px solid rgba(0,0,0,0.06)', background: 'rgba(255,255,255,0.72)', color: '#9CA3AF', fontSize: '12px', fontWeight: 800, padding: '10px', borderRadius: '999px', cursor: 'pointer', whiteSpace: 'nowrap', lineHeight: 0, backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', boxShadow: '0 6px 18px rgba(15, 23, 42, 0.06)' }} aria-label="calendar tools">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" /><line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" />
              </svg>
            </button>
            {isToolsOpen && (
              <>
                <div style={{ position: 'fixed', inset: 0, zIndex: 119 }} onClick={() => setIsToolsOpen(false)} />
                <div
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: 48,
                    zIndex: 120,
                    width: 324,
                    maxWidth: 'calc(100vw - 32px)',
                    background: 'rgba(255,255,255,0.58)',
                    border: '1px solid rgba(255,255,255,0.40)',
                    borderRadius: 30,
                    boxShadow: '0 18px 44px -18px rgba(15,23,42,0.18)',
                    backdropFilter: 'blur(20px)',
                    WebkitBackdropFilter: 'blur(20px)',
                    padding: '18px 16px',
                  }}
                >
                  <div style={calendarMenuSectionTitleStyle}>表示設定</div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                    <button
                      onClick={() => { onRefreshAll(); setIsToolsOpen(false); }}
                      style={calendarMenuTextButtonStyle}
                    >
                      再読み込み
                    </button>
                  </div>

                  <div style={calendarMenuDividerStyle} />
                  <div style={calendarMenuSectionTitleStyle}>週の開始日</div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
                    <button onClick={() => setWeekStart('sun')} style={weekStart === 'sun' ? calendarChipActiveStyle : calendarChipStyle}>日曜日</button>
                    <button onClick={() => setWeekStart('mon')} style={weekStart === 'mon' ? calendarChipActiveStyle : calendarChipStyle}>月曜日</button>
                  </div>

                  <div style={calendarMenuDividerStyle} />
                  <div style={calendarMenuSectionTitleStyle}>予定表示</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <button onClick={() => setShowAttended(!showAttended)} style={showAttended ? calendarMenuBtnActiveStyle : calendarMenuBtnStyle}>参戦済みを表示</button>
                    <button onClick={() => setShowSkipped(!showSkipped)} style={showSkipped ? calendarMenuBtnActiveStyle : calendarMenuBtnStyle}>見送りを表示</button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        <div onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd}>
          <CalendarGrid
            mode={mode}
            weekStart={weekStart}
            calendarWeeks={calendarWeeks}
            selectedDateKey={selectedDateKey}
            todayKey={todayKey}
            musicEventMap={musicEventMap}
            exhibitions={exhibitions}
            currentDate={currentDate}
            monthInputValue={monthInputValue}
            onMonthChange={handleNativeMonthChange}
            onPreviousMonth={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))}
            onNextMonth={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))}
            onDayClick={handleDayClick}
          />
        </div>

        <CalendarEventList
          selectedDateKey={selectedDateKey}
          mode={mode}
          selectedDayEvents={selectedDayEvents}
          monthEvents={monthEvents}
          monthExhibitions={monthExhibitions}
          canExportToSystemCalendar={calendarExportCandidates.length > 0}
          onOpenCalendarExport={handleOpenCalendarExport}
          onOpenDrama={onOpenDrama}
          onOpenMovie={onOpenMovie}
          onOpenAnime={onOpenAnime}
          onOpenExhibition={onOpenExhibition}
          onOpenGacha={onOpenGacha}
          onOpenArtistEvent={handleEventClick}
        />

        {isCalendarExportOpen && (
          <div
            style={calendarExportOverlayStyle}
            onClick={() => setIsCalendarExportOpen(false)}
          >
            <div style={calendarExportDialogStyle} onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 900, color: theme.colors.text }}>カレンダーに追加</div>
                  <div style={{ marginTop: 5, fontSize: 12, lineHeight: 1.5, fontWeight: 700, color: theme.colors.textSecondary }}>
                    選択した予定を累積し、{CALENDAR_EXPORT_FILE_NAME} として書き出します。
                  </div>
                </div>
                <button type="button" onClick={() => setIsCalendarExportOpen(false)} style={calendarExportCloseButtonStyle}>×</button>
              </div>

              <div style={calendarExportSummaryStyle}>
                <span>累積済み：{calendarExportHistoryCount}件</span>
                <button type="button" onClick={handleClearCalendarExportHistory} style={calendarExportTextButtonStyle}>累積をクリア</button>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, margin: '14px 0 10px' }}>
                <div style={{ fontSize: 12, fontWeight: 900, color: theme.colors.textSecondary }}>追加する予定</div>
                <button type="button" onClick={handleToggleAllCalendarExportItems} style={calendarExportTextButtonStyle}>
                  {selectedCalendarExportIds.length === calendarExportCandidates.length ? 'すべて解除' : 'すべて選択'}
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: '42vh', overflowY: 'auto', paddingRight: 2 }}>
                {calendarExportCandidates.map((item) => {
                  const checked = selectedCalendarExportIds.includes(item.id);
                  return (
                    <label key={item.id} style={calendarExportItemStyle}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleCalendarExportItem(item.id)}
                        style={{ width: 18, height: 18, accentColor: theme.colors.primary, flexShrink: 0 }}
                      />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 14, fontWeight: 900, color: theme.colors.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.title}</div>
                        <div style={{ marginTop: 4, fontSize: 12, color: theme.colors.textSecondary, fontWeight: 700 }}>
                          {getCalendarExportItemTimeLabel(item)} / {item.location || '場所未設定'}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>

              <div style={{ marginTop: 12, fontSize: 11, lineHeight: 1.5, color: theme.colors.textWeak, fontWeight: 700 }}>
                同じIDの予定は累積内で上書きされます。Appleカレンダーへ再度読み込む場合、既に読み込み済みの予定は重複することがあります。
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 10, marginTop: 16 }}>
                <button type="button" onClick={() => setIsCalendarExportOpen(false)} style={calendarExportCancelButtonStyle}>キャンセル</button>
                <button
                  type="button"
                  onClick={handleExportCalendarItems}
                  disabled={selectedCalendarExportItems.length === 0}
                  style={{ ...calendarExportPrimaryButtonStyle, opacity: selectedCalendarExportItems.length === 0 ? 0.45 : 1 }}
                >
                  累積して書き出し
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </PageShell>
  );
};


const calendarExportOverlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 240,
  background: 'rgba(15,23,42,0.22)',
  display: 'flex',
  alignItems: 'flex-end',
  justifyContent: 'center',
  padding: '20px 16px calc(20px + env(safe-area-inset-bottom))',
  backdropFilter: 'blur(10px)',
  WebkitBackdropFilter: 'blur(10px)',
};

const calendarExportDialogStyle: React.CSSProperties = {
  width: '100%',
  maxWidth: 520,
  maxHeight: '82vh',
  overflow: 'hidden',
  borderRadius: 28,
  padding: '20px 18px 18px',
  background: 'rgba(255,255,255,0.90)',
  border: '1px solid rgba(255,255,255,0.48)',
  boxShadow: '0 24px 60px rgba(15,23,42,0.24)',
  backdropFilter: 'blur(22px)',
  WebkitBackdropFilter: 'blur(22px)',
};

const calendarExportCloseButtonStyle: React.CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: 999,
  border: 'none',
  background: 'rgba(15,23,42,0.06)',
  color: theme.colors.textSecondary,
  fontSize: 22,
  lineHeight: '34px',
  fontWeight: 800,
  cursor: 'pointer',
};

const calendarExportSummaryStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  borderRadius: 16,
  background: 'rgba(83,190,232,0.08)',
  color: theme.colors.textSecondary,
  padding: '10px 12px',
  fontSize: 12,
  fontWeight: 800,
};

const calendarExportTextButtonStyle: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  color: theme.colors.primary,
  fontSize: 12,
  fontWeight: 900,
  cursor: 'pointer',
  padding: 0,
  whiteSpace: 'nowrap',
};

const calendarExportItemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 12,
  borderRadius: 18,
  border: '1px solid rgba(15,23,42,0.05)',
  background: 'rgba(255,255,255,0.72)',
  padding: '12px',
  cursor: 'pointer',
};

const calendarExportCancelButtonStyle: React.CSSProperties = {
  border: 'none',
  borderRadius: 16,
  background: 'rgba(15,23,42,0.06)',
  color: theme.colors.textSecondary,
  padding: '13px 12px',
  fontSize: 13,
  fontWeight: 900,
  cursor: 'pointer',
};

const calendarExportPrimaryButtonStyle: React.CSSProperties = {
  border: 'none',
  borderRadius: 16,
  background: theme.colors.primary,
  color: '#fff',
  padding: '13px 12px',
  fontSize: 13,
  fontWeight: 900,
  cursor: 'pointer',
  boxShadow: '0 10px 20px rgba(83,190,232,0.24)',
};

const modeBtnStyle: React.CSSProperties = {
  border: 'none',
  padding: '6px 14px',
  borderRadius: '9999px',
  fontSize: '13px',
  fontWeight: '800',
  cursor: 'pointer',
  transition: 'all 0.2s',
};

const calendarMenuSectionTitleStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 900,
  letterSpacing: '0.06em',
  color: '#6B7280',
  marginBottom: 10,
};

const calendarMenuDividerStyle: React.CSSProperties = {
  borderTop: '1px solid rgba(15,23,42,0.08)',
  margin: '0 0 16px 0',
};

const calendarMenuTextButtonStyle: React.CSSProperties = {
  width: '100%',
  textAlign: 'left',
  padding: '8px 2px',
  border: 'none',
  background: 'transparent',
  color: theme.colors.text,
  fontSize: 14,
  lineHeight: 1.3,
  fontWeight: 800,
  cursor: 'pointer',
};

const calendarMenuBtnStyle: React.CSSProperties = {
  width: '100%',
  textAlign: 'left',
  padding: '12px 16px',
  borderRadius: 16,
  border: '1px solid rgba(255,255,255,0.22)',
  background: 'rgba(255,255,255,0.22)',
  color: theme.colors.text,
  fontSize: 13,
  lineHeight: 1.2,
  fontWeight: 800,
  cursor: 'pointer',
  backdropFilter: 'blur(8px)',
  WebkitBackdropFilter: 'blur(8px)',
};

const calendarMenuBtnActiveStyle: React.CSSProperties = {
  ...calendarMenuBtnStyle,
  background: 'rgba(83,190,232,0.10)',
  border: '1px solid rgba(83,190,232,0.12)',
  color: theme.colors.primary,
};

const calendarChipStyle: React.CSSProperties = {
  border: '1px solid rgba(255,255,255,0.22)',
  cursor: 'pointer',
  padding: '7px 14px',
  fontSize: 12,
  fontWeight: 800,
  borderRadius: 999,
  background: 'rgba(255,255,255,0.22)',
  color: theme.colors.textSecondary,
  backdropFilter: 'blur(8px)',
  WebkitBackdropFilter: 'blur(8px)',
};

const calendarChipActiveStyle: React.CSSProperties = {
  ...calendarChipStyle,
  background: 'rgba(83,190,232,0.10)',
  border: '1px solid rgba(83,190,232,0.12)',
  color: theme.colors.primary,
};
