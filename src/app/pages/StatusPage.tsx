import { DramaStatusCard } from '@/pages/drama/DramaPages';
import { broadcastStatus, dramaStatusItems } from '@/domain/drama';
import type {Drama} from '@/domain/types';
import { compareAnnouncementDates, formatAnnouncementDate } from '@/domain/partialDate';
import React, { useMemo, useRef, useState } from 'react';
import { theme } from '@/components/common/theme';
import { GlassCard } from '@/components/common/GlassCard';
import { Artist, Concert, ConcertLotteryRound, Exhibition, StatusItem, Movie, Anime, AnimeStatus, Season } from '@/domain/types';
import { generateStatusItems } from '@/utils/statusGenerator';
import { TopCapsuleNav } from '@/components/TopCapsuleNav';
import { applyMovieLotteryDecision, checkGlobalDateConflicts, getDueAction, getAnimeDotColor, parseConcertDate } from '@/domain/logic';
import { ConcertStatusCard } from '@/components/ConcertStatusCard';
import { ExhibitionStatusCard } from '@/components/ExhibitionStatusCard';
import { MovieStatusCard, MovieLotteryActionState, MovieLotteryApplyActionState } from '@/components/MovieStatusCard';
import { fromDateTimeLocal, getMovieLotteryResultAt, getMovieSaleStart, parseMovieFlexibleDate, toDateTimeLocal } from '@/domain/statusHelpers';
import { NativeDateTimeInput } from '@/components/common/nativeDateInput';

interface Props {
  artists: Artist[];
  exhibitions: Exhibition[];
  movies: Movie[];
  dramas: Drama[];
  onOpenDramaDetail:(id:string)=>void;
  onUpdateDramaStatus:(id:string,patch:Partial<Drama>)=>void;
  animes: Anime[];
  onOpenConcert: (aid: string, tid: string, cid: string) => void;
  onOpenArtist: (artistId: string) => void;
  onOpenConcertEditor: (aid: string, tid: string) => void;
  onApplyConcertRound: (aid: string, tid: string, round: ConcertLotteryRound, ids: string[]) => void;
  onUpdateConcert: (aid: string, tid: string, cid: string, updates: Partial<Concert>) => void;
  onOpenExhibitionDetail: (id: string) => void;
  onUpdateExhibitionStatus: (id: string, updates: Partial<Exhibition>) => void;
  onOpenMovieDetail: (id: string) => void;
  onUpdateMovieStatus: (id: string, updates: Partial<Movie>) => void;
  onOpenAnimeDetail: (id: string) => void;
  onUpdateAnimeStatus: (id: string, updates: Partial<Anime>) => void;
  onExport: () => void;
  onImport: (data: any) => void;
}

type StatusTab = 'ALL' | 'CONCERT' | 'EXHIBITION' | 'MOVIE' | 'DRAMA' | 'ANIME';
type SectionKey = 'all' | 'pending' | 'decided' | 'upcoming' | 'history';
type SortKey = 'date_asc' | 'date_desc' | 'type' | 'status';

type ExhibitionActionMode = 'reserve' | 'visit';
type MovieLotteryApplyAction = MovieLotteryApplyActionState;
type MovieLotteryAction = MovieLotteryActionState;
type MovieRecordMode = 'planned' | 'watched';
type MovieWatchedAction = { id: string; title: string; mode: MovieRecordMode; watchDate: string; startTime: string; endTime: string; theaterName: string; screenName: string; seat: string; price: string };

const getSectionLabel = (key: SectionKey) => {
  switch (key) {
    case 'pending':
      return '未処理';
    case 'decided':
      return '決定済';
    case 'upcoming':
      return '公開・放送予定';
    case 'history':
      return '履歴';
    default:
      return 'すべて';
  }
};

const MENU_WIDTH = 300;

const modalDateTimeInputStyle: React.CSSProperties = {
  width: '100%',
  maxWidth: '100%',
  minWidth: 0,
  boxSizing: 'border-box',
  borderRadius: 12,
  border: '1px solid rgba(0,0,0,0.08)',
  padding: '12px 14px',
  fontSize: 14,
  fontWeight: 700,
  color: theme.colors.text,
  background: 'rgba(255,255,255,0.9)',
};


const modalTextInputStyle: React.CSSProperties = {
  width: '100%',
  maxWidth: '100%',
  minWidth: 0,
  boxSizing: 'border-box',
  borderRadius: 12,
  border: '1px solid rgba(0,0,0,0.08)',
  padding: '12px 14px',
  fontSize: 14,
  fontWeight: 700,
  color: theme.colors.text,
  background: 'rgba(255,255,255,0.9)',
};

const formatLocalDateTimeForSave = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
};

const splitDateTimeInput = (value: string) => {
  const [date = '', time = ''] = value.replace(' ', 'T').split('T');
  return { date, time: time.slice(0, 5) };
};

export const StatusPage: React.FC<Props> = ({
  artists,
  exhibitions,
  movies,
  dramas, onOpenDramaDetail, onUpdateDramaStatus,
  animes,
  onOpenConcert,
  onOpenArtist,
  onOpenConcertEditor,
  onUpdateConcert,
  onApplyConcertRound,
  onOpenExhibitionDetail,
  onUpdateExhibitionStatus,
  onOpenMovieDetail,
  onUpdateMovieStatus,
  onOpenAnimeDetail,
  onUpdateAnimeStatus,
  onExport,
  onImport,
}) => {
  const [activeTab, setActiveTab] = useState<StatusTab>('ALL');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [sectionFilter, setSectionFilter] = useState<SectionKey>('all');
  const [sortKey, setSortKey] = useState<SortKey>('date_asc');
  const [exhibitionAction, setExhibitionAction] = useState<{ id: string; mode: ExhibitionActionMode; value: string; title: string } | null>(null);
  const [movieLotteryApplyAction, setMovieLotteryApplyAction] = useState<MovieLotteryApplyAction | null>(null);
  const [movieLotteryAction, setMovieLotteryAction] = useState<MovieLotteryAction | null>(null);
  const [movieWatchedAction, setMovieWatchedAction] = useState<MovieWatchedAction | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const allItems = useMemo(() => [...generateStatusItems(artists, exhibitions, movies, animes), ...dramaStatusItems(dramas)], [artists, exhibitions, movies, animes, dramas]);

  const filteredItems = useMemo(() => {
    if (activeTab === 'ALL') return allItems;
    if (activeTab === 'CONCERT') return allItems.filter((item) => item.type === 'concert');
    if (activeTab === 'EXHIBITION') return allItems.filter((item) => item.type === 'exhibition');
    if (activeTab === 'DRAMA') return allItems.filter(item=>item.type==='drama');
    if (activeTab === 'MOVIE') return allItems.filter((item) => item.type === 'movie');
    return allItems.filter((item) => item.type === 'anime');
  }, [allItems, activeTab]);

  const sections = useMemo(() => {
    const pending: StatusItem[] = [];
    const decided: StatusItem[] = [];
    const upcoming: StatusItem[] = [];
    const history: StatusItem[] = [];
    const now = new Date();

    filteredItems.forEach((item) => {
      if (item.type === 'exhibition') {
        if (item.status === 'PLANNED') pending.push(item);
        else if (item.status === 'RESERVED') decided.push(item);
        else history.push(item);
        return;
      }

      if (item.type === 'drama') {
        if (item.status==='視聴済み'||item.status==='見送り') history.push(item);
        else if (item.status==='視聴予定'&&broadcastStatus(item.raw)==='放送予定') upcoming.push(item);
        else decided.push(item);
        return;
      }
      if (item.type === 'anime') {
        if (item.raw?.statusSection === 'upcoming') upcoming.push(item);
        else if (item.raw?.statusSection === 'history' || item.status === '視聴済み' || item.status === '視聴中止' || item.status === '見送り') history.push(item);
        else if (item.raw?.statusSection === 'pending') pending.push(item);
        else decided.push(item);
        return;
      }

      if (item.type === 'movie') {
        const saleStart = parseMovieFlexibleDate(getMovieSaleStart(item.raw));
        const resultAt = parseMovieFlexibleDate(getMovieLotteryResultAt(item.raw));
        const hasMovieAction =
          (item.status === '発売前' && !!saleStart && now >= saleStart) ||
          (item.status === '抽選中' && !!resultAt && now >= resultAt) ||
          item.status === '上映中';
        if (item.status === '鑑賞済み' || item.status === '見送り' || item.status === '上映終了') {
          history.push(item);
        } else if (item.status === '鑑賞予定') {
          decided.push(item);
        } else if (item.status === '未上映') {
          upcoming.push(item);
        } else if (hasMovieAction || item.status === '発売前' || item.status === '抽選中') {
          pending.push(item);
        } else {
          decided.push(item);
        }
        return;
      }

      const concertDate = parseConcertDate(item.date, 'CONCERT');
      const isPassed = concertDate && now >= concertDate;
      const due = getDueAction(item.raw, now);

      if (item.status === '参戦済み' || item.status === '落選' || item.status === '見送') {
        history.push(item);
      } else if (due || ['発売前', '検討中', '抽選中'].includes(item.status)) {
        pending.push(item);
      } else {
        decided.push(item);
      }
    });

    return { pending, decided, upcoming, history };
  }, [filteredItems]);

  const getPendingRank = (item: StatusItem) => {
    const statusRank: Record<string, number> = { '抽選中': 0, '発売前': 1, '上映中': 2 };
    return statusRank[item.status] ?? 50;
  };

  const sortItems = (items: StatusItem[], section?: SectionKey) => {
    const list = [...(items || [])];
    return list.sort((a, b) => {
      const dateDiff = compareAnnouncementDates(a.date, b.date);
      if (section === 'pending' && sortKey === 'date_asc') {
        const ra = getPendingRank(a);
        const rb = getPendingRank(b);
        if (ra !== rb) return ra - rb;
      }
      if (sortKey === 'date_desc') return compareAnnouncementDates(a.date, b.date, true);
      if (sortKey === 'type') {
        if (a.type !== b.type) return a.type === 'concert' ? -1 : 1;
        return dateDiff;
      }
      if (sortKey === 'status') {
        const sa = `${a.type}-${a.status}`;
        const sb = `${b.type}-${b.status}`;
        return sa.localeCompare(sb) || dateDiff;
      }
      return dateDiff;
    });
  };

  const visibleSections = {
    pending: sectionFilter === 'all' || sectionFilter === 'pending' ? sortItems(sections.pending, 'pending') : [],
    decided: sectionFilter === 'all' || sectionFilter === 'decided' ? sortItems(sections.decided, 'decided') : [],
    upcoming: sectionFilter === 'all' || sectionFilter === 'upcoming' ? sortItems(sections.upcoming, 'upcoming') : [],
    history: sectionFilter === 'all' || sectionFilter === 'history' ? sortItems(sections.history, 'history') : [],
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        onImport(data);
        setIsMenuOpen(false);
      } catch (err) {
        console.error('Import parse failed:', err);
        window.alert('ファイルの読み込みに失敗しました。JSONを確認してください。');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const openExhibitionDateModal = (item: StatusItem, mode: ExhibitionActionMode) => {
    const baseRaw = item.raw as Exhibition;
    const baseDate = mode === 'reserve' ? baseRaw.reservedAt : baseRaw.visitedAt;
    const baseValue = baseDate ? toDateTimeLocal(baseDate) : '';
    setExhibitionAction({ id: item.parentId, mode, value: baseValue, title: item.title });
  };

  const saveExhibitionDateAction = () => {
    if (!exhibitionAction || !exhibitionAction.value) {
      window.alert('日時を入力してください。');
      return;
    }
    const savedDateTime = fromDateTimeLocal(exhibitionAction.value);
    const { date, time } = splitDateTimeInput(exhibitionAction.value);
    onUpdateExhibitionStatus(exhibitionAction.id, exhibitionAction.mode === 'reserve'
      ? {
          status: 'RESERVED',
          reservedAt: savedDateTime,
        }
      : {
          status: 'VISITED',
          visitedAt: savedDateTime,
          visitedAtDate: date,
          visitTime: time,
        }
    );
    setExhibitionAction(null);
  };

  const openMovieLotteryApplyModal = (item: StatusItem) => {
    const movie = item.raw as Movie;
    setMovieLotteryApplyAction({
      id: item.parentId,
      title: item.title,
      lotteryName: movie.lotteryName || '',
      lotteryResultAt: movie.lotteryResultAt || '',
      lotteryUrl: movie.lotteryUrl || movie.saleLink || '',
    });
  };

  const saveMovieLotteryApplyAction = () => {
    if (!movieLotteryApplyAction?.lotteryResultAt) {
      window.alert('抽選結果日時を入力してください。');
      return;
    }
    onUpdateMovieStatus(movieLotteryApplyAction.id, {
      status: '抽選中',
      lotteryName: movieLotteryApplyAction.lotteryName,
      lotteryResultAt: movieLotteryApplyAction.lotteryResultAt,
      lotteryUrl: movieLotteryApplyAction.lotteryUrl,
      updatedAt: new Date().toISOString(),
    });
    setMovieLotteryApplyAction(null);
  };

  const openMovieLotteryWinModal = (item: StatusItem) => {
    const movie = item.raw as Movie;
    setMovieLotteryAction({
      id: item.parentId,
      title: item.title,
      watchDate: movie.watchDate || new Date().toISOString().slice(0, 10),
      startTime: movie.startTime || '',
      endTime: movie.endTime || '',
      theaterName: movie.theaterName || '',
      screenName: movie.screenName || '',
      seat: movie.seat || '',
      price: movie.price != null ? String(movie.price) : (movie.lotteryPrice != null ? String(movie.lotteryPrice) : ''),
    });
  };

  const saveMovieLotteryWinAction = () => {
    if (!movieLotteryAction || !movieLotteryAction.watchDate) {
      window.alert('鑑賞予定日を入力してください。');
      return;
    }
    const movie = movies.find((m) => m.id === movieLotteryAction.id);
    if (!movie) return;

    const updated = applyMovieLotteryDecision(movie, 'WON', {
      watchDate: movieLotteryAction.watchDate,
      startTime: movieLotteryAction.startTime,
      endTime: movieLotteryAction.endTime,
      theaterName: movieLotteryAction.theaterName,
      screenName: movieLotteryAction.screenName,
      seat: movieLotteryAction.seat,
      price: movieLotteryAction.price === '' ? undefined : Number(movieLotteryAction.price),
    });

    onUpdateMovieStatus(movie.id, updated);
    setMovieLotteryAction(null);
  };
  const openMovieRecordModal = (item: StatusItem, mode: MovieRecordMode) => {
    const movie = item.raw as Movie;
    setMovieWatchedAction({
      id: item.parentId,
      title: item.title,
      mode,
      watchDate: movie.watchDate || new Date().toISOString().slice(0, 10),
      startTime: movie.startTime || '',
      endTime: movie.endTime || '',
      theaterName: movie.theaterName || '',
      screenName: movie.screenName || '',
      seat: movie.seat || '',
      price: movie.price != null ? String(movie.price) : '',
    });
  };

  const openMoviePlannedModal = (item: StatusItem) => openMovieRecordModal(item, 'planned');
  const openMovieWatchedModal = (item: StatusItem) => openMovieRecordModal(item, 'watched');

  const saveMovieWatchedAction = () => {
    if (!movieWatchedAction?.watchDate) {
      window.alert(movieWatchedAction?.mode === 'planned' ? '鑑賞予定日を入力してください。' : '鑑賞日を入力してください。');
      return;
    }
    onUpdateMovieStatus(movieWatchedAction.id, {
      status: movieWatchedAction.mode === 'planned' ? '鑑賞予定' : '鑑賞済み',
      watchDate: movieWatchedAction.watchDate,
      startTime: movieWatchedAction.startTime,
      endTime: movieWatchedAction.endTime,
      theaterName: movieWatchedAction.theaterName,
      screenName: movieWatchedAction.screenName,
      seat: movieWatchedAction.seat,
      price: movieWatchedAction.price === '' ? undefined : Number(movieWatchedAction.price),
      updatedAt: new Date().toISOString(),
    });
    setMovieWatchedAction(null);
  };

  const deriveOverallAnimeStatus = (seasons: Season[] = [], fallback: AnimeStatus = '放送前'): AnimeStatus => {
    const order: AnimeStatus[] = ['視聴中', '視聴予定', '放送中', '保留', '放送前', '視聴済み', '視聴中止', '見送り'];
    const statuses = seasons.map((season) => season.status).filter(Boolean) as AnimeStatus[];
    if (!statuses.length) return fallback;
    return order.find((status) => statuses.includes(status)) || fallback;
  };

  const updateAnimeSeason = (raw: Anime & { seasonId?: string; seasonIndex?: number; season?: Season }, seasonPatch: Partial<Season>) => {
    const nowIso = new Date().toISOString();
    const seasons = raw.seasons && raw.seasons.length > 0 ? [...raw.seasons] : raw.season ? [raw.season] : [];
    if (!seasons.length) {
      const nextStatus = (seasonPatch.status as AnimeStatus) || raw.status || '放送前';
      onUpdateAnimeStatus(raw.id, { status: nextStatus, updatedAt: nowIso, watchDecision: (seasonPatch as any).watchDecision });
      return;
    }
    const targetIndex = seasons.findIndex((season, index) => (raw.seasonId && season.id === raw.seasonId) || index === raw.seasonIndex);
    const index = targetIndex >= 0 ? targetIndex : 0;
    const nextSeasons = seasons.map((season, idx) => idx === index ? { ...season, ...seasonPatch } : season);
    const nextStatus = deriveOverallAnimeStatus(nextSeasons, (seasonPatch.status as AnimeStatus) || raw.status || '放送前');
    onUpdateAnimeStatus(raw.id, { seasons: nextSeasons, status: nextStatus, updatedAt: nowIso });
  };

  const markAnimeEpisodeWatched = (raw: Anime & { seasonId?: string; seasonIndex?: number; season?: Season }) => {
    const today = new Date().toISOString().slice(0, 10);
    const season = raw.season || (raw.seasons || [])[raw.seasonIndex || 0];
    const episodes = [...(season?.episodes || [])];
    const targetIndex = episodes.findIndex((episode) => !episode.watchedDate);
    if (targetIndex >= 0) {
      episodes[targetIndex] = { ...episodes[targetIndex], watchedDate: today };
      updateAnimeSeason(raw, { status: '視聴中', episodes });
    } else {
      updateAnimeSeason(raw, { status: '視聴中' });
    }
  };

  const renderAnimeActions = (raw: Anime & { seasonStatus?: AnimeStatus; effectiveSeasonStatus?: AnimeStatus; seasonId?: string; seasonIndex?: number; season?: Season; statusSection?: string }) => {
    const seasonStatus = raw.seasonStatus || raw.season?.status || raw.status || '放送前';
    const effectiveStatus = raw.effectiveSeasonStatus || seasonStatus;
    const button = (label: string, onClick: () => void, primary = false) => (
      <button
        style={primary ? actionPrimaryBtn : actionGhostBtn}
        onClick={(event) => {
          event.stopPropagation();
          onClick();
        }}
      >
        {label}
      </button>
    );

    if (effectiveStatus === '放送中') {
      return <>
        {button('視聴開始', () => updateAnimeSeason(raw, { status: '視聴中', watchDecision: 'WILL_WATCH' } as any), true)}
        {button('保留', () => updateAnimeSeason(raw, { status: '保留', watchDecision: 'WILL_WATCH' } as any))}
        {button('見送り', () => updateAnimeSeason(raw, { status: '見送り', watchDecision: 'SKIPPED' } as any))}
      </>;
    }

    if (seasonStatus === '視聴予定') {
      return <>
        {button('視聴開始', () => updateAnimeSeason(raw, { status: '視聴中', watchDecision: 'WILL_WATCH' } as any), true)}
        {button('保留', () => updateAnimeSeason(raw, { status: '保留', watchDecision: 'WILL_WATCH' } as any))}
      </>;
    }

    if (seasonStatus === '保留') {
      return <>
        {button('再開', () => updateAnimeSeason(raw, { status: '視聴中', watchDecision: 'WILL_WATCH' } as any), true)}
        {button('中止', () => updateAnimeSeason(raw, { status: '視聴中止', watchDecision: 'SKIPPED' } as any))}
      </>;
    }

    if (seasonStatus === '視聴中') {
      return <>
        {button('視聴済', () => markAnimeEpisodeWatched(raw), true)}
        {button('中止', () => updateAnimeSeason(raw, { status: '視聴中止', watchDecision: 'SKIPPED' } as any))}
        {button('完結', () => updateAnimeSeason(raw, { status: '視聴済み', watchDecision: 'WILL_WATCH' } as any))}
      </>;
    }

    return null;
  };


  const renderItem = (item: StatusItem) => {
    if (item.type === 'concert') {
      return (
        <ConcertStatusCard
          key={item.id}
          concert={item.raw}
          onClick={() => {
            if (item.raw.status === '参戦予定' || item.raw.status === '参戦済み') onOpenConcert(item.raw.artistId, item.raw.tourId, item.raw.concertId);
            else onOpenArtist(item.raw.artistId);
          }}
          onUpdate={(aid, tid, cid, updates) => {
            const original = item.raw as Concert;
            const oldDate = (original.concertAt || original.date || '').split(/[ T]/)[0];
            if (updates.date && updates.date !== oldDate) {
              const others = artists.map(a => ({ ...a, tours: a.tours.map(t => ({ ...t, concerts: t.concerts.filter(c => !(a.id === aid && t.id === tid && c.id === cid)) })) }));
              const conflicts = checkGlobalDateConflicts(others, '', [{ ...original, ...updates }]);
              if (conflicts.length && !window.confirm(`同日に他の公演があります：${conflicts.join(', ')}。保存しますか？`)) return;
            }
            onUpdateConcert(aid, tid, cid, updates);
          }}
          onApplyRound={(round, ids) => onApplyConcertRound(item.raw.artistId, item.raw.tourId, round, ids)}
          roundCandidates={allItems.filter(other => other.type === 'concert' && other.raw.artistId === item.raw.artistId && other.raw.tourId === item.raw.tourId && ['ASK_BUY_AT_SALE','ASK_BUY_AT_DEADLINE'].includes(getDueAction(other.raw) || '')).map(other => other.raw)}
          savedRounds={artists.find(a => a.id === item.raw.artistId)?.tours.find(t => t.id === item.raw.tourId)?.lotteryRounds || []}
          onOpenEditor={() => onOpenConcertEditor(item.raw.artistId, item.raw.tourId)}
        />
      );
    }

    if (item.type === 'drama') return <DramaStatusCard key={item.id} drama={item.raw} onOpen={()=>onOpenDramaDetail(item.parentId)} onUpdate={patch=>onUpdateDramaStatus(item.parentId,patch)}/>;
    if (item.type === 'movie') {
      return (
        <MovieStatusCard
          key={item.id}
          item={item}
          now={new Date()}
          onOpenMovieDetail={onOpenMovieDetail}
          onUpdateMovieStatus={onUpdateMovieStatus}
          onOpenMovieLotteryApplyModal={openMovieLotteryApplyModal}
          onOpenMovieLotteryWinModal={openMovieLotteryWinModal}
          onOpenMoviePlannedModal={openMoviePlannedModal}
          onOpenMovieWatchedModal={openMovieWatchedModal}
        />
      );
    }
    if (item.type === 'anime') {
      const raw = item.raw as Anime & { nextBroadcastAt?: string; totalEpisodes?: number; watchedEpisodes?: number; seasonStatus?: AnimeStatus; effectiveSeasonStatus?: AnimeStatus; seasonId?: string; seasonIndex?: number; season?: Season; statusSection?: string };
      const color = getAnimeDotColor(raw.effectiveSeasonStatus || item.displayStatus || raw.seasonStatus || item.status);
      const total = raw.totalEpisodes || 0;
      const watched = raw.watchedEpisodes || 0;
      const actions = renderAnimeActions(raw);
      return (
        <div key={item.id}>
          <GlassCard style={{ marginBottom: actions ? 4 : 12, cursor: 'pointer' }} onClick={() => onOpenAnimeDetail(item.parentId)}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <div style={{ width: 58, height: 76, borderRadius: 14, overflow: 'hidden', background: 'rgba(0,0,0,0.04)', flexShrink: 0 }}>
                {raw.season?.posterUrl || raw.posterUrl ? <img src={raw.season?.posterUrl || raw.posterUrl} alt={item.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.35 }}>📺</div>}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 900, color: theme.colors.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.title}</div>
                <div style={{ marginTop: 5, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ background: `${color}22`, color, borderRadius: 999, padding: '3px 8px', fontSize: 11, fontWeight: 900 }}>{item.displayStatus}</span>
                  {item.raw.statusSection === 'upcoming' ? <span style={{ color: theme.colors.textSecondary, fontSize: 11, fontWeight: 800 }}>放送日: {formatAnnouncementDate(item.date, '未定')}</span> : raw.nextBroadcastAt && <span style={{ color: theme.colors.textSecondary, fontSize: 11, fontWeight: 800 }}>次回: {raw.nextBroadcastAt.replace(/-/g, '/')}</span>}
                  {total > 0 && <span style={{ color: theme.colors.textWeak, fontSize: 11, fontWeight: 800 }}>{watched}/{total}話</span>}
                </div>
              </div>
            </div>
          </GlassCard>
          {actions && (
            <div style={{ display: 'flex', gap: 8, marginBottom: 16, padding: '0 4px' }}>
              {actions}
            </div>
          )}
        </div>
      );
    }

    return (
      <ExhibitionStatusCard
        key={item.id}
        item={item}
        onOpenExhibitionDetail={onOpenExhibitionDetail}
        onOpenExhibitionDateModal={openExhibitionDateModal}
        onUpdateExhibitionStatus={onUpdateExhibitionStatus}
      />
    );
  };

  const renderSection = (title: string, items: StatusItem[]) => {
    if (!items.length) return null;
    return (
      <div style={{ marginBottom: '24px' }}>
        <h3 style={{ fontSize: '13px', fontWeight: '900', color: theme.colors.textSecondary, marginBottom: '12px', paddingLeft: '4px', letterSpacing: '0.02em' }}>
          {title} ({items.length})
        </h3>
        {(() => {
          const grouped = new Map<string, StatusItem[]>();
          for (const item of items) {
            if (item.type !== 'concert' || !item.raw.lotteryRoundId || getDueAction(item.raw) !== 'ASK_RESULT') continue;
            const key = JSON.stringify([item.raw.artistId, item.raw.tourId, item.raw.lotteryRoundId]);
            grouped.set(key, [...(grouped.get(key) || []), item]);
          }
          const rendered = new Set<string>();
          return items.map(item => {
            const key = item.type === 'concert' && getDueAction(item.raw) === 'ASK_RESULT' ? JSON.stringify([item.raw.artistId, item.raw.tourId, item.raw.lotteryRoundId]) : '';
            const group = grouped.get(key);
            if (!group || group.length < 2) return renderItem(item);
            if (rendered.has(key)) return null;
            rendered.add(key);
            return <div key={key} style={{ border: '1px solid rgba(0,0,0,0.08)', borderRadius: 24, padding: 10, marginBottom: 12, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 800, padding: '4px 8px 10px', overflowWrap: 'anywhere' }}>{item.raw.tourName} ・ {item.raw.lotteryName || '抽選'} ({group.length}公演)</div>
              {group.map(renderItem)}
            </div>;
          });
        })()}
      </div>
    );
  };

  const tabs = [
    { key: 'ALL', label: 'すべて' },
    { key: 'CONCERT', label: '公演' },
    { key: 'EXHIBITION', label: '展覧' },
    { key: 'MOVIE', label: '映画' },
    { key: 'DRAMA', label: 'ドラマ' },
    { key: 'ANIME', label: 'アニメ' },
  ];

  const leftControl = (
    <button
      onClick={() => setIsMenuOpen((v) => !v)}
      style={{ width: '44px', height: '44px', borderRadius: '9999px', background: 'rgba(255,255,255,0.72)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', border: '1px solid rgba(15, 23, 42, 0.06)', boxShadow: '0 6px 18px rgba(15, 23, 42, 0.06)', color: '#9CA3AF', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      aria-label="status tools"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" /><line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" />
      </svg>
    </button>
  );

  return (
    <div style={{ paddingTop: 'calc(12px + env(safe-area-inset-top) + 44px + 16px)', minHeight: '100vh', background: theme.colors.background }}>
      <TopCapsuleNav activeTab={activeTab} onTabChange={(tab) => setActiveTab(tab as StatusTab)} onRefresh={() => {}} tabs={tabs} leftControl={leftControl} rightControl={<div />} />

      {isMenuOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 120 }} onClick={() => setIsMenuOpen(false)}>
          <GlassCard
            className="fade-in"
            style={{
              position: 'fixed',
              top: 'calc(12px + env(safe-area-inset-top) + 52px)',
              left: '16px',
              width: `${MENU_WIDTH}px`,
              maxWidth: 'calc(100vw - 32px)',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }} onClick={(e) => e.stopPropagation()}>
              <section>
                <div style={sectionTitle}>並び替え</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <MenuItem label="日付近い順" active={sortKey === 'date_asc'} onClick={() => setSortKey('date_asc')} />
                  <MenuItem label="日付遠い順" active={sortKey === 'date_desc'} onClick={() => setSortKey('date_desc')} />
                  <MenuItem label="種別優先" active={sortKey === 'type'} onClick={() => setSortKey('type')} />
                  <MenuItem label="ステータス優先" active={sortKey === 'status'} onClick={() => setSortKey('status')} />
                </div>
              </section>

              <section style={{ borderTop: '0.5px solid rgba(0,0,0,0.1)', paddingTop: 16 }}>
                <div style={sectionTitle}>セクション絞り込み</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {(['all', 'pending', 'decided', 'upcoming', 'history'] as SectionKey[]).map((key) => (
                    <SmallChip key={key} label={getSectionLabel(key)} active={sectionFilter === key} onClick={() => setSectionFilter(key)} />
                  ))}
                </div>
              </section>

              <section style={{ borderTop: '0.5px solid rgba(0,0,0,0.1)', paddingTop: 16 }}>
                <div style={sectionTitle}>データ</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <MenuItem label="データ書き出し" onClick={() => { onExport(); setIsMenuOpen(false); }} />
                  <MenuItem label="データ読み込み" onClick={() => importInputRef.current?.click()} />
                </div>
                <input ref={importInputRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={handleImportFileChange} />
              </section>
            </div>
          </GlassCard>
        </div>
      )}

      {exhibitionAction && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.32)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={() => setExhibitionAction(null)}>
          <GlassCard style={{ width: '100%', maxWidth: 420, minWidth: 0, boxSizing: 'border-box', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto' }} onClick={(e: any) => e.stopPropagation()}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <div style={{ fontSize: 18, fontWeight: 900, color: theme.colors.text }}>{exhibitionAction.mode === 'reserve' ? '予約日時を入力' : '訪問日時を入力'}</div>
                <div style={{ fontSize: 12, color: theme.colors.textSecondary, marginTop: 4 }}>{exhibitionAction.title}</div>
              </div>
              <NativeDateTimeInput
                type="datetime-local"
                value={exhibitionAction.value}
                onChange={(value) => setExhibitionAction((prev) => prev ? { ...prev, value: value.replace(' ', 'T') } : prev)}
                style={modalDateTimeInputStyle}
              />
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => setExhibitionAction(null)} style={actionGhostBtn}>キャンセル</button>
                <button onClick={saveExhibitionDateAction} style={actionPrimaryBtn}>保存</button>
              </div>
            </div>
          </GlassCard>
        </div>
      )}

      {movieLotteryApplyAction && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 210, background: 'rgba(0,0,0,0.32)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={() => setMovieLotteryApplyAction(null)}>
          <GlassCard style={{ width: '100%', maxWidth: 460, minWidth: 0, boxSizing: 'border-box', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto' }} onClick={(e: any) => e.stopPropagation()}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <div style={{ fontSize: 18, fontWeight: 900, color: theme.colors.text }}>抽選情報を入力</div>
                <div style={{ fontSize: 12, color: theme.colors.textSecondary, marginTop: 4 }}>{movieLotteryApplyAction.title}</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <label style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary }}>抽選名</label>
                <input value={movieLotteryApplyAction.lotteryName} onChange={(e) => setMovieLotteryApplyAction((prev) => prev ? { ...prev, lotteryName: e.target.value } : prev)} style={modalTextInputStyle} />
                <label style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary }}>抽選結果日時</label>
                <NativeDateTimeInput type="datetime-local" value={movieLotteryApplyAction.lotteryResultAt} onChange={(value) => setMovieLotteryApplyAction((prev) => prev ? { ...prev, lotteryResultAt: value } : prev)} style={modalDateTimeInputStyle} />
                <label style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary }}>抽選リンク</label>
                <input type="url" value={movieLotteryApplyAction.lotteryUrl} onChange={(e) => setMovieLotteryApplyAction((prev) => prev ? { ...prev, lotteryUrl: e.target.value } : prev)} style={modalTextInputStyle} placeholder="https://..." />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => setMovieLotteryApplyAction(null)} style={actionGhostBtn}>キャンセル</button>
                <button onClick={saveMovieLotteryApplyAction} style={actionPrimaryBtn}>保存</button>
              </div>
            </div>
          </GlassCard>
        </div>
      )}

      {movieWatchedAction && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 210, background: 'rgba(0,0,0,0.32)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={() => setMovieWatchedAction(null)}>
          <GlassCard style={{ width: '100%', maxWidth: 420, minWidth: 0, boxSizing: 'border-box', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto' }} onClick={(e: any) => e.stopPropagation()}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <div style={{ fontSize: 18, fontWeight: 900, color: theme.colors.text }}>{movieWatchedAction.mode === 'planned' ? '鑑賞予定を入力' : '鑑賞情報を入力'}</div>
                <div style={{ fontSize: 12, color: theme.colors.textSecondary, marginTop: 4 }}>{movieWatchedAction.title}</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <label style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary }}>{movieWatchedAction.mode === 'planned' ? '鑑賞予定日' : '鑑賞日'}</label>
                <NativeDateTimeInput type="date" value={movieWatchedAction.watchDate} onChange={(value) => setMovieWatchedAction((prev) => prev ? { ...prev, watchDate: value } : prev)} style={modalDateTimeInputStyle} />
                <label style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary }}>開演</label>
                <NativeDateTimeInput type="time" value={movieWatchedAction.startTime} onChange={(value) => setMovieWatchedAction((prev) => prev ? { ...prev, startTime: value } : prev)} style={modalDateTimeInputStyle} />
                <label style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary }}>終演</label>
                <NativeDateTimeInput type="time" value={movieWatchedAction.endTime} onChange={(value) => setMovieWatchedAction((prev) => prev ? { ...prev, endTime: value } : prev)} style={modalDateTimeInputStyle} />
                <label style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary }}>劇場名</label>
                <input value={movieWatchedAction.theaterName} onChange={(e) => setMovieWatchedAction((prev) => prev ? { ...prev, theaterName: e.target.value } : prev)} style={modalTextInputStyle} />
                <label style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary }}>スクリーン</label>
                <input value={movieWatchedAction.screenName} onChange={(e) => setMovieWatchedAction((prev) => prev ? { ...prev, screenName: e.target.value } : prev)} style={modalTextInputStyle} />
                <label style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary }}>座席</label>
                <input value={movieWatchedAction.seat} onChange={(e) => setMovieWatchedAction((prev) => prev ? { ...prev, seat: e.target.value } : prev)} style={modalTextInputStyle} />
                <label style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary }}>料金</label>
                <input type="number" value={movieWatchedAction.price} onChange={(e) => setMovieWatchedAction((prev) => prev ? { ...prev, price: e.target.value } : prev)} style={modalTextInputStyle} />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => setMovieWatchedAction(null)} style={actionGhostBtn}>キャンセル</button>
                <button onClick={saveMovieWatchedAction} style={actionPrimaryBtn}>保存</button>
              </div>
            </div>
          </GlassCard>
        </div>
      )}

      {movieLotteryAction && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 210, background: 'rgba(0,0,0,0.32)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={() => setMovieLotteryAction(null)}>
          <GlassCard style={{ width: '100%', maxWidth: 460, minWidth: 0, boxSizing: 'border-box', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto' }} onClick={(e: any) => e.stopPropagation()}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <div style={{ fontSize: 18, fontWeight: 900, color: theme.colors.text }}>当選内容を入力</div>
                <div style={{ fontSize: 12, color: theme.colors.textSecondary, marginTop: 4 }}>{movieLotteryAction.title}</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <label style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary }}>鑑賞予定日</label>
                <NativeDateTimeInput type="date" value={movieLotteryAction.watchDate} onChange={(value) => setMovieLotteryAction((prev) => prev ? { ...prev, watchDate: value } : prev)} style={modalDateTimeInputStyle} />
                <label style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary }}>開演</label>
                <NativeDateTimeInput type="time" value={movieLotteryAction.startTime} onChange={(value) => setMovieLotteryAction((prev) => prev ? { ...prev, startTime: value } : prev)} style={modalDateTimeInputStyle} />
                <label style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary }}>終演</label>
                <NativeDateTimeInput type="time" value={movieLotteryAction.endTime} onChange={(value) => setMovieLotteryAction((prev) => prev ? { ...prev, endTime: value } : prev)} style={modalDateTimeInputStyle} />
                <label style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary }}>劇場名</label>
                <input value={movieLotteryAction.theaterName} onChange={(e) => setMovieLotteryAction((prev) => prev ? { ...prev, theaterName: e.target.value } : prev)} style={modalTextInputStyle} />
                <label style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary }}>スクリーン</label>
                <input value={movieLotteryAction.screenName} onChange={(e) => setMovieLotteryAction((prev) => prev ? { ...prev, screenName: e.target.value } : prev)} style={modalTextInputStyle} />
                <label style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary }}>座席</label>
                <input value={movieLotteryAction.seat} onChange={(e) => setMovieLotteryAction((prev) => prev ? { ...prev, seat: e.target.value } : prev)} style={modalTextInputStyle} />
                <label style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary }}>料金</label>
                <input type="number" value={movieLotteryAction.price} onChange={(e) => setMovieLotteryAction((prev) => prev ? { ...prev, price: e.target.value } : prev)} style={modalTextInputStyle} />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => setMovieLotteryAction(null)} style={actionGhostBtn}>キャンセル</button>
                <button onClick={saveMovieLotteryWinAction} style={actionPrimaryBtn}>保存</button>
              </div>
            </div>
          </GlassCard>
        </div>
      )}

      <div style={{ padding: '0 16px 140px' }}>
        {renderSection(getSectionLabel('pending'), visibleSections.pending)}
        {renderSection(getSectionLabel('decided'), visibleSections.decided)}
        {renderSection(getSectionLabel('upcoming'), visibleSections.upcoming)}
        {renderSection(getSectionLabel('history'), visibleSections.history)}
      </div>
    </div>
  );
};

const sectionTitle: React.CSSProperties = {
  fontSize: '12px',
  color: theme.colors.textSecondary,
  marginBottom: 8,
  fontWeight: 'bold',
};

const menuButtonBase: React.CSSProperties = {
  width: '100%',
  textAlign: 'left',
  padding: '10px 12px',
  borderRadius: '12px',
  border: 'none',
  fontSize: '14px',
  fontWeight: 600,
  cursor: 'pointer',
  transition: 'all 0.2s',
  background: 'transparent',
  color: theme.colors.text,
};

const MenuItem: React.FC<{ label: string; active?: boolean; onClick: () => void }> = ({ label, active = false, onClick }) => (
  <button onClick={onClick} style={{ ...menuButtonBase, background: active ? 'rgba(83, 190, 232, 0.10)' : 'transparent', color: active ? theme.colors.primary : theme.colors.text, fontWeight: active ? 800 : 600 }}>
    {label}
  </button>
);

const SmallChip: React.FC<{ label: string; active: boolean; onClick: () => void }> = ({ label, active, onClick }) => (
  <button
    onClick={onClick}
    style={{
      border: 'none',
      cursor: 'pointer',
      padding: '6px 10px',
      fontSize: 12,
      fontWeight: 800,
      borderRadius: 999,
      background: active ? 'rgba(83, 190, 232, 0.16)' : 'rgba(0,0,0,0.04)',
      color: active ? theme.colors.primary : theme.colors.textSecondary,
      whiteSpace: 'nowrap',
    }}
  >
    {label}
  </button>
);

const actionPrimaryBtn: React.CSSProperties = {
  flex: 1,
  border: 'none',
  borderRadius: 12,
  background: theme.colors.primary,
  color: 'white',
  padding: '12px 16px',
  fontSize: 13,
  fontWeight: 900,
  cursor: 'pointer',
};

const actionGhostBtn: React.CSSProperties = {
  ...actionPrimaryBtn,
  background: 'rgba(0,0,0,0.06)',
  color: theme.colors.text,
};

