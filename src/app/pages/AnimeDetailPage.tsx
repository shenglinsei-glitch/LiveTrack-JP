import { RelatedDramasSection } from '@/pages/drama/RelatedDramasSection';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Anime, Movie, Season } from '@/domain/types';
import { theme } from '@/components/common/theme';
import { Icons, IconButton } from '@/components/common/IconButton';
import { GlassCard } from '@/components/common/GlassCard';
import { Label, Value, SectionTitle } from '@/components/detail/DetailText';
import { DetailHeader, DetailChip, DetailLinkIconButton } from '@/components/detail/DetailHeader';
import { DetailPageLayout } from '@/components/detail/DetailPageLayout';
import {
  asArray,
  getAnimeStatusColor,
  formatDateWithWeek,
  openExternalUrl,
  deriveAnimeStatus,
  getBroadcastText,
  getSeasonDisplayTitle,
  normalizeAnimeDraft,
} from '@/utils/animeStatusHelpers';
import { Input, selectStyle, sectionCardStyle } from './anime-detail/AnimeSharedStyles';
import { AnimeOptionalDetailsEditor, AnimeScheduleFields, AnimeStatusField, compactButton } from './anime-detail/AnimeEditSections';
import type { ExtraFieldCandidate } from './anime-detail/AnimeEditSections';
import { AnimeSeasonEditor } from './anime-detail/AnimeSeasonEditor';
import { InfoItem, GenreChips, SongList, ExtraInfoItems } from './anime-detail/AnimeDisplayComponents';
import { DetailSection } from '@/components/detail/DetailSection';
import { AnimeSeasonCard } from './anime-detail/AnimeSeasonCard';
import { UnsavedChangesDialog } from '@/components/common/UnsavedChangesDialog';
import { RemoteImage } from '@/components/RemoteImage';
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard';

interface AnimeDetailPageProps {
  anime: Anime;
  movies?: Movie[];
  onOpenMovieDetail?: (movieId: string) => void;
  onUpdateAnime: (anime: Anime) => void;
  onDeleteAnime: (id: string) => void;
  onBack: () => void;
  initialEditMode?: boolean;
  initialIsNew?: boolean;
  availableGenres?: string[];
  availableStudios?: string[];
  availableExtraFields?: ExtraFieldCandidate[];
  onAddAnimeGenre?: (genre: string) => void;
  onAddAnimeStudio?: (studio: string) => void;
}

export const AnimeDetailPage: React.FC<AnimeDetailPageProps> = ({ anime, movies = [], onOpenMovieDetail, onUpdateAnime, onDeleteAnime, onBack, initialEditMode = false, initialIsNew = false, availableGenres = [], availableStudios = [], availableExtraFields = [], onAddAnimeGenre, onAddAnimeStudio }) => {
  const [isEditMode, setIsEditMode] = useState(initialEditMode);
  const [isNewDraft, setIsNewDraft] = useState(initialIsNew);
  const [activeSeasonId, setActiveSeasonId] = useState<string | null>(null);
  const newSeasonToScroll = useRef<string | null>(null);
  const [draft, setDraft] = useState<Anime>(() => normalizeAnimeDraft(anime));

  const isDraftDirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(anime), [draft, anime]);

  useEffect(() => {
    setDraft(normalizeAnimeDraft(anime));
  }, [anime]);

  useEffect(() => {
    if (!activeSeasonId || newSeasonToScroll.current !== activeSeasonId) return;
    newSeasonToScroll.current = null;
    document.getElementById(`anime-season-editor-${activeSeasonId}`)?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  }, [activeSeasonId]);

  const handleSave = (shouldBack = false) => {
    const updated: Anime = {
      ...draft,
      posterUrl: draft.posterUrl?.trim() || '',
      genres: Array.from(new Set((draft.genres || []).map((g) => g.trim()).filter(Boolean))),
      status: deriveAnimeStatus(draft),
      updatedAt: new Date().toISOString(),
    };

    if (onAddAnimeGenre) {
      (updated.genres || []).forEach((genre) => {
        if (genre.trim()) onAddAnimeGenre(genre.trim());
      });

      (updated.seasons || []).forEach((season) => {
        (season.genres || []).forEach((genre) => {
          if (genre.trim()) onAddAnimeGenre(genre.trim());
        });
      });
    }

    if (onAddAnimeStudio) {
      if (updated.studio?.trim()) onAddAnimeStudio(updated.studio.trim());
      (updated.seasons || []).forEach((season) => {
        if (season.studio?.trim()) onAddAnimeStudio(season.studio.trim());
      });
    }

    onUpdateAnime(updated);
    setIsNewDraft(false);
    setIsEditMode(false);
    setActiveSeasonId(null);
    if (shouldBack) onBack();
  };

  const discardEdit = () => {
    setDraft(normalizeAnimeDraft(anime));
    setActiveSeasonId(null);
    setIsEditMode(false);
  };

  const backGuard = useUnsavedChangesGuard({
    isDirty: isEditMode && isDraftDirty,
    isNewDraft: isEditMode && isNewDraft,
    onBack,
    onSaveAndBack: () => handleSave(true),
    onDiscard: () => {
      if (isNewDraft) onDeleteAnime(anime.id);
      else discardEdit();
    },
  });

  const handleDelete = () => {
    if (window.confirm(`「${anime.title}」を削除しますか？`)) {
      onDeleteAnime(anime.id);
      onBack();
    }
  };

  const updateDraft = (updates: Partial<Anime>) => {
    setDraft(prev => ({ ...prev, ...updates }));
  };

  const updateSeason = (seasonId: string, updates: Partial<Season>) => {
    setDraft(prev => ({
      ...prev,
      seasons: asArray(prev.seasons).map(season => season.id === seasonId ? { ...season, ...updates } : season),
    }));
  };

  const addSeason = (inherit = false) => {
    const seasons = asArray(draft.seasons);
    const previous = inherit ? seasons[seasons.length - 1] : undefined;
    const id = `season-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const usedNumbers = new Set(seasons.map(season => season.seasonNumber));
    let number = seasons.length + 1;
    while (usedNumbers.has(`第${number}シリーズ`)) number++;
    const newSeason: Season = {
      id,
      seasonNumber: `第${number}シリーズ`,
      seasonTitle: '',
      studio: previous?.studio || '',
      director: previous?.director || '',
      originalType: previous?.originalType,
      originalTitle: previous?.originalTitle || '',
      genres: [...asArray(previous?.genres)],
      extraFields: asArray(previous?.extraFields)
        .filter(field => field.category === 'staff' || field.category === 'cast')
        .map(field => ({ ...field, id: `${id}-${field.id}` })),
      openingSongs: [],
      endingSongs: [],
      episodes: [],
      collapsed: false,
      status: seasons.length === 0 ? draft.status || '放送前' : '放送前',
      useAnimeTitle: true,
    };
    updateDraft({ seasons: [...seasons, newSeason] });
    newSeasonToScroll.current = id;
    setActiveSeasonId(id);
  };

  const removeSeason = (seasonId: string) => {
    if (window.confirm('このシーズンを削除しますか？')) {
      setDraft(prev => ({ ...prev, seasons: asArray(prev.seasons).filter(season => season.id !== seasonId) }));
      setActiveSeasonId(old => old === seasonId ? null : old);
    }
  };

  const editOptions = {
    availableGenres,
    availableStudios,
    availableExtraFields: [
      ...availableExtraFields,
      ...[draft, ...asArray(draft.seasons)].flatMap(item => asArray(item.extraFields)),
    ],
    onAddAnimeGenre,
    onAddAnimeStudio,
  };

  const renderReadMode = () => {
    const animeStatus = deriveAnimeStatus(anime);
    const animeGenres = asArray(anime.genres);
    const animeOpeningSongs = asArray(anime.openingSongs);
    const animeEndingSongs = asArray(anime.endingSongs);
    const seasons = asArray(anime.seasons);
    const relatedMovies = movies.filter((movie) => movie.relatedAnimeId === anime.id);

    return (
      <>
        <DetailHeader
          title={anime.title}
          posterUrl={anime.posterUrl}
          posterAlt={anime.title}
          posterFallback={<div style={{ fontSize: 48, opacity: 0.2 }}>📺</div>}
          onBack={onBack}
          actions={
            <>
              <IconButton icon={<Icons.Edit />} onClick={() => setIsEditMode(true)} style={{ background: 'rgba(255,255,255,0.82)', border: 'none', color: theme.colors.primary }} />
              <IconButton icon={<Icons.Trash />} onClick={handleDelete} style={{ background: 'rgba(255,255,255,0.82)', border: 'none', color: theme.colors.error }} />
            </>
          }
          tags={
            <>
              <DetailChip label={animeStatus} bg={getAnimeStatusColor(animeStatus)} />
              {anime.websiteUrl?.trim() ? (
                <DetailLinkIconButton onClick={() => openExternalUrl(anime.websiteUrl)} title="公式サイトを開く" />
              ) : null}
            </>
          }
        />

        <div style={{ padding: '0 0 140px', minWidth: 0, maxWidth: '100%' }}>
          <DetailSection title="基本情報">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))', gap: 16, minWidth: 0, maxWidth: '100%' }}>
              <InfoItem label="放送開始日">{formatDateWithWeek(anime.startDate) || null}</InfoItem>
              <InfoItem label="放送終了日">{formatDateWithWeek(anime.endDate) || null}</InfoItem>
              <InfoItem label="アニメーション制作">{anime.studio || null}</InfoItem>
              <InfoItem label="監督">{anime.director || null}</InfoItem>
              <InfoItem label="原作種別">{anime.originalType || null}</InfoItem>
              <InfoItem label="原作作者">{anime.originalTitle || null}</InfoItem>
              <ExtraInfoItems fields={anime.extraFields} />
              <InfoItem label="評価">{anime.rating !== undefined ? `★ ${anime.rating.toFixed(1)} / 5` : null}</InfoItem>
              <InfoItem label="集数">{anime.totalEpisodes !== undefined && anime.totalEpisodes > 0 ? `全${anime.totalEpisodes}話` : null}</InfoItem>
              <InfoItem label="毎週更新">{getBroadcastText(anime.startDate, anime.broadcastWeekday) || null}</InfoItem>
            </div>
          </DetailSection>

          {relatedMovies.length > 0 && (
            <DetailSection title="関連映画" countLabel={`${relatedMovies.length}件`}>
              <div style={{ display: 'grid', gap: 10 }}>
                {relatedMovies.map((movie) => (
                  <button
                    key={movie.id}
                    type="button"
                    onClick={() => onOpenMovieDetail?.(movie.id)}
                    style={{
                      width: '100%',
                      maxWidth: '100%',
                      minWidth: 0,
                      boxSizing: 'border-box',
                      overflow: 'hidden',
                      border: '1px solid rgba(83,190,232,0.16)',
                      background: 'rgba(255,255,255,0.72)',
                      borderRadius: 18,
                      padding: '12px 14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      cursor: onOpenMovieDetail ? 'pointer' : 'default',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          width: 58,
                          height: 80,
                          borderRadius: 12,
                          overflow: 'hidden',
                          flexShrink: 0,
                          background: 'rgba(83,190,232,0.08)',
                          boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                        }}
                      >
                        <RemoteImage
                          imageUrl={movie.posterUrl}
                          alt={movie.title}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          fallback={(
                            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, opacity: 0.3 }}>
                              🎬
                            </div>
                          )}
                        />
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 14, fontWeight: 900, color: theme.colors.textMain, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {movie.title}
                        </div>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 6 }}>
                          <span style={{ fontSize: 11, fontWeight: 900, color: theme.colors.primary, background: 'rgba(83,190,232,0.10)', borderRadius: 999, padding: '3px 8px' }}>
                            {movie.animeRelationType || '劇場版'}
                          </span>
                          {movie.releaseDate ? (
                            <span style={{ fontSize: 11, fontWeight: 700, color: theme.colors.textSecondary }}>{formatDateWithWeek(movie.releaseDate)}</span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                    <span style={{ fontSize: 20, color: theme.colors.primary, flexShrink: 0 }}>›</span>
                  </button>
                ))}
              </div>
            </DetailSection>
          )}

          {animeGenres.length > 0 && (
            <DetailSection title="ジャンル" countLabel={`${animeGenres.length}件`}>
              <GenreChips genres={animeGenres} />
            </DetailSection>
          )}

          {animeOpeningSongs.length > 0 && (
            <DetailSection title="オープニング曲" countLabel={`${animeOpeningSongs.length}曲`}>
              <SongList songs={animeOpeningSongs} />
            </DetailSection>
          )}

          {animeEndingSongs.length > 0 && (
            <DetailSection title="エンディング曲" countLabel={`${animeEndingSongs.length}曲`}>
              <SongList songs={animeEndingSongs} />
            </DetailSection>
          )}

          {anime.summary && (
            <DetailSection title="あらすじ">
              <Value placeholder="" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.65, fontWeight: 600 }}>{anime.summary}</Value>
            </DetailSection>
          )}

          {anime.review && (
            <DetailSection title="感想">
              <Value placeholder="" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.65, fontWeight: 600 }}>{anime.review}</Value>
            </DetailSection>
          )}

          {seasons.length > 0 && (
            <div style={{ marginTop: 20 }}>
              <SectionTitle title="シーズン" style={{ marginBottom: 12 }} />
              {seasons.map((season, seasonIdx) => (
                <AnimeSeasonCard
                  key={season.id}
                  animeTitle={anime.title}
                  season={season}
                  seasonIdx={seasonIdx}
                  onUpdateSeason={(collapsed) => {
                    const newSeasons = [...seasons];
                    newSeasons[seasonIdx] = { ...season, collapsed };
                    onUpdateAnime({ ...anime, seasons: newSeasons });
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </>
    );
  };

  const renderEditMode = () => (
    <>
      <DetailHeader
        title={draft.title}
        onTitleChange={(value) => updateDraft({ title: value })}
        titlePlaceholder="アニメタイトル"
        isEditMode={isEditMode}
        posterUrl={draft.posterUrl}
        posterAlt={draft.title}
        posterFallback={<div style={{ fontSize: 48, opacity: 0.2 }}>📺</div>}
        onBack={backGuard.requestBack}
        actions={
          <>
            <IconButton icon={<Icons.Check />} onClick={() => handleSave()} primary />
            <IconButton icon={<Icons.X />} onClick={backGuard.requestBack} style={{ background: 'rgba(255,255,255,0.82)', border: 'none', color: theme.colors.textSecondary }} />
          </>
        }
        tags={<DetailChip label={deriveAnimeStatus(draft)} bg={getAnimeStatusColor(deriveAnimeStatus(draft))} />}
      />

      <div style={{ padding: '0 0 140px', minWidth: 0, maxWidth: '100%' }}>
        <GlassCard style={sectionCardStyle}>
          <SectionTitle title="基本情報" style={{ marginTop: 0 }} />
          <div style={{ display: 'grid', gap: 12, minWidth: 0 }}>
            <div>
              <Label>タイトル</Label>
              <Input value={draft.title} onChange={title => updateDraft({ title })} placeholder="タイトルを入力" />
            </div>
            {asArray(draft.seasons).length > 0 ? (
              <div>
                <Label>総ステータス（シーズンから自動）</Label>
                <span style={{ display: 'inline-flex', marginTop: 4, background: `${getAnimeStatusColor(deriveAnimeStatus(draft))}22`, color: getAnimeStatusColor(deriveAnimeStatus(draft)), padding: '5px 10px', borderRadius: 999, fontSize: 12, fontWeight: 900 }}>{deriveAnimeStatus(draft)}</span>
              </div>
            ) : <AnimeStatusField value={draft.status} onChange={status => updateDraft({ status })} />}
            <div>
              <Label>総ポスター画像URL</Label>
              <Input value={draft.posterUrl || ''} onChange={posterUrl => updateDraft({ posterUrl })} placeholder="https://..." />
            </div>
            {asArray(draft.seasons).some(season => season.posterUrl?.trim()) && (
              <div>
                <Label>シーズンのポスターから選択</Label>
                <select value="" onChange={e => { if (e.target.value) updateDraft({ posterUrl: e.target.value }); }} style={selectStyle}>
                  <option value="">選択してください</option>
                  {asArray(draft.seasons).filter(season => season.posterUrl?.trim()).map(season => (
                    <option key={season.id} value={season.posterUrl?.trim()}>{getSeasonDisplayTitle(draft.title || 'アニメ', season)}</option>
                  ))}
                </select>
              </div>
            )}
            {!asArray(draft.seasons).length && <AnimeScheduleFields value={draft} onChange={updateDraft} />}
          </div>
        </GlassCard>

        <div style={{ marginBottom: 14, minWidth: 0 }}>
          <SectionTitle title="シーズン" style={{ marginTop: 12 }} />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            <button type="button" onClick={() => addSeason()} style={{ ...compactButton, background: theme.colors.primary, color: 'white' }}>＋ シーズン追加</button>
            {asArray(draft.seasons).length > 0 && (
              <button type="button" onClick={() => addSeason(true)} style={compactButton}>前シーズンから引き継ぐ</button>
            )}
          </div>
          {asArray(draft.seasons).map((season, index) => (
            <div key={season.id} id={`anime-season-editor-${season.id}`} style={{ minWidth: 0, scrollMarginTop: 12 }}>
            <AnimeSeasonEditor
              {...editOptions}
              animeTitle={draft.title}
              season={season}
              index={index}
              open={activeSeasonId === season.id}
              onToggle={() => setActiveSeasonId(old => old === season.id ? null : season.id)}
              onRemove={() => removeSeason(season.id)}
              onChange={patch => updateSeason(season.id, patch)}
            />
            </div>
          ))}
        </div>

        <GlassCard style={{ ...sectionCardStyle, overflow: 'visible' }}>
          <SectionTitle title="作品全体の追加情報" style={{ marginTop: 0 }} />
          <AnimeOptionalDetailsEditor
            {...editOptions}
            value={draft}
            onChange={updateDraft}
            includeSchedule={asArray(draft.seasons).length > 0}
          />
        </GlassCard>
      </div>
    </>
  );

  return (
    <DetailPageLayout backgroundUrl={(isEditMode ? draft.posterUrl : anime.posterUrl) || undefined}>
      {isEditMode ? renderEditMode() : renderReadMode()}
      {!isEditMode && <RelatedDramasSection kind="anime" id={anime.id}/> }
      <UnsavedChangesDialog
        open={backGuard.isDialogOpen}
        onSaveAndBack={backGuard.saveAndBack}
        onDiscardAndBack={backGuard.discardAndBack}
        onCancel={backGuard.cancelBack}
      />
    </DetailPageLayout>
  );
};
