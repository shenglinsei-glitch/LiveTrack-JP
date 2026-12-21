import React from 'react';
import type { Episode, Season } from '@/domain/types';
import { theme } from '@/components/common/theme';
import { GlassCard } from '@/components/common/GlassCard';
import { IconButton, Icons } from '@/components/common/IconButton';
import { Label } from '@/components/detail/DetailText';
import { asArray, formatDateWithWeek, getSeasonDisplayTitle, getSeasonNumber, looksLikeSeasonNumber } from '@/utils/animeStatusHelpers';
import { CollapseChevron, DateField, Input, StatusPill, TextArea } from './AnimeSharedStyles';
import { AnimeEditOptions, AnimeEditSection, AnimeOptionalDetailsEditor, AnimeScheduleFields, AnimeStatusField, compactButton } from './AnimeEditSections';

export const AnimeSeasonEditor: React.FC<AnimeEditOptions & {
  animeTitle: string;
  season: Season;
  index: number;
  open: boolean;
  onToggle: () => void;
  onRemove: () => void;
  onChange: (patch: Partial<Season>) => void;
}> = ({ animeTitle, season, index, open, onToggle, onRemove, onChange, ...options }) => {
  const episodes = asArray(season.episodes);
  const updateEpisode = (id: string, patch: Partial<Episode>) => onChange({ episodes: episodes.map(ep => ep.id === id ? { ...ep, ...patch } : ep) });
  const addEpisode = () => onChange({ episodes: [...episodes, {
    id: `episode-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    episodeNumber: Math.max(0, ...episodes.map(ep => ep.episodeNumber)) + 1,
    title: '', summary: '', review: '', watchedDate: '',
  }] });

  return (
    <GlassCard padding="14px" style={{ marginBottom: 10, minWidth: 0, maxWidth: '100%', overflow: 'visible' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
        <button type="button" aria-expanded={open} onClick={onToggle} style={{
          display: 'flex', flex: 1, alignItems: 'center', gap: 8, minWidth: 0,
          textAlign: 'left', padding: '4px 0', border: 'none', background: 'transparent', cursor: 'pointer',
        }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: 14, color: theme.colors.textMain, overflowWrap: 'anywhere' }}>
              {getSeasonDisplayTitle(animeTitle, season) || `第${index + 1}シリーズ`}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <StatusPill status={season.status || '放送前'} />
              <span style={{ fontSize: 11, color: theme.colors.textSecondary, fontWeight: 700, marginTop: 6 }}>
                {formatDateWithWeek(season.startDate) || '放送日未定'}
                {season.totalEpisodes ? ` ／ 全${season.totalEpisodes}話` : ''}
              </span>
            </div>
          </div>
          <CollapseChevron open={open} />
        </button>
        {open && <IconButton title="シーズンを削除" size={36} icon={<Icons.Trash />} onClick={onRemove} style={{ flexShrink: 0 }} />}
      </div>
      {open && <>
        <div style={{ display: 'grid', gap: 10, margin: '14px 0', minWidth: 0 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 0.7fr) minmax(0, 1fr)', gap: 8 }}>
            <div style={{ minWidth: 0 }}>
              <Label>シーズン</Label>
              <Input value={season.seasonNumber || getSeasonNumber(season) || ''} onChange={seasonNumber => onChange({ seasonNumber })} placeholder={`第${index + 1}シリーズ`} />
            </div>
            <div style={{ minWidth: 0 }}>
              <Label>シーズンタイトル</Label>
              <Input value={season.useAnimeTitle ? animeTitle : looksLikeSeasonNumber(season.seasonTitle) ? '' : season.seasonTitle} onChange={seasonTitle => onChange({ seasonTitle, useAnimeTitle: false })} placeholder="シーズンタイトル" readOnly={!!season.useAnimeTitle} />
            </div>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary }}>
            <input type="checkbox" checked={!!season.useAnimeTitle} onChange={e => onChange({ useAnimeTitle: e.target.checked, seasonTitle: e.target.checked ? '' : looksLikeSeasonNumber(season.seasonTitle) ? '' : season.seasonTitle })} />
            アニメタイトルと同じ
          </label>
          <AnimeStatusField value={season.status} onChange={status => onChange({ status })} />
          <AnimeScheduleFields value={season} onChange={onChange} />
        </div>
        <AnimeOptionalDetailsEditor {...options} value={season} onChange={onChange} isSeason />
        <AnimeEditSection title="エピソード" count={episodes.length}>
          {episodes.map(ep => (
            <div key={ep.id} style={{ padding: 12, background: 'rgba(0,0,0,0.03)', borderRadius: 12, display: 'grid', gap: 8, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: theme.colors.text }}>第{ep.episodeNumber}話</span>
                <IconButton size={34} title="エピソードを削除" icon={<Icons.Trash />} onClick={() => onChange({ episodes: episodes.filter(item => item.id !== ep.id) })} />
              </div>
              <Input value={ep.title || ''} onChange={title => updateEpisode(ep.id, { title })} placeholder="タイトル" />
              <div>
                <Label>視聴日</Label>
                <DateField value={ep.watchedDate || ''} onChange={watchedDate => updateEpisode(ep.id, { watchedDate })} />
              </div>
              <TextArea value={ep.summary || ''} onChange={summary => updateEpisode(ep.id, { summary })} placeholder="あらすじ" rows={2} />
              <TextArea value={ep.review || ''} onChange={review => updateEpisode(ep.id, { review })} placeholder="感想" rows={2} />
            </div>
          ))}
          <button type="button" onClick={addEpisode} style={compactButton}>＋ 話数追加</button>
        </AnimeEditSection>
      </>}
    </GlassCard>
  );
};
