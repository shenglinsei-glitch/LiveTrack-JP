import { formatAnnouncementDate } from '@/domain/partialDate';
import React from 'react';
import { Drama, Movie } from '@/domain/types';
import { deriveDramaStatus } from '@/domain/drama';
import { getAnimeStatusColor } from '@/utils/animeStatusHelpers';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PosterCard } from '@/components/common/PosterCard';

interface MovieCardProps {
  movie?: Movie;
  drama?: Drama;
  onClick: () => void;
  overrideTitle?: string;
  overrideSubtitle?: string;
  imageUrl?: string;
  hideStatus?: boolean;
  hideMeta?: boolean;
  asEntryCard?: boolean;
  compact?: boolean;
  dramaListDateOnly?: boolean;
}

const fmtDate = (date?: string) => formatAnnouncementDate(date);

export const MovieCard: React.FC<MovieCardProps> = ({
  movie,
  drama,
  onClick,
  overrideTitle,
  overrideSubtitle,
  imageUrl,
  hideStatus = false,
  hideMeta = false,
  asEntryCard = false,
  compact = true,
  dramaListDateOnly = false,
}) => {
  const displayImage = imageUrl || movie?.posterUrl || drama?.posterUrl;
  const displayTitle = overrideTitle || movie?.title || drama?.title || '';
  const displaySubtitle = overrideSubtitle || '';

  const displayMeta = movie && !hideMeta
    ? movie.status === '抽選中'
      ? `結果日：${fmtDate(movie.lotteryResultAt)}`
      : movie.status === '発売前'
      ? `発売日：${fmtDate(movie.saleAt)}`
      : movie.watchDate
      ? `鑑賞日：${fmtDate(movie.watchDate)}`
      : `公開日：${fmtDate(movie.releaseDate)}`
    : drama && !hideMeta
      ? dramaListDateOnly
        ? (drama.startDate || drama.endDate
          ? `${fmtDate(drama.startDate)} ～ ${drama.endDate ? fmtDate(drama.endDate) : ''}`
          : '放送日未定')
        : [
            `放送開始日：${fmtDate(drama.startDate)}`,
            drama.totalEpisodes ? `全${drama.totalEpisodes}話` : '',
            drama.platform,
          ].filter(Boolean).join(' · ')
      : null;

  const dramaStatus = drama ? deriveDramaStatus(drama) : undefined;

  return (
    <PosterCard
      onClick={onClick}
      imageUrl={displayImage}
      title={displayTitle}
      subtitle={displaySubtitle}
      meta={displayMeta || undefined}
      alt={displayTitle}
      statusNode={hideStatus ? undefined : movie
        ? <StatusBadge domain="movie" status={movie.status} />
        : dramaStatus
          ? <StatusBadge domain="movie" status={dramaStatus} label={dramaStatus} style={{ background: getAnimeStatusColor(dramaStatus) }} />
          : undefined}
      compact={compact}
      fallback={(
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.2 }}>
          <span style={{ fontSize: 48 }}>🎬</span>
        </div>
      )}
    />
  );
};
