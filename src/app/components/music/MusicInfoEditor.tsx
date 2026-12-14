import React from 'react';
import { Trash2 } from 'lucide-react';
import type { MusicInfo, MusicType } from '@/domain/types';
import { MUSIC_TYPES } from '@/domain/music';
import { ArtistLinkInput } from './ArtistLinkInput';
import { musicButton, musicInput, musicRow, primaryMusicButton } from './musicStyles';

export const MusicInfoEditor: React.FC<{ songs: MusicInfo[]; onChange: (songs: MusicInfo[]) => void; kind: 'OP' | 'ED' | 'movie' }> = ({ songs, onChange, kind }) => {
  const update = (index: number, patch: Partial<MusicInfo>) => onChange(songs.map((song, i) => i === index ? { ...song, ...patch } : song));
  const label = kind === 'movie' ? '楽曲' : `${kind}曲`;
  return <div style={{ display: 'grid', gap: 10, minWidth: 0 }}>
    {songs.map((song, i) => <div key={i} style={{ padding: 10, display: 'grid', gap: 8, minWidth: 0, borderRadius: 12, background: 'rgba(0,0,0,0.025)' }}>
      <div style={{ ...musicRow, justifyContent: 'space-between' }}>
        <span style={{ fontSize: 12, color: '#6b7280', fontWeight: 700 }}>{kind === 'movie' ? '楽曲' : kind} {i + 1}</span>
        <button type="button" title="削除" aria-label={`${label} ${i+1}を削除`} style={{ ...musicButton, padding: 6 }} onClick={() => onChange(songs.filter((_, index) => index !== i))}><Trash2 size={16}/></button>
      </div>
      {kind === 'movie' && <select aria-label="楽曲Type" style={musicInput} value={song.type || '主題歌'} onChange={e => update(i, { type: e.target.value as MusicType })}>{MUSIC_TYPES.map(t => <option key={t} value={t}>{t}</option>)}</select>}
      <input aria-label="曲名" placeholder="曲名" style={musicInput} value={song.songTitle} onChange={e => update(i, { songTitle: e.target.value })}/>
      <ArtistLinkInput song={song} onChange={patch => update(i, patch)}/>
      <input aria-label="ジャケット画像URL" placeholder="ジャケット画像URL" style={musicInput} value={song.coverUrl || ''} onChange={e => update(i, { coverUrl: e.target.value })}/>
      <input aria-label="楽曲リンクURL" placeholder="楽曲リンクURL" style={musicInput} value={song.musicUrl || ''} onChange={e => update(i, { musicUrl: e.target.value })}/>
    </div>)}
    <button type="button" style={{ ...primaryMusicButton, width: '100%', borderStyle: 'dashed' }} onClick={() => onChange([...songs, { songTitle: '', artistName: '', coverUrl: '', musicUrl: '', ...(kind === 'movie' ? { type: '主題歌' as const } : {}) }])}>＋ {label}を追加</button>
  </div>;
};
