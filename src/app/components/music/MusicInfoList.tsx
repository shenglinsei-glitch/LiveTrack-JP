import React from 'react';
import { Heart } from 'lucide-react';
import { Value } from '@/components/detail/DetailText';
import { RemoteImage } from '@/components/RemoteImage';
import { theme } from '@/components/common/theme';
import type { MusicInfo } from '@/domain/types';
import { songKey } from '@/domain/music';
import { useMusic } from './MusicContext';
import { musicButton, musicRow } from './musicStyles';

export const FavoriteSongButton: React.FC<{ artistId: string; title: string }> = ({ artistId, title }) => {
  const { artists, toggleFavorite } = useMusic();
  const artist = artists.find(a => a.id === artistId);
  if (!artist || !title.trim()) return null;
  const active = (artist.favoriteSongs || []).some(s => songKey(s.song) === songKey(title));
  const label = active ? 'お気に入り曲から削除' : 'お気に入り曲に追加';
  return <button type="button" title={label} aria-label={`${title}：${label}`} aria-pressed={active} style={{ ...musicButton, display: 'inline-flex', flexShrink: 0, padding: 8, color: active ? '#d66b88' : theme.colors.textWeak }} onClick={() => toggleFavorite(artistId, title)}><Heart size={18} fill={active ? 'currentColor' : 'none'}/></button>;
};

export const MusicInfoList: React.FC<{ songs?: MusicInfo[]; showType?: boolean }> = ({ songs = [], showType }) => {
  const { artists, openArtist } = useMusic();
  return <div style={{ display: 'grid', gap: 10, minWidth: 0 }}>
    {songs.map((song, i) => {
      const artist = artists.find(a => a.id === song.artistId);
      return <div key={i} style={{ ...musicRow, gap: 10, padding: '10px 12px', borderRadius: 16, border: '1px solid rgba(15,23,42,0.05)', background: 'rgba(255,255,255,0.62)' }}>
        {song.coverUrl && <RemoteImage imageUrl={song.coverUrl} alt={song.songTitle} style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 10, flexShrink: 0 }}/>}
        <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
          {showType && <div style={{ fontSize: 11, color: theme.colors.textSecondary, fontWeight: 700 }}>{song.type || '主題歌'}</div>}
          <Value placeholder="" style={{ overflowWrap: 'anywhere' }}>{song.songTitle || null}</Value>
          {artist ? <button type="button" style={{ border: 0, background: 'transparent', padding: '2px 0', color: '#147ba5', fontSize: 13, fontWeight: 700, cursor: 'pointer', textAlign: 'left', overflowWrap: 'anywhere', maxWidth: '100%' }} onClick={() => openArtist(artist.id)}>{artist.name} ›</button> : <div style={{ fontSize: 13, color: theme.colors.textSecondary, fontWeight: 700 }}>{song.artistName}</div>}
          {song.musicUrl && <div><a href={/^https?:\/\//i.test(song.musicUrl) ? song.musicUrl : `https://${song.musicUrl}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: theme.colors.primary, fontWeight: 800 }}>リンクを開く</a></div>}
        </div>
        {artist && <FavoriteSongButton artistId={artist.id} title={song.songTitle}/>}
      </div>;
    })}
  </div>;
};
