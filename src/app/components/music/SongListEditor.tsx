import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import type { ConcertSetlistItem } from '@/domain/types';
import { appendSongLines, createSong, orderSongs, parseSongLines } from '@/domain/music';
import { musicButton, musicInput, musicRow, primaryMusicButton } from './musicStyles';

export const SongListEditor: React.FC<{ items: ConcertSetlistItem[]; onChange: (items: ConcertSetlistItem[]) => void; unique?: boolean; onPendingChange?: (pending: boolean) => void }> = ({ items, onChange, unique = false, onPendingChange }) => {
  const [batch, setBatch] = useState(false);
  const [text, setText] = useState('');
  const lines = parseSongLines(text);
  useEffect(() => () => onPendingChange?.(false), [onPendingChange]);
  const move = (index: number, dir: number) => {
    const target = index + dir;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(orderSongs(next));
  };
  const apply = (replace: boolean) => {
    if (!lines.length) return;
    if (replace && items.length && !window.confirm('現在の曲一覧を上書きしますか？')) return;
    onChange(appendSongLines(items, text, replace, unique));
    setText(''); setBatch(false); onPendingChange?.(false);
  };
  return <div style={{ display: 'grid', gap: 8, minWidth: 0 }}>
    <div style={{ ...musicRow, flexWrap: 'wrap' }}>
      <button type="button" style={primaryMusicButton} onClick={() => {
        if (batch && text.trim() && !window.confirm('未反映の一括入力を破棄しますか？')) return;
        if (batch) { setText(''); onPendingChange?.(false); }
        setBatch(v => !v);
      }}>{batch ? '一括入力を閉じる' : '一括入力'}</button>
      <button type="button" style={musicButton} onClick={() => onChange(orderSongs([...items, createSong()]))}>＋ 1曲追加</button>
      <span style={{ fontSize: 12, color: '#6b7280', marginLeft: 'auto' }}>{items.length}曲</span>
    </div>
    {batch && <div style={{ display: 'grid', gap: 8, minWidth: 0 }}>
      <textarea aria-label="曲の一括入力" rows={6} style={{ ...musicInput, resize: 'vertical' }} placeholder={'1行につき1曲\n曲名をまとめて貼り付け'} value={text} onChange={e => { setText(e.target.value); onPendingChange?.(!!e.target.value.trim()); }} />
      <div style={{ fontSize: 12, color: '#6b7280' }}>{lines.length}曲を検出{unique ? '（同じ曲は重複登録しません）' : ''}</div>
      {lines.length > 0 && <ol style={{ margin: 0, paddingLeft: 25, maxHeight: 120, overflowY: 'auto', overflowWrap: 'anywhere', fontSize: 13 }}>{lines.map((line, i) => <li key={i}>{line}</li>)}</ol>}
      <div style={{ ...musicRow, flexWrap: 'wrap' }}>
        <button type="button" disabled={!lines.length} style={{ ...primaryMusicButton, opacity: lines.length ? 1 : 0.5 }} onClick={() => apply(false)}>追加</button>
        <button type="button" disabled={!lines.length} style={{ ...musicButton, opacity: lines.length ? 1 : 0.5 }} onClick={() => apply(true)}>上書き</button>
      </div>
    </div>}
    {items.map((item, index) => <div key={item.id} style={{ display: 'grid', gap: 4, background: 'rgba(0,0,0,0.025)', borderRadius: 12, padding: 8, minWidth: 0 }}>
      <div style={musicRow}>
        <span style={{ fontSize: 12, color: '#6b7280', flexShrink: 0 }}>{index + 1}.</span>
        <input aria-label={`曲名 ${index + 1}`} value={item.song} placeholder="曲名" style={{ ...musicInput, flex: 1, width: 0 }} onChange={e => onChange(items.map((s, i) => i === index ? { ...s, song: e.target.value } : s))}/>
        <button type="button" title="削除" aria-label={`${index + 1}曲目を削除`} style={{ ...musicButton, padding: 6, flexShrink: 0 }} onClick={() => onChange(orderSongs(items.filter((_, i) => i !== index)))}><Trash2 size={15}/></button>
      </div>
      {items.length > 1 && <div style={{ ...musicRow, justifyContent: 'flex-end' }}>
        <button type="button" aria-label={`${index + 1}曲目を上へ`} disabled={index === 0} style={{ ...musicButton, padding: '3px 8px', opacity: index === 0 ? 0.35 : 1 }} onClick={() => move(index, -1)}><ArrowUp size={14}/></button>
        <button type="button" aria-label={`${index + 1}曲目を下へ`} disabled={index === items.length - 1} style={{ ...musicButton, padding: '3px 8px', opacity: index === items.length - 1 ? 0.35 : 1 }} onClick={() => move(index, 1)}><ArrowDown size={14}/></button>
      </div>}
    </div>)}
  </div>;
};
