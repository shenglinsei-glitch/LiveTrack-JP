import React, { useState } from 'react';
import { Link2, Unlink } from 'lucide-react';
import type { MusicInfo } from '@/domain/types';
import { songKey } from '@/domain/music';
import { useMusic } from './MusicContext';
import { musicButton, musicInput, musicRow } from './musicStyles';

export const ArtistLinkInput: React.FC<{ song: MusicInfo; onChange: (update: Partial<MusicInfo>) => void }> = ({ song, onChange }) => {
  const { artists } = useMusic();
  const linked = artists.find(a => a.id === song.artistId);
  const [selecting, setSelecting] = useState(false);
  const [query, setQuery] = useState('');
  const matches = artists.filter(a => !query.trim() || songKey(a.name).includes(songKey(query)));
  const open = () => { setQuery(song.artistName || ''); setSelecting(true); };
  return <div style={{ display: 'grid', gap: 6, minWidth: 0 }}>
    <div style={musicRow}>
      <input aria-label="アーティスト名" style={{ ...musicInput, flex: 1, width: 0 }} value={linked?.name ?? song.artistName} placeholder="アーティスト名" onChange={e => { onChange({ artistName: e.target.value, artistId: undefined }); setQuery(e.target.value); setSelecting(true); }}/>
      <button type="button" aria-label={linked ? '連携を解除' : '登録済みアーティストと連携'} title={linked ? '連携を解除' : 'アーティストと連携'} style={{ ...musicButton, flexShrink: 0, padding: 10 }} onClick={() => {
        if (linked || song.artistId) { onChange({ artistName: linked?.name ?? song.artistName, artistId: undefined }); setSelecting(false); }
        else if (selecting) setSelecting(false); else open();
      }}>{linked || song.artistId ? <Unlink size={16}/> : <Link2 size={16}/>}</button>
    </div>
    {linked ? <span style={{ fontSize: 12, color: '#047857' }}>アーティスト連携済み</span> : song.artistId ? <span style={{ fontSize: 12, color: '#6b7280' }}>連携先が見つかりません。解除して再選択できます。</span> : null}
    {selecting && !linked && <div style={{ display: 'grid', gap: 6, padding: 8, border: '1px solid rgba(15,23,42,0.08)', borderRadius: 12, background: 'rgba(255,255,255,0.65)', minWidth: 0 }}>
      <div style={{ ...musicRow, justifyContent: 'space-between' }}><span style={{ fontSize: 12, fontWeight: 700 }}>登録済みアーティスト</span><button type="button" style={musicButton} onClick={() => setSelecting(false)}>閉じる</button></div>
      <input aria-label="アーティスト検索" placeholder="検索（空欄で全件）" value={query} style={musicInput} onChange={e => setQuery(e.target.value)}/>
      <div style={{ display: 'grid', gap: 4, maxHeight: 160, overflowY: 'auto' }}>
        {matches.map(a => <button type="button" key={a.id} style={{ ...musicButton, textAlign: 'left', overflowWrap: 'anywhere' }} onClick={() => { onChange({ artistName: a.name, artistId: a.id }); setSelecting(false); }}>{a.name}</button>)}
        {!matches.length && <span style={{ fontSize: 12, color: '#6b7280' }}>一致するアーティストがありません。名前だけでも保存できます。</span>}
      </div>
    </div>}
  </div>;
};
