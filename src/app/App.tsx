import { DramaDetailPage } from '@/pages/drama/DramaPages';
import { VideoRankingPage, RankingKind } from '@/pages/drama/VideoSummary';
import { newDrama, normalizeDrama, emptyRankings, reconcileRankings, isWatchedAnime, isWatchedMovie, isWatchedDrama } from '@/domain/drama';
import type { Drama, DramaStatus, VideoRankings } from '@/domain/types';
import { AttendanceFilters, EMPTY_ATTENDANCE_FILTERS, mergeVenueNames, venueCandidates, venueKey, venueName } from '@/domain/attendance';
import { MusicContext } from '@/components/music/MusicContext';
import { toggleFavorite, uniqueSongs, unlinkArtistMusic } from '@/domain/music';

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { normalizeArtistData, normalizeExhibitionData, normalizeMovieData, normalizeActorData, normalizeAnimeData, normalizeGachaData } from '@/utils/data';
import { safeSave, safeGet } from '@/utils/storage';
import { PageId, Artist, Tour, DisplaySettings, Status, Concert, ConcertLotteryRound, Exhibition, Movie, MovieStatus, Actor, Anime, AnimeStatus, AnimeExtraField, Gacha, TagMasters, WorkRegion } from '@/domain/types';
import { Layout } from '@/components/Layout';
import { HomePage } from '@/pages/HomePage';
import { ArtistListPage } from '@/pages/ArtistListPage';
import { ConcertListPage } from '@/pages/ConcertListPage';
import { CalendarPage } from '@/pages/CalendarPage';
import { ArtistDetailPage } from '@/pages/ArtistDetailPage';
import { ConcertHomePage } from '@/pages/ConcertHomePage';
import { ArtistEditorPage } from '@/pages/ArtistEditorPage';
import { ConcertEditorPage } from '@/pages/ConcertEditorPage';
import { ContentPage } from '@/pages/ContentPage';
import { StatusPage } from '@/pages/StatusPage';
import { ExhibitionDetailPage } from '@/pages/ExhibitionDetailPage';
import { MovieDetailPage } from '@/pages/MovieDetailPage';
import { ActorDetailPage } from '@/pages/ActorDetailPage';
import { AnimesPage } from '@/pages/AnimesPage';
import { GachasPage } from '@/pages/GachasPage';
import { GachaDetailPage } from '@/pages/GachaDetailPage';
import { AnimeDetailPage } from '@/pages/AnimeDetailPage';
import { TagManagementPage } from '@/pages/TagManagementPage';
import { NotificationSettingsPage } from '@/pages/NotificationSettingsPage';
import { GlassCard } from '@/components/common/GlassCard';
import { MenuButton, sectionTitleStyle } from '@/components/BottomMenu';
import { theme } from '@/components/common/theme';
import { getDueAction, autoAdvanceConcertStatus, autoAdvanceMovieStatus, prepareFullDataForExport, migrateAlbumImagesToIndexedDB, migrateExhibitionImagesToIndexedDB } from '@/domain/logic';
import dayjs from 'dayjs';
import { getLatestSeasonPosterUrl } from '@/utils/animeStatusHelpers';
import { deriveGachaStatus } from '@/utils/gacha';
import { applyLotteryRound } from '@/domain/concertGroups';
import { getFormalNotificationSettings, syncScheduledPushReminders } from '@/utils/notificationSchedule';

type NavContext = {
  path: PageId;
  artistId?: string;
  tourId?: string;
  concertId?: string;
  exhibitionId?: string;
  movieId?: string;
  dramaId?: string;
  dramaDraft?: Drama;
  rankingKind?: RankingKind;
  rankingRegion?: WorkRegion;
  actorId?: string;
  animeId?: string;
  gachaId?: string;
  fromActorId?: string;
  from?: PageId;
  returnTo?: NavContext;
  edit?: boolean; // Navigation flag to start in edit mode
  isNew?: boolean; // New draft flag for unsaved/discard behavior
};

const STORAGE_KEYS = {
  ARTISTS: 'livetrack_jp_artists',
  EXHIBITIONS: 'livetrack_jp_exhibitions',
  MOVIES: 'livetrack_jp_movies',
  DRAMAS: 'livetrack_jp_dramas',
  VIDEO_RANKINGS: 'livetrack_jp_video_rankings',
  ACTORS: 'livetrack_jp_actors',
  ANIMES: 'livetrack_jp_animes',
  GACHAS: 'livetrack_jp_gachas',
  TAG_MASTERS: 'livetrack_jp_tag_masters',
  FAVE_ARCHIVE_TAGS: 'fave-archive-tags',
  DISPLAY_SETTINGS: 'livetrack_jp_display_settings',
  ARTIST_SORT: 'livetrack_jp_artist_sort',
  CONCERT_SORT: 'livetrack_jp_concert_sort'
};


const DEFAULT_TAG_MASTERS: TagMasters = {
  venues: [],
  cinemas: [],
  exhibitionVenues: [],
  movieGenres: [],
  animeGenres: [],
  animeStudios: [],
  directors: [],
  artists: [],
  general: [],
};

const normalizeTagMasters = (raw?: Partial<TagMasters> | null): TagMasters => ({
  venues: Array.isArray(raw?.venues) ? raw!.venues : [],
  cinemas: Array.isArray(raw?.cinemas) ? raw!.cinemas : [],
  exhibitionVenues: Array.isArray(raw?.exhibitionVenues) ? raw!.exhibitionVenues : [],
  movieGenres: Array.isArray(raw?.movieGenres) ? raw!.movieGenres : [],
  animeGenres: Array.isArray(raw?.animeGenres) ? raw!.animeGenres : [],
  animeStudios: Array.isArray(raw?.animeStudios) ? raw!.animeStudios : [],
  directors: Array.isArray(raw?.directors) ? raw!.directors : [],
  artists: Array.isArray(raw?.artists) ? raw!.artists : [],
  general: Array.isArray(raw?.general) ? raw!.general : [],
});

export default function App() {
  const [nav, setNav] = useState<NavContext>({ path: 'HOME' });
  const [isArtistPickerOpen, setIsArtistPickerOpen] = useState(false);
  const [isHomeAddMenuOpen, setIsHomeAddMenuOpen] = useState(false);
  const [isArtistMenuOpen, setIsArtistMenuOpen] = useState(false);
  const [isConcertMenuOpen, setIsConcertMenuOpen] = useState(false);
  const [isCalendarMenuOpen, setIsCalendarMenuOpen] = useState(false);
  const [isExhibitionMenuOpen, setIsExhibitionMenuOpen] = useState(false);

  const [contentActiveTab, setContentActiveTab] = useState('artists');
  const [attendanceFilters, setAttendanceFilters] = useState<AttendanceFilters>(EMPTY_ATTENDANCE_FILTERS);
  const [movieStatusFilter, setMovieStatusFilter] = useState<MovieStatus[] | undefined>(undefined);
  const [animeStatusFilter, setAnimeStatusFilter] = useState<AnimeStatus[] | undefined>(undefined);
  const [dramaStatusFilter, setDramaStatusFilter] = useState<DramaStatus[] | undefined>(undefined);

  const [displaySettings, setDisplaySettings] = useState<DisplaySettings>(() => {
    return safeGet<DisplaySettings>(STORAGE_KEYS.DISPLAY_SETTINGS, { showAttended: true, showSkipped: true });
  });

  const [artistSortMode, setArtistSortMode] = useState<'manual' | 'status'>(() => {
    return safeGet<'manual' | 'status'>(STORAGE_KEYS.ARTIST_SORT, 'status');
  });

  const [concertSortMode, setConcertSortMode] = useState<'status' | 'lottery'>(() => {
    return safeGet<'status' | 'lottery'>(STORAGE_KEYS.CONCERT_SORT, 'status');
  });

  const [artists, setArtists] = useState<Artist[]>(() => {
    const raw = safeGet<any[]>(STORAGE_KEYS.ARTISTS, []);
    return (raw || []).map(normalizeArtistData);
  });

  const [exhibitions, setExhibitions] = useState<Exhibition[]>(() => {
    const raw = safeGet<any[]>(STORAGE_KEYS.EXHIBITIONS, []);
    return (raw || []).map(normalizeExhibitionData);
  });

  const [movies, setMovies] = useState<Movie[]>(() => {
    const raw = safeGet<any[]>(STORAGE_KEYS.MOVIES, []);
    return (raw || []).map(normalizeMovieData);
  });

  const [dramas, setDramas] = useState<Drama[]>(() => {
    const raw = safeGet<unknown>(STORAGE_KEYS.DRAMAS, []);
    return Array.isArray(raw) ? raw.map(normalizeDrama) : [];
  });
  const [actors, setActors] = useState<Actor[]>(() => {
    const raw = safeGet<any[]>(STORAGE_KEYS.ACTORS, []);
    return (raw || []).map(normalizeActorData);
  });

  const [animes, setAnimes] = useState<Anime[]>(() => {
    const raw = safeGet<any[]>(STORAGE_KEYS.ANIMES, []);
    return (raw || []).map(normalizeAnimeData);
  });

  const [rankingState, setRankingState] = useState<VideoRankings>(() => safeGet(STORAGE_KEYS.VIDEO_RANKINGS, emptyRankings()));
  const videoRankings = useMemo(() => reconcileRankings(rankingState, movies, dramas, animes), [rankingState, movies, dramas, animes]);
  useEffect(() => {
    safeSave(STORAGE_KEYS.DRAMAS, dramas);
  }, [dramas]);
  useEffect(() => {
    safeSave(STORAGE_KEYS.VIDEO_RANKINGS, videoRankings);
    if (JSON.stringify(rankingState) !== JSON.stringify(videoRankings)) setRankingState(videoRankings);
  }, [videoRankings, rankingState]);

  const [gachas, setGachas] = useState<Gacha[]>(() => {
    const raw = safeGet<any[]>(STORAGE_KEYS.GACHAS, []);
    return (raw || []).map(normalizeGachaData);
  });

  const [tagMasters, setTagMasters] = useState<TagMasters>(() => {
    const saved = safeGet<Partial<TagMasters> | null>(STORAGE_KEYS.TAG_MASTERS, null) || safeGet<Partial<TagMasters> | null>(STORAGE_KEYS.FAVE_ARCHIVE_TAGS, null);
    return normalizeTagMasters(saved || DEFAULT_TAG_MASTERS);
  });

  const concertVenues = useMemo(() => venueCandidates(artists, tagMasters.venues), [artists, tagMasters.venues]);
  const mergeConcertVenue = (source: string, target: string) => {
    const from = venueName(source), to = venueName(target);
    if (!from || !to || from === to || !concertVenues.includes(from) || !concertVenues.includes(to)) return;
    setArtists(prev => mergeVenueNames(prev, from, to));
    setTagMasters(prev => ({ ...prev, venues: [...new Set([...prev.venues.filter(v => venueName(v) !== from).map(venueName).filter(Boolean), to])] }));
    setAttendanceFilters(prev => prev.venue === venueKey(from) ? { ...prev, venue: venueKey(to) } : prev);
  };

  useEffect(() => { safeSave(STORAGE_KEYS.ARTISTS, artists); }, [artists]);
  useEffect(() => { safeSave(STORAGE_KEYS.EXHIBITIONS, exhibitions); }, [exhibitions]);
  useEffect(() => { safeSave(STORAGE_KEYS.MOVIES, movies); }, [movies]);
  useEffect(() => { safeSave(STORAGE_KEYS.ACTORS, actors); }, [actors]);
  useEffect(() => { safeSave(STORAGE_KEYS.ANIMES, animes); }, [animes]);
  useEffect(() => { safeSave(STORAGE_KEYS.GACHAS, gachas); }, [gachas]);
  useEffect(() => {
    safeSave(STORAGE_KEYS.TAG_MASTERS, tagMasters);
    safeSave(STORAGE_KEYS.FAVE_ARCHIVE_TAGS, tagMasters);
  }, [tagMasters]);

  const availableAnimeGenres = useMemo(() => {
    const set = new Set<string>();
    (animes || []).forEach((anime) => {
      (anime.genres || []).forEach((genre) => { if (genre?.trim()) set.add(genre.trim()); });
      (anime.seasons || []).forEach((season) => (season.genres || []).forEach((genre) => { if (genre?.trim()) set.add(genre.trim()); }));
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ja'));
  }, [animes]);
  const availableAnimeExtraFields = useMemo(() => {
    const candidates = new Map<string, Pick<AnimeExtraField, 'category' | 'label'>>();
    animes.forEach(anime => {
      [anime, ...(anime.seasons || [])].forEach(item => {
        (item.extraFields || []).forEach(({ category, label }) => {
          const name = label.trim();
          if (name) candidates.set(`${category}:${name}`, { category, label: name });
        });
      });
    });
    return Array.from(candidates.values());
  }, [animes]);
  useEffect(() => { safeSave(STORAGE_KEYS.DISPLAY_SETTINGS, displaySettings); }, [displaySettings]);
  useEffect(() => { safeSave(STORAGE_KEYS.ARTIST_SORT, artistSortMode); }, [artistSortMode]);
  useEffect(() => { safeSave(STORAGE_KEYS.CONCERT_SORT, concertSortMode); }, [concertSortMode]);

  // Keep the server-side reminder list aligned with LocalStorage data.
  // This stays silent when Push is not configured/registered.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      syncScheduledPushReminders(artists, movies, exhibitions, getFormalNotificationSettings(), dramas).catch((error) => {
        console.warn('Notification reminder sync failed:', error);
      });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [artists, movies, exhibitions, dramas]);

  useEffect(() => {
    // One-time migration on startup to move images to IndexedDB
    const runMigration = async () => {
      try {
        const migratedArtists = await migrateAlbumImagesToIndexedDB(artists);
        const migratedExhibitions = await migrateExhibitionImagesToIndexedDB(exhibitions);

        // Only update if something actually changed (to avoid infinite loops)
        // We check if the stringified version changed, which is a bit heavy but safe.
        if (JSON.stringify(migratedArtists) !== JSON.stringify(artists)) {
          setArtists(migratedArtists);
        }
        if (JSON.stringify(migratedExhibitions) !== JSON.stringify(exhibitions)) {
          setExhibitions(migratedExhibitions);
        }
      } catch (e) {
        console.error('Startup image migration failed:', e);
      }
    };
    runMigration();
  }, []);

  const hasGlobalConcertAlert = useMemo(() => {
    const now = new Date();
    return (artists || []).some(a => (a.tours || []).some(t => (t.concerts || []).some(c => !!getDueAction(c, now))));
  }, [artists]);

  const runAutoAdvance = useCallback(() => {
    const now = new Date();
    setArtists(prev => (prev || []).map(a => ({
      ...a,
      tours: (a.tours || []).map(t => ({
        ...t,
        concerts: (t.concerts || []).map(c => autoAdvanceConcertStatus(c, now))
      }))
    })));
  }, []);

  const handleRefreshAll = useCallback(() => {
    runAutoAdvance();
    setMovies(prev => prev.map(movie => autoAdvanceMovieStatus(movie, new Date())));
  }, [runAutoAdvance]);

  useEffect(() => { runAutoAdvance(); }, [nav.path, runAutoAdvance]);
  useEffect(() => {
    setMovies(prev => prev.map(movie => autoAdvanceMovieStatus(movie, new Date())));
  }, [nav.path]);

  // Unified Export Logic
  const handleExportAll = async () => {
    try {
      const fullData = { ...(await prepareFullDataForExport(artists, exhibitions, movies)), actors, animes, gachas, tagMasters, dramas, videoRankings };
      const dataStr = JSON.stringify(fullData, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const date = new Date().toISOString().split('T')[0];
      link.href = url;
      link.download = `LiveTrack_JP_Full_Backup_${date}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Unified Export failed:', error);
      window.alert('書き出しに失敗しました。');
    }
  };

  // Unified Import Logic
  const handleImportAll = (importedData: any) => {
    // Handle both old single-array format and new unified object format.
    // Important: imported backups may contain legacy `images: string[]` (urls).
    // We migrate those urls into IndexedDB and restore `imageIds` so the detail pages can render albums.

    const artistsRaw: Artist[] | null = Array.isArray(importedData)
      ? importedData
      : (importedData?.artists ?? null);
    const exhibitionsRaw: Exhibition[] | null = (!Array.isArray(importedData) && importedData?.exhibitions)
      ? importedData.exhibitions
      : null;
    const moviesRaw: Movie[] | null = (!Array.isArray(importedData) && importedData?.movies)
      ? importedData.movies
      : null;
    const actorsRaw: Actor[] | null = (!Array.isArray(importedData) && importedData?.actors)
      ? importedData.actors
      : null;
    const animesRaw: Anime[] | null = (!Array.isArray(importedData) && importedData?.animes)
      ? importedData.animes
      : null;
    const gachasRaw: Gacha[] | null = (!Array.isArray(importedData) && importedData?.gachas)
      ? importedData.gachas
      : null;
    const tagMastersRaw: TagMasters | null = (!Array.isArray(importedData) && importedData?.tagMasters)
      ? importedData.tagMasters
      : null;

    const dramasRaw = Array.isArray(importedData?.dramas) ? importedData.dramas : null;
    const rankingsRaw = importedData?.videoRankings;

    // Guard: if payload shape is not recognized, do nothing but surface a clear message.
    if (!artistsRaw && !exhibitionsRaw && !moviesRaw && !actorsRaw && !animesRaw && !gachasRaw && !tagMastersRaw && !dramasRaw && !rankingsRaw) {
      window.alert('読み込みに失敗しました。データ形式が正しくありません。');
      return;
    }

    // Helpful guard: if the user accidentally picked an empty backup, make it obvious.
    const artistCount = Array.isArray(artistsRaw) ? artistsRaw.length : 0;
    const exhibitionCount = Array.isArray(exhibitionsRaw) ? exhibitionsRaw.length : 0;
    const movieCount = Array.isArray(moviesRaw) ? moviesRaw.length : 0;
    const actorCount = Array.isArray(actorsRaw) ? actorsRaw.length : 0;
    const animeCount = Array.isArray(animesRaw) ? animesRaw.length : 0;
    const gachaCount = Array.isArray(gachasRaw) ? gachasRaw.length : 0;
    if (artistCount === 0 && exhibitionCount === 0 && movieCount === 0 && actorCount === 0 && animeCount === 0 && gachaCount === 0 && !dramasRaw?.length) {
      const ok = window.confirm('このバックアップにはデータがありません。\nこのまま上書き読み込みしますか？');
      if (!ok) return;
    }

    if (artistsRaw) setArtists((artistsRaw || []).map(normalizeArtistData));
    if (exhibitionsRaw) setExhibitions((exhibitionsRaw || []).map(normalizeExhibitionData));
    if (moviesRaw) setMovies((moviesRaw || []).map(normalizeMovieData));
    if (dramasRaw) setDramas(dramasRaw.map(normalizeDrama));
    if (rankingsRaw && typeof rankingsRaw === "object") {
      setRankingState(prev => ({
        ...rankingsRaw,
        animes: Array.isArray(rankingsRaw.animes) ? rankingsRaw.animes : prev.animes,
      }));
    }
    // Old backups: keep the relative order of still-eligible entries; append completed works.
    if (actorsRaw) setActors((actorsRaw || []).map(normalizeActorData));
    if (animesRaw) setAnimes((animesRaw || []).map(normalizeAnimeData));
    if (gachasRaw) setGachas((gachasRaw || []).map(normalizeGachaData));
    if (tagMastersRaw) setTagMasters(normalizeTagMasters(tagMastersRaw));

    // Post-migrate in background (still on the main thread), then update state again.
    (async () => {
      try {
        if (artistsRaw) {
          const migratedArtists = await migrateAlbumImagesToIndexedDB(artistsRaw);
          setArtists((migratedArtists || []).map(normalizeArtistData));
        }
        if (exhibitionsRaw) {
          const migratedExhibitions = await migrateExhibitionImagesToIndexedDB(exhibitionsRaw);
          setExhibitions((migratedExhibitions || []).map(normalizeExhibitionData));
        }
        if (moviesRaw) {
          setMovies((moviesRaw || []).map(normalizeMovieData));
        }
      } catch (e) {
        console.error('Import image migration failed:', e);
        // Keep the import successful even if image migration fails.
        // (The user can still re-open pages; images may be missing.)
      }
    })();
  };

  const navigateToArtistList = () => {
    setNav({ path: 'CONTENT' });
    setContentActiveTab('artists');
  };
  const navigateToArtistDetail = (artistId: string, from?: PageId) => setNav({ path: 'ARTIST_DETAIL', artistId, from });
  const navigateToArtistEditor = (artistId?: string) => setNav({ path: 'ARTIST_EDITOR', artistId, ...(nav.path === 'ARTIST_DETAIL' ? { returnTo: nav } : {}) });
  const navigateToConcertEditor = (artistId: string, tourId?: string) => setNav({ path: 'CONCERT_EDITOR', artistId, tourId, ...(nav.path === 'ARTIST_DETAIL' && nav.returnTo ? { returnTo: nav } : {}) });
  const navigateToConcertHome = (artistId: string, tourId: string, concertId: string, from?: PageId) => setNav({ path: 'CONCERT_HOME', artistId, tourId, concertId, from });

  const navigateToExhibitionList = () => {
    setNav({ path: 'CONTENT' });
    setContentActiveTab('exhibitions');
  };

  const navigateToExhibitionDetail = (exhibitionId: string, edit?: boolean, isNew?: boolean) => setNav({ path: 'EXHIBITION_DETAIL', exhibitionId, edit, isNew });
  const navigateToMovieDetail = (movieId: string, edit?: boolean, isNew?: boolean) => setNav({ path: 'MOVIE_DETAIL', movieId, edit, isNew, from: 'CONTENT' });
  const navigateToDramaDetail = (dramaId: string) => setNav({path:'DRAMA_DETAIL', dramaId, returnTo:nav});
  const addNewDrama = () => {
    const dramaDraft = newDrama();
    setContentActiveTab('dramas');
    setNav({path:'DRAMA_DETAIL',dramaId:dramaDraft.id,dramaDraft,edit:true,isNew:true,returnTo:{path:'CONTENT'}});
  };
  const updateDrama = (id:string, patch:Partial<Drama>) => setDramas(prev=>prev.map(d=>d.id===id?normalizeDrama({...d,...patch,updatedAt:new Date().toISOString()}):d));
  const navigateToActorDetail = (actorId: string) => setNav({ path: 'ACTOR_DETAIL', actorId, from: 'CONTENT' });
  const navigateToAnimeDetail = (animeId: string, edit?: boolean, isNew?: boolean) => setNav({ path: 'ANIME_DETAIL', animeId: animeId, edit, isNew, from: 'CONTENT' });
  const navigateToGachaDetail = (gachaId: string, edit?: boolean, isNew?: boolean) => setNav({ path: 'GACHA_DETAIL', gachaId, edit, isNew, from: 'CONTENT' });
  const navigateToTagManagement = () => setNav({ path: 'TAG_MANAGEMENT' });
  const navigateToNotificationSettings = () => setNav({ path: 'NOTIFICATION_SETTINGS' });

  const normalizeActorName = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();

  const followActorByName = (name: string) => {
    const actorName = name.trim();
    if (!actorName) return;
    const nowIso = new Date().toISOString();
    setActors(prev => {
      const idx = prev.findIndex(a => normalizeActorName(a.name) === normalizeActorName(actorName));
      if (idx >= 0) {
        return prev.map((a, i) => i === idx ? { ...a, name: a.name || actorName, isFollowed: true, updatedAt: nowIso } : a);
      }
      return [...prev, { id: Math.random().toString(36).substr(2, 9), name: actorName, avatar: '', isFollowed: true, createdAt: nowIso, updatedAt: nowIso }];
    });
  };

  const updateActor = (updated: Actor) => {
    const oldActor = actors.find(a => a.id === updated.id);
    const normalized = normalizeActorData({ ...updated, updatedAt: new Date().toISOString() });
    setActors(prev => prev.map(a => a.id === updated.id ? normalized : a));
    if (oldActor && normalizeActorName(oldActor.name) !== normalizeActorName(normalized.name)) {
      setDramas(prev => prev.map(d => ({ ...d, cast: d.cast.map(c => normalizeActorName(c.name) === normalizeActorName(oldActor.name) ? { ...c, name: normalized.name } : c) })));
      setMovies(prev => prev.map(movie => ({
        ...movie,
        actors: (movie.actors || []).map(name => normalizeActorName(name) === normalizeActorName(oldActor.name) ? normalized.name : name),
        updatedAt: new Date().toISOString(),
      })));
    }
  };

  const unfollowActor = (actorId: string) => {
    setActors(prev => prev.map(a => a.id === actorId ? { ...a, isFollowed: false, updatedAt: new Date().toISOString() } : a));
    setContentActiveTab('actors');
    setNav({ path: 'CONTENT' });
  };

  const addNewExhibition = () => {
    const newEx: Exhibition = {
      id: Math.random().toString(36).substr(2, 9),
      title: '新規展覧',
      startDate: dayjs().format('YYYY-MM-DD'),
      endDate: dayjs().add(1, 'month').format('YYYY-MM-DD'),
      status: 'NONE',
      ticketSalesStatus: 'none',
      hasAdvanceTicket: false,
      advanceSaleAt: '',
      advanceTicketPurchased: false,
      holidaySameAsWeekday: true,
      holidayPriceSameAsWeekday: true,
      needsReservation: false,
      imageIds: []
    };
    setExhibitions(prev => [...prev, newEx]);
    navigateToExhibitionDetail(newEx.id, true, true);
  };

  const addNewMovie = () => {
    const nowIso = new Date().toISOString();
    const newMovie: Movie = {
      id: Math.random().toString(36).substr(2, 9),
      title: '新規映画',
      posterUrl: '',
      theaterName: '',
      screenName: '',
      seat: '',
      releaseDate: dayjs().format('YYYY-MM-DD'),
      watchDate: '',
      startTime: '',
      endTime: '',
      memo: '',
      actors: [''],
      directors: [''],
      price: undefined,
      type: '映画',
      ticketType: '通常',
      status: '未上映',
      websiteUrl: '',
      region: 'その他',
      relatedAnimeId: '',
      animeRelationType: undefined,
      music: [],
      lotteryName: '',
      lotteryUrl: '',
      lotteryResultAt: '',
      lotteryPrice: undefined,
      lotteryResult: null,
      lotteryHistory: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setMovies(prev => [...prev, newMovie]);
    setContentActiveTab('movies');
    navigateToMovieDetail(newMovie.id, true, true);
  };

  const addNewAnime = () => {
    const nowIso = new Date().toISOString();
    const newAnime: Anime = {
      id: Math.random().toString(36).substr(2, 9),
      title: '新規アニメ',
      posterUrl: '',
      startDate: '',
      endDate: '',
      studio: '',
      director: '',
      originalType: undefined,
      originalTitle: '',
      openingSongs: [],
      endingSongs: [],
      genres: [],
      summary: '',
      rating: undefined,
      status: '放送前',
      review: '',
      totalEpisodes: undefined,
      broadcastWeekday: '',
      broadcastTime: '',
      // シーズンは必要になった時だけ追加する。
      // 単独作品では総ステータスを手動管理し、不要な「第1期」カードを作らない。
      seasons: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setAnimes(prev => [...prev, newAnime]);
    setContentActiveTab('animes');
    navigateToAnimeDetail(newAnime.id, true, true);
  };

  const addNewGacha = () => {
    const nowIso = new Date().toISOString();
    const newGacha: Gacha = {
      id: Math.random().toString(36).substr(2, 9),
      name: '新規ガチャ',
      posterUrl: '',
      kind: 'ガチャ',
      releaseDate: dayjs().format('YYYY-MM-DD'),
      drawDateTime: '',
      drawCount: undefined,
      drawPlace: '',
      pricePerDraw: undefined,
      otherCosts: undefined,
      status: '抽選予定',
      prizes: [],
      memo: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setGachas(prev => [...prev, newGacha]);
    setContentActiveTab('gachas');
    navigateToGachaDetail(newGacha.id, true, true);
  };

  const addTagToMasters = (key: keyof TagMasters, value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    if ((tagMasters[key] || []).includes(trimmed)) return;
    setTagMasters(prev => ({
      ...normalizeTagMasters(prev),
      [key]: [...(prev[key] || []), trimmed],
    }));
  };

  const upsertArtist = (updated: Artist) => {
    setArtists(prev => {
      const exists = prev.some(a => a.id === updated.id);
      return exists ? prev.map(a => a.id === updated.id ? updated : a) : [...prev, updated];
    });
    if (nav.returnTo) setNav(nav.returnTo); else navigateToArtistDetail(updated.id, nav.from);
  };

  const updateConcert = (artistId: string, tourId: string, concertId: string, updates: Partial<Concert>) => {
    setArtists(prev => (prev || []).map(a => {
      if (a.id !== artistId) return a;
      return {
        ...a,
        tours: (a.tours || []).map(t => {
          if (t.id !== tourId) return t;
          return { ...t, concerts: (t.concerts || []).map(c => c.id === concertId ? { ...c, ...updates } : c) };
        })
      };
    }));
  };

  const applyConcertRound = (artistId: string, tourId: string, round: ConcertLotteryRound, concertIds: string[]) => {
    setArtists(prev => prev.map(a => a.id !== artistId ? a : {
      ...a, tours: a.tours.map(t => t.id !== tourId ? t : applyLotteryRound(t, round, concertIds, '抽選中')),
    }));
  };

  const upsertTour = (artistId: string, updatedTour: Tour) => {
    setArtists(prev => (prev || []).map(artist => {
      if (artist.id !== artistId) return artist;
      const tourExists = (artist.tours || []).some(t => t.id === updatedTour.id);
      return {
        ...artist,
        tours: tourExists ? (artist.tours || []).map(t => t.id === updatedTour.id ? updatedTour : t) : [...(artist.tours || []), updatedTour]
      };
    }));
    if (nav.returnTo) setNav(nav.returnTo); else navigateToArtistDetail(artistId, nav.from);
  };

  const handlePlusClick = useCallback(() => {
    if (nav.path === 'HOME') {
      // 在首页弹出选择器
      setIsHomeAddMenuOpen(true);
      return;
    }
    if (nav.path !== 'CONTENT') return;
    if (contentActiveTab === 'artists') {
      navigateToArtistEditor();
    } else if (contentActiveTab === 'concerts') {
      setIsArtistPickerOpen(true);
    } else if (contentActiveTab === 'exhibitions') {
      addNewExhibition();
    } else if (contentActiveTab === 'movies' || contentActiveTab === 'actors') {
      addNewMovie();
    } else if (contentActiveTab === 'dramas') {
      addNewDrama();
    } else if (contentActiveTab === 'animes') {
      addNewAnime();
    } else if (contentActiveTab === 'gachas') {
      addNewGacha();
    }
  }, [nav.path, contentActiveTab]);

  const renderPage = () => {
    switch (nav.path) {
      case 'HOME':
        return (
          <HomePage
            dramas={dramas}
            artists={artists}
            exhibitions={exhibitions}
            movies={movies}
            animes={animes}
            gachas={gachas}
            onNavigateToMusic={() => {
              setNav({ path: 'CONTENT' });
              setContentActiveTab('artists');
            }}
            onNavigateToExhibitions={() => {
              setNav({ path: 'CONTENT' });
              setContentActiveTab('exhibitions');
            }}
            onNavigateToMovies={() => {
              if(nav.returnTo?.path==='VIDEO_RANKING')setNav(nav.returnTo);
              else {setNav({ path: 'CONTENT' });setContentActiveTab('movies');}
            }}
            onNavigateToDramas={() => {
              setNav({ path: 'CONTENT' });
              setContentActiveTab('dramas');
            }}
            onNavigateToAnime={() => {
              setNav({ path: 'CONTENT' });
              setContentActiveTab('animes');
            }}
            onNavigateToGacha={() => {
              setNav({ path: 'CONTENT' });
              setContentActiveTab('gachas');
            }}
            onOpenConcert={(aid, tid, cid) => navigateToConcertHome(aid, tid, cid, 'HOME')}
            onOpenExhibition={(id) => navigateToExhibitionDetail(id)}
            onOpenDrama={navigateToDramaDetail}
            onOpenMovie={(id) => navigateToMovieDetail(id)}
            onOpenAnime={(id) => navigateToAnimeDetail(id)}
            onExport={handleExportAll}
            onImport={handleImportAll}
            onNavigateToTagManagement={navigateToTagManagement}
            onNavigateToNotificationSettings={navigateToNotificationSettings}
          />
        );
      case 'CONTENT':
        return (
          <ContentPage
            dramas={dramas}
            activeTab={contentActiveTab}
            onTabChange={setContentActiveTab}
            movieStatusFilter={movieStatusFilter}
            onMovieStatusFilterChange={setMovieStatusFilter}
            animeStatusFilter={animeStatusFilter}
            onAnimeStatusFilterChange={setAnimeStatusFilter}
            dramaStatusFilter={dramaStatusFilter}
            onDramaStatusFilterChange={setDramaStatusFilter}
            attendanceFilters={attendanceFilters}
            onAttendanceFiltersChange={setAttendanceFilters}
            venues={concertVenues}
            onMergeVenue={mergeConcertVenue}
            artists={artists}
            onOpenArtist={(id) => contentActiveTab === 'attendance' ? setNav({ path: 'ARTIST_DETAIL', artistId: id, returnTo: { path: 'CONTENT' } }) : navigateToArtistDetail(id, 'CONTENT')}
            onOpenArtistEditor={() => navigateToArtistEditor()}
            onRefreshAll={handleRefreshAll}
            onImportData={handleImportAll}
            artistSortMode={artistSortMode}
            onSetArtistSort={setArtistSortMode}
            onUpdateOrder={(newList) => setArtists(newList.map((a, i) => ({ ...a, order: i })))}
            onOpenConcert={(aid, tid, cid) => contentActiveTab === 'attendance' ? setNav({ path: 'CONCERT_HOME', artistId: aid, tourId: tid, concertId: cid, returnTo: { path: 'CONTENT' } }) : navigateToConcertHome(aid, tid, cid, 'CONTENT')}
            onCreateConcert={() => setIsArtistPickerOpen(true)}
            onUpdateConcert={updateConcert}
            concertSortMode={concertSortMode}
            onSetSort={setConcertSortMode}
            isArtistMenuOpen={isArtistMenuOpen}
            onArtistMenuClose={() => setIsArtistMenuOpen(false)}
            isConcertMenuOpen={isConcertMenuOpen}
            onConcertMenuClose={() => setIsConcertMenuOpen(false)}
            exhibitions={exhibitions}
            onUpdateExhibitions={setExhibitions}
            onOpenExhibitionDetail={navigateToExhibitionDetail}
            isExhibitionMenuOpen={isExhibitionMenuOpen}
            onExhibitionMenuClose={() => setIsExhibitionMenuOpen(false)}
            onAddNewExhibition={addNewExhibition}
            movies={movies}
            actors={actors}
            onOpenActorDetail={navigateToActorDetail}
            onOpenMovieDetail={navigateToMovieDetail}
            onAddNewMovie={addNewMovie}
            onOpenDramaDetail={navigateToDramaDetail}
            onOpenRanking={(rankingKind, rankingRegion) => setNav({path:"VIDEO_RANKING", rankingKind, rankingRegion})}
            onUpdateMovies={setMovies}
            animes={animes}
            onOpenAnimeDetail={navigateToAnimeDetail}
            onAddNewAnime={addNewAnime}
            gachas={gachas}
            onOpenGachaDetail={navigateToGachaDetail}
            onAddNewGacha={addNewGacha}
            onExport={handleExportAll}
            onImport={handleImportAll}
          />
        );
      case 'STATUS':
        return (
          <StatusPage
            dramas={dramas}
            artists={artists}
            exhibitions={exhibitions}
            movies={movies}
            animes={animes}
            onOpenConcert={(aid, tid, cid) => navigateToConcertHome(aid, tid, cid, 'STATUS')}
            onOpenArtist={(id) => navigateToArtistDetail(id, 'STATUS')}
            onOpenConcertEditor={(aid, tid) => navigateToConcertEditor(aid, tid)}
            onUpdateConcert={updateConcert}
            onApplyConcertRound={applyConcertRound}
            onOpenExhibitionDetail={navigateToExhibitionDetail}
            onUpdateExhibitionStatus={(id, updates) => {
              setExhibitions(prev => prev.map(e => e.id === id ? { ...e, ...updates } : e));
            }}
            onOpenMovieDetail={navigateToMovieDetail}
            onOpenDramaDetail={navigateToDramaDetail}
            onUpdateDramaStatus={updateDrama}
            onUpdateMovieStatus={(id, updates) => {
              setMovies(prev => prev.map(m => m.id === id ? normalizeMovieData({ ...m, ...updates, updatedAt: new Date().toISOString() }) : m));
            }}
            onOpenAnimeDetail={navigateToAnimeDetail}
            onUpdateAnimeStatus={(id, updates) => {
              setAnimes(prev => prev.map(a => a.id === id ? normalizeAnimeData({ ...a, ...updates, updatedAt: new Date().toISOString() }) : a));
            }}
            onExport={handleExportAll}
            onImport={handleImportAll}
          />
        );
      case 'EXHIBITION_DETAIL': {
        const exhibition = exhibitions.find(e => e.id === nav.exhibitionId);
        if (!exhibition) return null;
        return (
          <ExhibitionDetailPage
            exhibition={exhibition}
            allExhibitions={exhibitions}
            onUpdateExhibition={(updated) => {
              setExhibitions(prev => prev.map(e => e.id === updated.id ? updated : e));
            }}
            onDeleteExhibition={(id) => {
              setExhibitions(prev => prev.filter(e => e.id !== id));
              navigateToExhibitionList();
            }}
            onBack={navigateToExhibitionList}
            initialEditMode={nav.edit}
            initialIsNew={nav.isNew}
            exhibitionVenues={tagMasters.exhibitionVenues}
            onAddExhibitionVenue={(v) => addTagToMasters('exhibitionVenues', v)}
          />
        );
      }

      case 'MOVIE_DETAIL': {
        const movie = movies.find(m => m.id === nav.movieId);
        if (!movie) return null;
        return (
          <MovieDetailPage
            movie={movie}
            actors={actors}
            animes={animes}
            onOpenAnimeDetail={(animeId) => setNav({ path: 'ANIME_DETAIL', animeId, from: 'MOVIE_DETAIL', movieId: movie.id, returnTo: nav })}
            onFollowActor={followActorByName}
            onOpenActorDetail={navigateToActorDetail}
            onUpdateMovie={(updated) => {
              setMovies(prev => prev.map(m => m.id === updated.id ? normalizeMovieData(updated) : m));
            }}
            onDeleteMovie={(id) => {
              setMovies(prev => prev.filter(m => m.id !== id));
              setDramas(prev=>prev.map(d=>({...d,relations:d.relations.filter(r=>!(r.kind==='movie'&&r.id===id))})));
              if (nav.returnTo?.path === 'VIDEO_RANKING') setNav(nav.returnTo);
              else { setNav({ path: 'CONTENT' }); setContentActiveTab('movies'); }
            }}
            onBack={() => {
              if (nav.returnTo) setNav(nav.returnTo);
              else if (nav.from === 'ACTOR_DETAIL' && nav.fromActorId) setNav({ path: 'ACTOR_DETAIL', actorId: nav.fromActorId });
              else if (nav.from === 'ANIME_DETAIL' && nav.animeId) setNav({ path: 'ANIME_DETAIL', animeId: nav.animeId });
              else { setNav({ path: 'CONTENT' }); setContentActiveTab('movies'); }
            }}
            initialEditMode={!!nav.edit}
            initialIsNew={!!nav.isNew}
            cinemas={tagMasters.cinemas}
            movieGenres={tagMasters.movieGenres}
            onAddCinema={(v) => addTagToMasters('cinemas', v)}
            onAddMovieGenre={(v) => addTagToMasters('movieGenres', v)}
          />
        );
      }

      case 'DRAMA_DETAIL': {
        const drama = dramas.find(d=>d.id===nav.dramaId) || nav.dramaDraft;
        if (!drama) return null;
        const back=()=>{if(nav.returnTo)setNav(nav.returnTo);else{setContentActiveTab('dramas');setNav({path:'CONTENT'});}};
        return <DramaDetailPage key={drama.id} drama={drama} initialEdit={!!nav.edit} isNew={!!nav.isNew} actors={actors} movies={movies} dramas={dramas} animes={animes}
          onBack={back} onSave={d=>{setDramas(prev=>prev.some(x=>x.id===d.id)?prev.map(x=>x.id===d.id?d:x):[...prev,d]);setNav(prev=>({...prev,isNew:false,dramaDraft:undefined,edit:false}));}}
          onDelete={()=>{setDramas(prev=>prev.filter(d=>d.id!==drama.id).map(d=>({...d,relations:d.relations.filter(r=>!(r.kind==='drama'&&r.id===drama.id))})));back();}}
          onFollow={followActorByName} onActor={actorId=>setNav({path:'ACTOR_DETAIL',actorId,returnTo:nav})}
          onWork={(kind,id)=>setNav(kind==='movie'?{path:'MOVIE_DETAIL',movieId:id,returnTo:nav}:kind==='anime'?{path:'ANIME_DETAIL',animeId:id,returnTo:nav}:{path:'DRAMA_DETAIL',dramaId:id,returnTo:nav})}/>;
      }
      case 'VIDEO_RANKING': {
        const kind = nav.rankingKind || 'movies';
        const items = kind === 'movies'
          ? movies.filter(isWatchedMovie)
          : kind === 'dramas'
            ? dramas.filter(isWatchedDrama)
            : animes.filter(isWatchedAnime).map(anime => ({ ...anime, posterUrl: getLatestSeasonPosterUrl(anime) }));
        const regionItems = items.filter(item =>
          !nav.rankingRegion || kind === 'animes' || ((item as Movie | Drama).region || '其他') === nav.rankingRegion,
        );
        return (
          <VideoRankingPage
            key={kind}
            kind={kind}
            region={nav.rankingRegion}
            items={regionItems}
            ids={videoRankings[kind]}
            onRank={ids => setRankingState(prev => {
              if (!nav.rankingRegion || kind === 'animes') return { ...prev, [kind]: ids };
              const selected = new Set(ids);
              return { ...prev, [kind]: [...ids, ...videoRankings[kind].filter(id => !selected.has(id))] };
            })}
            onBack={() => {
              setContentActiveTab(kind === 'animes' ? 'animeSummary' : 'videoSummary');
              setNav({path: 'CONTENT'});
            }}
            onOpen={id => setNav(
              kind === 'movies' ? {path: 'MOVIE_DETAIL', movieId: id, returnTo: nav}
                : kind === 'dramas' ? {path: 'DRAMA_DETAIL', dramaId: id, returnTo: nav}
                : {path: 'ANIME_DETAIL', animeId: id, returnTo: nav}
            )}
          />
        );
      }
      case 'ACTOR_DETAIL': {
        const actor = actors.find(a => a.id === nav.actorId);
        if (!actor) return null;
        return (
          <ActorDetailPage
            dramas={dramas}
            actor={actor}
            movies={movies}
            onBack={() => { if(nav.returnTo) setNav(nav.returnTo); else {setContentActiveTab('actors'); setNav({ path: 'CONTENT' });} }}
            onOpenDramaDetail={navigateToDramaDetail}
            onOpenMovieDetail={(movieId) => setNav({ path: 'MOVIE_DETAIL', movieId, from: 'ACTOR_DETAIL', fromActorId: actor.id, returnTo:nav })}
            onUpdateActor={updateActor}
            onUnfollowActor={unfollowActor}
          />
        );
      }

      case 'ANIME_DETAIL': {
        const anime = animes.find(a => a.id === nav.animeId);
        if (!anime) return null;
        return (
          <AnimeDetailPage
            anime={anime}
            movies={movies}
            onOpenMovieDetail={(movieId) => setNav({ path: 'MOVIE_DETAIL', movieId, from: 'ANIME_DETAIL', animeId: anime.id, returnTo: nav })}
            availableGenres={tagMasters.animeGenres}
            availableStudios={tagMasters.animeStudios}
            availableExtraFields={availableAnimeExtraFields}
            onUpdateAnime={(updated) => {
              setAnimes(prev => prev.map(a => a.id === updated.id ? normalizeAnimeData(updated) : a));
            }}
            onDeleteAnime={(id) => {
              setAnimes(prev => prev.filter(a => a.id !== id));
              setDramas(prev=>prev.map(d=>({...d,relations:d.relations.filter(r=>!(r.kind==='anime'&&r.id===id))})));
              setMovies(prev => prev.map(movie => movie.relatedAnimeId === id
                ? normalizeMovieData({ ...movie, relatedAnimeId: '', animeRelationType: undefined, updatedAt: new Date().toISOString() })
                : movie));
              if (nav.returnTo?.path === 'VIDEO_RANKING') setNav(nav.returnTo);
              else { setNav({ path: 'CONTENT' }); setContentActiveTab('animes'); }
            }}
            onBack={() => {
              if (nav.returnTo) setNav(nav.returnTo);
              else if (nav.from === 'MOVIE_DETAIL' && nav.movieId) setNav({ path: 'MOVIE_DETAIL', movieId: nav.movieId });
              else {
                setNav({ path: 'CONTENT' });
                setContentActiveTab('animes');
              }
            }}
            initialEditMode={!!nav.edit}
            initialIsNew={!!nav.isNew}
            onAddAnimeGenre={(v) => addTagToMasters('animeGenres', v)}
            onAddAnimeStudio={(v) => addTagToMasters('animeStudios', v)}
          />
        );
      }

      case 'GACHA_DETAIL': {
        const gacha = gachas.find(g => g.id === nav.gachaId);
        if (!gacha) return null;
        return (
          <GachaDetailPage
            gacha={gacha}
            onUpdateGacha={(updated) => {
              const normalized = normalizeGachaData({ ...updated, status: deriveGachaStatus(updated), updatedAt: new Date().toISOString() });
              setGachas(prev => prev.map(g => g.id === normalized.id ? normalized : g));
            }}
            onDeleteGacha={(id) => {
              setGachas(prev => prev.filter(g => g.id !== id));
              setNav({ path: 'CONTENT' });
              setContentActiveTab('gachas');
            }}
            onBack={() => {
              setNav({ path: 'CONTENT' });
              setContentActiveTab('gachas');
            }}
            initialEditMode={!!nav.edit}
            initialIsNew={!!nav.isNew}
          />
        );
      }

      case 'TAG_MANAGEMENT':
        return (
          <TagManagementPage
            tagMasters={tagMasters}
            onUpdateTagMasters={setTagMasters}
            artists={artists}
            exhibitions={exhibitions}
            movies={movies}
            animes={animes}
            onUpdateArtists={setArtists}
            onUpdateExhibitions={setExhibitions}
            onUpdateMovies={setMovies}
            onUpdateAnimes={setAnimes}
            onBack={() => setNav({ path: 'HOME' })}
          />
        );

      case 'NOTIFICATION_SETTINGS':
        return (
          <NotificationSettingsPage
            dramas={dramas}
            onBack={() => setNav({ path: 'HOME' })}
            artists={artists}
            movies={movies}
            exhibitions={exhibitions}
          />
        );

      case 'CALENDAR':
        return (
          <CalendarPage
            dramas={dramas}
            artists={artists}
            exhibitions={exhibitions}
            movies={movies}
            animes={animes}
            gachas={gachas}
            onOpenArtist={(id) => navigateToArtistDetail(id, 'CALENDAR')}
            onOpenConcert={(aid, tid, cid) => navigateToConcertHome(aid, tid, cid, 'CALENDAR')}
            onOpenExhibition={(id) => navigateToExhibitionDetail(id)}
            onOpenDrama={navigateToDramaDetail}
            onOpenMovie={(id) => navigateToMovieDetail(id)}
            onOpenAnime={(id) => navigateToAnimeDetail(id)}
            onOpenGacha={(id) => navigateToGachaDetail(id)}
            onRefreshAll={handleRefreshAll}
            isMenuOpenExternally={isCalendarMenuOpen}
            onMenuClose={() => setIsCalendarMenuOpen(false)}
          />
        );
      case 'ARTIST_DETAIL': {
        const artist = artists.find(a => a.id === nav.artistId);
        if (!artist) return null;
        return (
          <ArtistDetailPage
            artistId={nav.artistId!}
            artist={artist}
            settings={displaySettings}
            onOpenAttendance={() => {
              setAttendanceFilters({ ...EMPTY_ATTENDANCE_FILTERS, artistId: artist.id });
              setContentActiveTab('attendance');
              setNav({ path: 'CONTENT' });
              runAutoAdvance();
            }}
            onOpenArtistEditor={navigateToArtistEditor}
            onOpenConcertEditor={navigateToConcertEditor}
            onOpenConcertHome={(aid, tid, cid) => nav.returnTo ? setNav({ path: 'CONCERT_HOME', artistId: aid, tourId: tid, concertId: cid, returnTo: nav }) : navigateToConcertHome(aid, tid, cid, nav.from)}
            onChangeSettings={s => setDisplaySettings(p => ({...p, ...s}))}
            onBack={() => {
              if (nav.returnTo) setNav(nav.returnTo);
              else if (nav.from === 'CALENDAR') setNav({ path: 'CALENDAR' });
              else if (nav.from === 'STATUS') setNav({ path: 'STATUS' });
              else if (nav.from === 'CONCERT_LIST' || nav.from === 'CONTENT') { setContentActiveTab('concerts'); setNav({ path: 'CONTENT' }); }
              else navigateToArtistList();
            }}
          />
        );
      }
      case 'CONCERT_HOME': {
        const artist = artists.find(a => a.id === nav.artistId);
        const tour = artist?.tours.find(t => t.id === nav.tourId);
        const concert = tour?.concerts.find(c => c.id === nav.concertId);
        if (!artist || !tour || !concert) return null;
        return (
          <ConcertHomePage
            artistId={artist.id}
            concertId={concert.id}
            artist={artist}
            tour={tour}
            concert={concert}
            onBack={() => {
              if (nav.returnTo) setNav(nav.returnTo);
              else if (nav.from === 'CALENDAR') setNav({ path: 'CALENDAR' });
              else if (nav.from === 'STATUS') setNav({ path: 'STATUS' });
              else { setContentActiveTab('concerts'); setNav({ path: 'CONTENT' }); }
            }}
            onOpenArtistDetail={(aid) => nav.returnTo?.path === 'ARTIST_DETAIL' && nav.returnTo.artistId === aid ? setNav(nav.returnTo) : nav.returnTo?.path === 'CONTENT' && contentActiveTab === 'attendance' ? setNav({ path: 'ARTIST_DETAIL', artistId: aid, returnTo: nav }) : navigateToArtistDetail(aid, 'CONCERT_LIST')}
            onOpenConcertEditor={navigateToConcertEditor}
            onUpdateSetlist={items => updateConcert(artist.id, tour.id, concert.id, { setlist: items })}
            onUpdateConcertAlbum={(aid, tid, cid, imgs) => updateConcert(aid, tid, cid, { imageIds: imgs })}
          />
        );
      }
      case 'ARTIST_EDITOR': return (
        <ArtistEditorPage
          artistId={nav.artistId}
          artist={artists.find(a => a.id === nav.artistId)}
          onSave={upsertArtist}
          onCancel={() => nav.returnTo ? setNav(nav.returnTo) : nav.artistId ? navigateToArtistDetail(nav.artistId, nav.from) : navigateToArtistList()}
          onDeleteArtist={id => {
            const name = artists.find(a => a.id === id)?.name;
            setArtists(p => p.filter(a => a.id !== id));
            setMovies(p => p.map(m => ({ ...m, music: unlinkArtistMusic(m.music, id, name) })));
            setDramas(p => p.map(d => ({...d,music:unlinkArtistMusic(d.music,id,name)||[]})));
            setAnimes(p => p.map(a => ({ ...a, openingSongs: unlinkArtistMusic(a.openingSongs, id, name), endingSongs: unlinkArtistMusic(a.endingSongs, id, name), seasons: a.seasons?.map(season => ({ ...season, openingSongs: unlinkArtistMusic(season.openingSongs, id, name), endingSongs: unlinkArtistMusic(season.endingSongs, id, name) })) })));
            navigateToArtistList();
          }}
        />
      );
      case 'CONCERT_EDITOR': {
        const artist = artists.find(a => a.id === nav.artistId);
        if (!artist) return null;
        return (
          <ConcertEditorPage
            artistId={artist.id}
            tourId={nav.tourId}
            tour={artist.tours.find(t => t.id === nav.tourId)}
            allArtists={artists}
            onSave={t => upsertTour(artist.id, t)}
            onCancel={() => nav.returnTo ? setNav(nav.returnTo) : navigateToArtistDetail(artist.id, nav.from)}
            onDeleteTour={(aid, tid) => { setArtists(p => p.map(a => a.id !== aid ? a : { ...a, tours: a.tours.filter(tour => tour.id !== tid) })); if (nav.returnTo) setNav(nav.returnTo); else navigateToArtistDetail(aid, nav.from); }}
            venues={concertVenues}
            onAddVenue={(v) => addTagToMasters('venues', v)}
          />
        );
      }
      default: return null;
    }
  };

  return (
    <div className="app-root">
      <Layout
        currentPath={nav.path}
        onNavigate={p => setNav({ path: p })}
        onPlusClick={nav.path === 'HOME' || (nav.path === 'CONTENT' && !['attendance','videoSummary','animeSummary'].includes(contentActiveTab)) ? handlePlusClick : undefined}
        hasConcertAlert={hasGlobalConcertAlert}
      >
        <MusicContext.Provider value={{
          artists, movies, dramas, animes,
          openArtist: artistId => setNav({ path: 'ARTIST_DETAIL', artistId, returnTo: nav }),
          openWork: (kind, id) => setNav(kind === '映画' ? { path: 'MOVIE_DETAIL', movieId: id, returnTo: nav } : kind === 'ドラマ' ? {path:'DRAMA_DETAIL',dramaId:id,returnTo:nav} : { path: 'ANIME_DETAIL', animeId: id, returnTo: nav }),
          toggleFavorite: (artistId, title) => setArtists(prev => prev.map(a => a.id === artistId ? { ...a, favoriteSongs: toggleFavorite(a.favoriteSongs || [], title) } : a)),
          saveFavorites: (artistId, items) => setArtists(prev => prev.map(a => a.id === artistId ? { ...a, favoriteSongs: uniqueSongs(items) } : a)),
        }}>
          {renderPage()}
        </MusicContext.Provider>
      </Layout>
      {isArtistPickerOpen && (
        <div style={overlayStyle}>
          <div style={backdropStyle} onClick={() => setIsArtistPickerOpen(false)} />
          <GlassCard padding="24px" style={pickerCardStyle}>
            <h3 style={{ fontSize: 18, fontWeight: 900, marginBottom: 16 }}>アーティストを選択</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 300, overflowY: 'auto' }}>
              {artists.map(a => (
                <MenuButton
                  key={a.id}
                  label={a.name}
                  onClick={() => { navigateToConcertEditor(a.id); setIsArtistPickerOpen(false); }}
                />
              ))}
            </div>
            <MenuButton label="閉じる" onClick={() => setIsArtistPickerOpen(false)} style={{ marginTop: 16 }} />
          </GlassCard>
        </div>
      )}
      {isHomeAddMenuOpen && (
        <div style={overlayStyle}>
          <div style={backdropStyle} onClick={() => setIsHomeAddMenuOpen(false)} />
          <GlassCard padding="24px" style={pickerCardStyle}>
            <h3 style={{ fontSize: 18, fontWeight: 900, marginBottom: 16 }}>追加する内容</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <MenuButton
                label="アーティスト（音楽）"
                onClick={() => { navigateToArtistEditor(); setIsHomeAddMenuOpen(false); }}
              />
              <MenuButton
                label="展覧"
                onClick={() => { addNewExhibition(); setIsHomeAddMenuOpen(false); }}
              />
              <MenuButton
                label="映画"
                onClick={() => { addNewMovie(); setIsHomeAddMenuOpen(false); }}
              />
              <MenuButton label="ドラマ" onClick={() => { addNewDrama(); setIsHomeAddMenuOpen(false); }} />
              <MenuButton
                label="アニメ"
                onClick={() => { addNewAnime(); setIsHomeAddMenuOpen(false); }}
              />
              <MenuButton
                label="ガチャ"
                onClick={() => { addNewGacha(); setIsHomeAddMenuOpen(false); }}
              />
            </div>
            <MenuButton label="閉じる" onClick={() => setIsHomeAddMenuOpen(false)} style={{ marginTop: 16 }} />
          </GlassCard>
        </div>
      )}
    </div>
  );
}

const overlayStyle: React.CSSProperties = { position: 'fixed', inset: 0, zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' };
const backdropStyle: React.CSSProperties = { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(8px)' };
const pickerCardStyle: React.CSSProperties = { width: '100%', maxWidth: '360px', position: 'relative' };
