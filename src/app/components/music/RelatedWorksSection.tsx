import React, { useState } from 'react';
import { DetailSection } from '@/components/detail/DetailSection';
import { RemoteImage } from '@/components/RemoteImage';
import { theme } from '@/components/common/theme';
import { getRelatedMusicWorks } from '@/domain/music';
import { useMusic } from './MusicContext';
import { musicButton, musicRow, primaryMusicButton } from './musicStyles';

export const RelatedWorksSection: React.FC<{ artistId: string }> = ({ artistId }) => {
  const { movies, dramas, animes, openWork } = useMusic();
  const [filter, setFilter] = useState<'すべて' | '映画' | 'ドラマ' | 'アニメ'>('すべて');
  const works = getRelatedMusicWorks(artistId, movies, animes, dramas);
  const visible = works.filter(w => filter === 'すべて' || w.kind === filter);
  return <DetailSection title="関連作品" countLabel={`${works.length}作品`}>
    <div style={{ ...musicRow, flexWrap: 'wrap', marginBottom: 10 }}>
      {(['すべて', '映画', 'ドラマ', 'アニメ'] as const).map(t => <button key={t} type="button" aria-pressed={filter === t} style={filter === t ? primaryMusicButton : musicButton} onClick={() => setFilter(t)}>{t}</button>)}
    </div>
    <div style={{ display: 'grid', gap: 10, minWidth: 0 }}>
      {visible.map(w => <button key={`${w.kind}-${w.id}`} type="button" style={{ ...musicRow, gap: 12, width: '100%', border: '1px solid rgba(83,190,232,0.16)', background: 'rgba(255,255,255,0.72)', borderRadius: 18, padding: '12px', cursor: 'pointer', textAlign: 'left', overflow: 'hidden' }} onClick={() => openWork(w.kind, w.id)}>
        <div style={{ width: 58, height: 80, borderRadius: 12, overflow: 'hidden', flexShrink: 0, background: 'rgba(83,190,232,0.08)' }}><RemoteImage imageUrl={w.posterUrl} alt={w.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} fallback={<div style={{ display: 'grid', placeItems: 'center', height: '100%', opacity: 0.4 }}>{w.kind === '映画' ? '🎬' : '📺'}</div>}/></div>
        <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
          <div style={{ fontWeight: 900, fontSize: 14, color: theme.colors.textMain }}>{w.title}</div>
          <div style={{ fontSize: 11, color: theme.colors.textSecondary, margin: '3px 0' }}>{w.kind}</div>
          {w.songs.map((s, i) => <div key={i} style={{ fontSize: 13, lineHeight: 1.5, marginTop: 4, color: theme.colors.text }}><span style={{ fontSize: 11, color: theme.colors.textSecondary }}>{s.season ? `${s.season}・` : ''}{s.type}　</span>{s.title}</div>)}
        </div>
        <span aria-hidden="true" style={{ color: theme.colors.primary, fontWeight: 900, flexShrink: 0 }}>›</span>
      </button>)}
      {!visible.length && <div style={{ padding: '12px 0', color: theme.colors.textWeak, fontSize: 13 }}>関連作品がありません</div>}
    </div>
  </DetailSection>;
};
