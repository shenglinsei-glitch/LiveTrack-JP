import React, { useState } from 'react';
import { DetailSection } from '@/components/detail/DetailSection';
import type { ConcertSetlistItem } from '@/domain/types';
import { orderSongs, uniqueSongs } from '@/domain/music';
import { SongListEditor } from './SongListEditor';
import { FavoriteSongButton } from './MusicInfoList';
import { musicButton, musicRow, primaryMusicButton } from './musicStyles';

export const EditableSongsSection: React.FC<{ title: string; items: ConcertSetlistItem[]; onSave: (items: ConcertSetlistItem[]) => void; unique?: boolean; favoriteArtistId?: string }> = ({ title, items, onSave, unique = false, favoriteArtistId }) => {
  const [draft, setDraft] = useState<ConcertSetlistItem[] | null>(null);
  const [batchPending, setBatchPending] = useState(false);
  const ordered = [...items].sort((a,b) => a.order - b.order);
  return <DetailSection title={title} countLabel={`${items.length}曲`} collapsible={draft === null}>
    {draft !== null ? <div style={{ display: 'grid', gap: 10 }}>
      <SongListEditor items={draft} onChange={setDraft} unique={unique} onPendingChange={setBatchPending}/>
      <div style={{ ...musicRow, justifyContent: 'flex-end' }}>
        <button type="button" style={musicButton} onClick={() => { if ((!batchPending && JSON.stringify(draft) === JSON.stringify(ordered)) || window.confirm('曲一覧の変更を破棄しますか？')) setDraft(null); }}>キャンセル</button>
        <button type="button" style={primaryMusicButton} onClick={() => { if (batchPending) { window.alert('一括入力を追加または上書きしてから保存してください。'); return; } onSave(unique ? uniqueSongs(draft) : orderSongs(draft.filter(s => s.song.trim()).map(s => ({ ...s, song: s.song.trim() })))); setDraft(null); }}>保存</button>
      </div>
    </div> : <div style={{ display: 'grid', gap: 8, minWidth: 0 }}>
      {ordered.map((item, i) => <div key={item.id} style={{ ...musicRow, background: 'rgba(0,0,0,0.02)', borderRadius: 10, padding: '8px 12px' }}>
        <span style={{ flexShrink: 0, color: '#6b7280', fontSize: 13, fontWeight: 700, minWidth: 24 }}>{i + 1}.</span>
        <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere', fontSize: 14, fontWeight: 600 }}>{item.song}</span>
        {favoriteArtistId && <FavoriteSongButton artistId={favoriteArtistId} title={item.song}/>}
      </div>)}
      {!ordered.length && <span style={{ color: '#9ca3af', fontSize: 13 }}>曲が登録されていません</span>}
      <button type="button" style={primaryMusicButton} onClick={() => setDraft(ordered.map(s => ({ ...s })))}>{items.length ? '曲一覧を編集' : '曲を追加'}</button>
    </div>}
  </DetailSection>;
};
