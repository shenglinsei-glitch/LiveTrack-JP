import { formatAnnouncementDate, isExactDate } from '@/domain/partialDate';
import React from 'react';
import dayjs from 'dayjs';
import { Anime, Season } from '@/domain/types';
import { PosterCard } from '@/components/common/PosterCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { deriveAnimeStatus, getAnimeStatusColor } from '@/utils/animeStatusHelpers';

interface AnimeCardProps {
  anime: Anime;
  onClick: () => void;
}

const fmtDate = (date?: string) => formatAnnouncementDate(date);

const WEEK = ['日', '月', '火', '水', '木', '金', '土'];
const getCurrentWatchingSeason = (anime: Anime): Season | undefined =>
  (anime.seasons || []).find((season) => season.status === '視聴中');

const looksLikeSeasonNumber = (value?: string) =>
  /^第.+[期季]$|^Season\s*\d+$/i.test(String(value || '').trim());

const getSeasonNumber = (season?: Season) => {
  if (!season) return '';
  if (season.seasonNumber?.trim()) return season.seasonNumber.trim();
  if (looksLikeSeasonNumber(season.seasonTitle)) return season.seasonTitle.trim();
  return '';
};

const getEffectiveSeasonTitle = (anime: Anime, season?: Season) => {
  if (!season) return anime.title || '';
  if (season.useAnimeTitle || !season.seasonTitle?.trim() || looksLikeSeasonNumber(season.seasonTitle))
    return anime.title || '';
  return season.seasonTitle.trim();
};

const getSeasonDisplayTitle = (anime: Anime, season?: Season) => {
  const number = getSeasonNumber(season);
  const title = getEffectiveSeasonTitle(anime, season);
  return number ? `${number} ${title}` : title;
};

const getNextDayWeekday = (date?: string) => {
  if (!isExactDate(date)) return '';
  const d = dayjs(date);
  if (!d.isValid()) return '';
  return WEEK[d.add(1, 'day').day()];
};

const getBroadcastText = (anime: Anime) => {
  const watching = getCurrentWatchingSeason(anime);
  const startDate = watching?.startDate ?? anime.startDate;
  const weekday = getNextDayWeekday(startDate) || watching?.broadcastWeekday || anime.broadcastWeekday;
  if (!weekday) return '';
  return `毎週${weekday}曜更新`;
};

export const AnimeCard: React.FC<AnimeCardProps> = ({ anime, onClick }) => {
  const watchingSeason = getCurrentWatchingSeason(anime);
  const displayTitle = getSeasonDisplayTitle(anime, watchingSeason);
  const broadcastText = getBroadcastText(anime);
  const displayStatus = deriveAnimeStatus(anime);
  const statusColor = getAnimeStatusColor(displayStatus);

  const relevantSeason = watchingSeason || (anime.seasons || []).find(s => s.status === displayStatus) || (anime.seasons || []).find(s => s.startDate);
  const startDate = relevantSeason?.startDate ?? anime.startDate;
  const endDate = relevantSeason?.endDate ?? anime.endDate;
  const dateText = startDate || endDate ? `${fmtDate(startDate)} ～ ${endDate ? fmtDate(endDate) : ''}` : '放送日未定';
  const infoText = displayStatus === '放送前' || !isExactDate(startDate) ? dateText : broadcastText || dateText;

  const meta = anime.totalEpisodes ? `${infoText}・全${anime.totalEpisodes}話` : infoText;

  const statusNode = displayStatus ? (
    <StatusBadge
      domain="concert"
      status={displayStatus}
      style={{
        background: statusColor,
        color: '#fff',
        padding: '3px 7px',
        borderRadius: 999,
        fontSize: 10,
        fontWeight: 900,
        boxShadow: '0 4px 12px rgba(0,0,0,0.10)',
        minHeight: 'auto',
      }}
    />
  ) : undefined;

  const rightTopNode = anime.rating ? (
    <div
      style={{
        background: 'rgba(0,0,0,0.7)',
        color: 'white',
        padding: '3px 7px',
        borderRadius: 8,
        fontSize: 10,
        fontWeight: 900,
      }}
    >
      ★ {anime.rating.toFixed(1)}
    </div>
  ) : undefined;

  const genreTags =
    anime.genres && anime.genres.length > 0 ? (
      <div style={{ marginTop: 5, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {anime.genres.slice(0, 3).map((genre, idx) => (
          <span
            key={idx}
            style={{
              fontSize: 9,
              fontWeight: 700,
              background: 'rgba(255,255,255,0.2)',
              padding: '2px 5px',
              borderRadius: 4,
            }}
          >
            {genre}
          </span>
        ))}
      </div>
    ) : undefined;

  return (
    <PosterCard
      onClick={onClick}
      imageUrl={anime.posterUrl}
      title={displayTitle}
      meta={meta}
      alt={anime.title}
      statusNode={statusNode}
      rightTopNode={rightTopNode}
      fallback={
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.2 }}>
          <span style={{ fontSize: 48 }}>📺</span>
        </div>
      }
      extraContent={genreTags}
      compact
    />
  );
};
