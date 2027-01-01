import { compareAnnouncementDates } from '@/domain/partialDate';
import React, { useMemo, useRef, useState } from 'react';
import { Movie, MovieStatus } from '@/domain/types';
import { PageShell } from '@/components/common/PageShell';
import { GlassCard } from '@/components/common/GlassCard';
import { theme } from '@/components/common/theme';
import { MovieCard } from '@/components/MovieCard';

interface MoviesPageProps {
  movies: Movie[];
  onOpenDetail: (id: string) => void;
  onExport: () => void;
  onImport: (data: any) => void;
  isMenuOpenExternally?: boolean;
  onMenuClose?: () => void;
  hideHeader?: boolean;
  menuOnly?: boolean;
  selectedStatuses?: MovieStatus[];
  onSelectedStatusesChange?: (statuses: MovieStatus[] | undefined) => void;
}

type MovieSortKey = 'status_time' | 'date_asc' | 'date_desc' | 'title';

const MOVIE_STATUSES: MovieStatus[] = ['未上映', '発売前', '抽選中', '上映中', '鑑賞予定', '鑑賞済み', '見送り', '上映終了'];


export const MoviesPage: React.FC<MoviesPageProps> = ({ movies, onOpenDetail, onExport, onImport, isMenuOpenExternally, onMenuClose, hideHeader = false, menuOnly = false, selectedStatuses, onSelectedStatusesChange }) => {
  const [sortKey, setSortKey] = useState<MovieSortKey>('status_time');
  const [internalSelectedStatuses, setInternalSelectedStatuses] = useState<MovieStatus[] | undefined>(undefined);
  const [internalMenuOpen, setInternalMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isMenuOpen = isMenuOpenExternally ?? internalMenuOpen;
  const currentSelectedStatuses = onSelectedStatusesChange ? selectedStatuses : internalSelectedStatuses;
  const updateSelectedStatuses = (next: MovieStatus[] | undefined) => {
    if (onSelectedStatusesChange) onSelectedStatusesChange(next);
    else setInternalSelectedStatuses(next);
  };
  const setIsMenuOpen = (value: boolean) => {
    if (onMenuClose && !value) onMenuClose();
    if (isMenuOpenExternally === undefined) setInternalMenuOpen(value);
  };

  const displayMovies = useMemo(() => {
    const allowed = new Set<MovieStatus>(currentSelectedStatuses && currentSelectedStatuses.length ? currentSelectedStatuses : MOVIE_STATUSES);
    const base = (movies || []).filter((movie) => allowed.has(movie.status));
    const getDate = (movie: Movie) => movie.releaseDate;
    const movieStatusOrder: Record<MovieStatus, number> = {
      発売前: 0,
      抽選中: 1,
      上映中: 2,
      鑑賞予定: 3,
      未上映: 4,
      鑑賞済み: 5,
      見送り: 6,
      上映終了: 7,
    };
    const getStatusTime = (movie: Movie) => {
      const source =
        movie.status === '発売前' ? movie.saleAt || movie.releaseDate :
        movie.status === '抽選中' ? movie.lotteryResultAt || movie.deadlineAt || movie.saleAt || movie.releaseDate :
        movie.status === '鑑賞予定' ? movie.watchDate || movie.releaseDate :
        movie.status === '鑑賞済み' ? movie.watchDate || movie.releaseDate :
        movie.status === '見送り' || movie.status === '上映終了' ? movie.updatedAt || movie.releaseDate :
        movie.releaseDate;
      return source;
    };
    return [...base].sort((a, b) => {
      if (sortKey === 'status_time') {
        const statusDiff = movieStatusOrder[a.status] - movieStatusOrder[b.status];
        if (statusDiff !== 0) return statusDiff;
        return compareAnnouncementDates(getStatusTime(a), getStatusTime(b));
      }
      if (sortKey === 'date_desc') return compareAnnouncementDates(getDate(a), getDate(b), true);
      if (sortKey === 'title') return (a.title || '').localeCompare(b.title || '');
      return compareAnnouncementDates(getDate(a), getDate(b));
    });
  }, [movies, sortKey, currentSelectedStatuses]);

  const toggleStatus = (status: MovieStatus) => {
    if (!currentSelectedStatuses || currentSelectedStatuses.length === 0) {
      updateSelectedStatuses([status]);
      return;
    }
    const next = currentSelectedStatuses.includes(status)
      ? currentSelectedStatuses.filter((item) => item !== status)
      : [...currentSelectedStatuses, status];
    updateSelectedStatuses(next.length ? next : undefined);
  };
  const selectAllStatuses = () => updateSelectedStatuses(undefined);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        onImport(JSON.parse(e.target?.result as string));
        setIsMenuOpen(false);
      } catch (err) {
        console.error('Import failed:', err);
        window.alert('ファイルの読み込みに失敗しました。');
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  const menuLayer = (
    <>
      <input ref={fileInputRef} type="file" accept=".json" style={{ display: 'none' }} onChange={handleFileChange} />
      {isMenuOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 120 }} onClick={() => setIsMenuOpen(false)}>
          <GlassCard style={{ position: 'fixed', top: 'calc(12px + env(safe-area-inset-top) + 52px)', left: 16, width: 300, maxWidth: 'calc(100vw - 32px)' }} onClick={(e: any) => e.stopPropagation()}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <section>
                <div style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary, marginBottom: 8 }}>並び替え</div>
                <MenuItem label="ステータス + 更新日時" active={sortKey === 'status_time'} onClick={() => setSortKey('status_time')} />
                <MenuItem label="公開日が近い順" active={sortKey === 'date_asc'} onClick={() => setSortKey('date_asc')} />
                <MenuItem label="公開日が遠い順" active={sortKey === 'date_desc'} onClick={() => setSortKey('date_desc')} />
                <MenuItem label="タイトル順" active={sortKey === 'title'} onClick={() => setSortKey('title')} />
              </section>
              <section style={{ borderTop: '0.5px solid rgba(0,0,0,0.1)', paddingTop: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary, marginBottom: 8 }}>ステータス絞り込み</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <SmallChip label="すべて" active={!currentSelectedStatuses || currentSelectedStatuses.length === 0} onClick={selectAllStatuses} />
                  {MOVIE_STATUSES.map((status) => (
                    <SmallChip key={status} label={status} active={!!currentSelectedStatuses?.includes(status)} onClick={() => toggleStatus(status)} />
                  ))}
                </div>
              </section>
              <section style={{ borderTop: '0.5px solid rgba(0,0,0,0.1)', paddingTop: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary, marginBottom: 8 }}>データ</div>
                <MenuItem label="データ書き出し" onClick={() => { onExport(); setIsMenuOpen(false); }} />
                <MenuItem label="データ読み込み" onClick={() => fileInputRef.current?.click()} />
              </section>
            </div>
          </GlassCard>
        </div>
      )}
    </>
  );

  if (menuOnly) return menuLayer;

  return (
    <MovieListLayout
      menu={menuLayer}
      hideHeader={hideHeader}
      empty={displayMovies.length === 0}
      emptyLabel="映画情報がありません。"
      header={
          <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 12 }}>
            <button onClick={() => setIsMenuOpen(!isMenuOpen)} style={{ width: 44, height: 44, borderRadius: 9999, border: '1px solid rgba(15,23,42,0.06)', background: 'rgba(255,255,255,0.72)', backdropFilter: 'blur(16px)', color: '#9CA3AF', boxShadow: '0 6px 18px rgba(15,23,42,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" /><line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" /></svg>
            </button>
          </div>
      }
    >
      {displayMovies.map((movie) => (
        <MovieCard key={movie.id} movie={movie} onClick={() => onOpenDetail(movie.id)} compact />
      ))}
    </MovieListLayout>
  );
};

// The original movie list layout, shared by movie and drama lists.
export const MovieListLayout: React.FC<{
  menu?: React.ReactNode;
  header?: React.ReactNode;
  hideHeader?: boolean;
  empty: boolean;
  emptyLabel: string;
  children: React.ReactNode;
}> = ({ menu, header, hideHeader = false, empty, emptyLabel, children }) => (
  <PageShell disablePadding>
    {menu}
    <div style={{ padding: hideHeader ? '0 0 140px' : '24px 16px 140px', marginTop: hideHeader ? 0 : 'calc(env(safe-area-inset-top) + 20px)' }}>
      {!hideHeader && header}
      {empty ? (
        <div style={{ padding: '120px 0', textAlign: 'center', color: '#9CA3AF', display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center' }}>
          <div style={{ fontSize: 48, opacity: 0.25 }}>🎬</div>
          <div style={{ fontWeight: 700 }}>{emptyLabel}</div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16 }}>
          {children}
        </div>
      )}
    </div>
  </PageShell>
);

const menuButtonBase: React.CSSProperties = {
  width: '100%', textAlign: 'left', padding: '10px 12px', borderRadius: 12, border: 'none', fontSize: 14, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s', background: 'transparent', color: theme.colors.text,
};
const MenuItem: React.FC<{ label: string; active?: boolean; onClick: () => void }> = ({ label, active = false, onClick }) => (
  <button onClick={onClick} style={{ ...menuButtonBase, background: active ? 'rgba(83, 190, 232, 0.10)' : 'transparent', color: active ? theme.colors.primary : theme.colors.text, fontWeight: active ? 800 : 600 }}>{label}</button>
);
const SmallChip: React.FC<{ label: string; active: boolean; onClick: () => void }> = ({ label, active, onClick }) => (
  <button onClick={onClick} style={{ border: 'none', cursor: 'pointer', padding: '6px 10px', fontSize: 12, fontWeight: 800, borderRadius: 999, background: active ? 'rgba(83, 190, 232, 0.16)' : 'rgba(0,0,0,0.04)', color: active ? theme.colors.primary : theme.colors.textSecondary, whiteSpace: 'nowrap' }}>{label}</button>
);
