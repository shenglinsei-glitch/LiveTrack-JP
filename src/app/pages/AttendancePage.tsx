import React, { useMemo, useRef, useState } from 'react';
import { Artist } from '@/domain/types';
import { AttendanceCount, AttendanceFilters, EMPTY_ATTENDANCE_FILTERS, attendedRecords, attendanceByArtist, attendanceByVenue, attendanceByYear, filterAttendance, venueKey, yearLabel } from '@/domain/attendance';
import { GlassCard } from '@/components/common/GlassCard';
import { PageShell } from '@/components/common/PageShell';
import { RemoteImage } from '@/components/RemoteImage';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { theme } from '@/components/common/theme';

interface Props {
  artists: Artist[];
  filters: AttendanceFilters;
  onChangeFilters: (filters: AttendanceFilters) => void;
  venues: string[];
  onMergeVenue: (source: string, target: string) => void;
  onOpenArtist: (id: string) => void;
  onOpenConcert: (artistId: string, tourId: string, concertId: string) => void;
}
const titleStyle: React.CSSProperties = { fontSize: 15, fontWeight: 900, margin: '0 0 12px', color: theme.colors.text };
const selectStyle: React.CSSProperties = { width: '100%', minWidth: 0, height: 40, padding: '0 9px', border: '1px solid #E5E7EB', borderRadius: 12, background: '#fff', color: theme.colors.text, fontSize: 13 };
const plainButton: React.CSSProperties = { border: 0, background: 'transparent', color: theme.colors.text, cursor: 'pointer', padding: 0, textAlign: 'left', minWidth: 0 };
const linkButton: React.CSSProperties = { ...plainButton, color: '#187DA5', fontSize: 12, fontWeight: 700, flexShrink: 0 };
const emptyStyle: React.CSSProperties = { fontSize: 13, color: theme.colors.textSecondary, textAlign: 'center', padding: '14px 0' };
const labelStyle: React.CSSProperties = { fontSize: 11, color: theme.colors.textSecondary, fontWeight: 700 };
const posterStyle: React.CSSProperties = { width: 44, height: 56, objectFit: 'cover', borderRadius: 8, background: '#E5E7EB', flexShrink: 0 };

function RankList({ rows, selected, onSelect, artists, onOpenArtist }: { rows: AttendanceCount[]; selected: string; onSelect: (key: string) => void; artists?: Artist[]; onOpenArtist?: (id: string) => void }) {
  if (!rows.length) return <div style={emptyStyle}>参戦記録がありません</div>;
  return <div style={{ display: 'grid', gap: 12 }}>
    {rows.map((row, index) => {
      const artist = artists?.find(a => a.id === row.key);
      return <div key={row.key} style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        <span style={{ ...labelStyle, width: 20, flexShrink: 0, textAlign: 'center' }}>{index + 1}</span>
        {artist && <button aria-label={`${row.label}の詳細`} type="button" style={plainButton} onClick={() => onOpenArtist?.(row.key)}><RemoteImage imageUrl={artist.imageUrl} imageId={(artist as Artist & { imageId?: string }).imageId} style={{ ...posterStyle, width: 34, height: 34, display: 'block' }} fallback={<span style={{ ...posterStyle, width: 34, height: 34, display: 'grid', placeItems: 'center' }}>♪</span>} /></button>}
        <button type="button" aria-pressed={selected === row.key} onClick={() => onSelect(selected === row.key ? '' : row.key)} style={{ ...plainButton, flex: 1, padding: '5px 7px', borderRadius: 9, background: selected === row.key ? '#E5F5FC' : 'transparent' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', justifyContent: 'space-between', fontSize: 13, fontWeight: 700 }}><span style={{ overflowWrap: 'anywhere' }}>{row.label}</span><span style={{ flexShrink: 0 }}>{row.count}回</span></div>
          <div style={{ height: 6, borderRadius: 4, background: '#E5E7EB', marginTop: 5 }}><div style={{ height: '100%', width: `${row.count / rows[0].count * 100}%`, borderRadius: 4, background: theme.colors.primary }} /></div>
        </button>
        {artist && <button type="button" style={linkButton} aria-label={`${row.label}の詳細`} onClick={() => onOpenArtist?.(row.key)}>›</button>}
      </div>;
    })}
  </div>;
}

export function AttendancePage({ artists, filters, onChangeFilters, venues, onMergeVenue, onOpenArtist, onOpenConcert }: Props) {
  const records = useMemo(() => attendedRecords(artists), [artists]);
  const years = useMemo(() => attendanceByYear(records), [records]);
  const scoped = useMemo(() => filterAttendance(records, { ...EMPTY_ATTENDANCE_FILTERS, year: filters.year }), [records, filters.year]);
  const artistRanks = attendanceByArtist(scoped);
  const venueRanks = attendanceByVenue(scoped);
  const history = filterAttendance(scoped, filters);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [source, setSource] = useState('');
  const [target, setTarget] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [limit, setLimit] = useState(30);
  const historyRef = useRef<HTMLDivElement>(null);
  const showHistory = () => historyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const change = (next: Partial<AttendanceFilters>) => { setLimit(30); onChangeFilters({ ...filters, ...next }); };
  const changeYear = (year: string) => change({ year });
  const allArtistRanks = attendanceByArtist(records);
  const allVenueRanks = attendanceByVenue(records);
  // Keep selected filters available across navigation, even when the year has no matching performance.
  const artistOptions = allArtistRanks.some(r => r.key === filters.artistId) || !filters.artistId ? allArtistRanks : [...allArtistRanks, { key: filters.artistId, label: artists.find(a => a.id === filters.artistId)?.name || '登録なし', count: 0 }];
  const maxYear = Math.max(1, ...years.map(y => y.count));
  const currentYear = String(new Date().getFullYear());
  return <PageShell disablePadding horizontalPadding="16px">
    <div style={{ display: 'grid', gap: 14, paddingBottom: 120, minWidth: 0 }}>
      <GlassCard padding="18px">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <h2 style={{ ...titleStyle, margin: 0 }}>参戦記録</h2>
          <select aria-label="集計期間" value={filters.year} style={{ ...selectStyle, width: 'auto', maxWidth: '55%' }} onChange={e => changeYear(e.target.value)}>
            <option value="">全期間</option>
            {[...new Set([currentYear, ...years.map(y => y.key), ...(filters.year ? [filters.year] : [])])].sort((a,b) => b.localeCompare(a)).map(y => <option key={y} value={y}>{yearLabel(y)}</option>)}
          </select>
        </div>
        <div style={{ textAlign: 'center', margin: '18px 0' }}>
          <div style={labelStyle}>{filters.year ? `${yearLabel(filters.year)}の参戦回数` : '総参戦回数'}</div>
          <div style={{ fontSize: 42, fontWeight: 900, color: theme.colors.primary, lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' }}>{scoped.length}<span style={{ fontSize: 15, color: theme.colors.textSecondary }}> 回</span></div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 10, textAlign: 'center' }}>
          <div><strong style={{ fontSize: 23 }}>{artistRanks.length}</strong> 組<div style={labelStyle}>アーティスト</div></div>
          <div><strong style={{ fontSize: 23 }}>{venueRanks.filter(r => r.key !== venueKey('')).length}</strong> ヶ所<div style={labelStyle}>会場</div></div>
        </div>
        {(filters.artistId || filters.venue) && <button type="button" onClick={showHistory} style={{ ...linkButton, display: 'block', margin: '14px auto 0', maxWidth: '100%', textAlign: 'center', overflowWrap: 'anywhere' }}>絞り込み中：{[filters.artistId && (artistOptions.find(r => r.key === filters.artistId)?.label || 'アーティスト'), filters.venue && (allVenueRanks.find(r => r.key === filters.venue)?.label || filters.venue.slice(6) || '会場未登録')].filter(Boolean).join(' / ')}・{history.length}回 ›</button>}
      </GlassCard>
      <GlassCard padding="16px">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><h3 style={titleStyle}>年別参戦回数</h3>{filters.year && <button type="button" style={linkButton} onClick={() => changeYear('')}>全期間</button>}</div>
        {years.length ? <div style={{ display: 'flex', overflowX: 'auto', gap: 8, padding: '3px 0 6px' }}>
          {years.map(y => <button key={y.key} type="button" aria-pressed={filters.year === y.key} aria-label={`${y.label} ${y.count}回`} onClick={() => changeYear(filters.year === y.key ? '' : y.key)} style={{ ...plainButton, flex: '1 0 48px', maxWidth: 100, display: 'grid', gridTemplateRows: '104px auto', textAlign: 'center', alignItems: 'end', gap: 5 }}>
            <div style={{ height: 104, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', gap: 4 }}><span style={{ fontSize: 12, fontWeight: 800 }}>{y.count}</span><div style={{ width: '65%', height: `${Math.max(3, y.count / maxYear * 82)}px`, background: !filters.year || filters.year === y.key ? theme.colors.primary : '#CBD5E1', borderRadius: '5px 5px 0 0' }} /></div>
            <span style={{ ...labelStyle, color: filters.year === y.key ? '#187DA5' : theme.colors.textSecondary }}>{y.label}</span>
          </button>)}
        </div> : <div style={emptyStyle}>参戦済みの公演がありません</div>}
      </GlassCard>
      <GlassCard padding="16px"><h3 style={titleStyle}>アーティスト別</h3><RankList rows={artistRanks} selected={filters.artistId} onSelect={artistId => { change({ artistId }); showHistory(); }} artists={artists} onOpenArtist={onOpenArtist}/></GlassCard>
      <GlassCard padding="16px">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}><h3 style={titleStyle}>会場別</h3><button type="button" style={linkButton} onClick={() => setMergeOpen(v => !v)}>{mergeOpen ? '閉じる' : '会場名の統合'}</button></div>
        <RankList rows={venueRanks} selected={filters.venue} onSelect={venue => { change({ venue }); showHistory(); }}/>
        {mergeOpen && <div style={{ display: 'grid', gap: 8, borderTop: '1px solid #E5E7EB', paddingTop: 14, marginTop: 14 }}>
          <div style={labelStyle}>同じ会場の表記を統一します。すべての公演・共通会場名を変更します。</div>
          <label style={labelStyle}>統合元<select style={selectStyle} value={source} onChange={e => setSource(e.target.value)}><option value="">会場を選択</option>{venues.map(v => <option key={v} value={v}>{v}</option>)}</select></label>
          <label style={labelStyle}>統合先<select style={selectStyle} value={target} onChange={e => setTarget(e.target.value)}><option value="">会場を選択</option>{venues.filter(v => v !== source).map(v => <option key={v} value={v}>{v}</option>)}</select></label>
          <button type="button" disabled={!source || !target || source === target || !venues.includes(source) || !venues.includes(target)} onClick={() => setConfirm(true)} style={{ ...selectStyle, fontWeight: 800, color: '#187DA5', opacity: !source || !target || source === target ? .5 : 1 }}>会場名を統合</button>
        </div>}
      </GlassCard>
      <div ref={historyRef} style={{ scrollMarginTop: 100, minWidth: 0 }}>
      <GlassCard padding="16px">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><h3 style={titleStyle}>参戦履歴 <span style={labelStyle}>{history.length}公演</span></h3><button type="button" style={linkButton} onClick={() => change({ artistId: '', venue: '' })}>絞り込み解除</button></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 8, marginBottom: 12 }}>
          <select style={selectStyle} aria-label="アーティスト絞り込み" value={filters.artistId} onChange={e => change({ artistId: e.target.value })}><option value="">全アーティスト</option>{artistOptions.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}</select>
          <select style={selectStyle} aria-label="会場絞り込み" value={filters.venue} onChange={e => change({ venue: e.target.value })}><option value="">全会場</option>{allVenueRanks.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}{filters.venue && !allVenueRanks.some(r => r.key === filters.venue) && <option value={filters.venue}>{filters.venue.slice(6) || '会場未登録'}</option>}</select>
        </div>
        {!history.length && <div style={emptyStyle}>該当する参戦記録がありません</div>}
        {history.slice(0, limit).map(r => <button key={r.key} type="button" onClick={() => onOpenConcert(r.artist.id, r.tour.id, r.concert.id)} style={{ ...plainButton, width: '100%', display: 'flex', gap: 10, alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #E5E7EB' }}>
          <RemoteImage imageUrl={r.tour.imageUrl || r.artist.imageUrl} imageId={(r.tour as typeof r.tour & { imageId?: string }).imageId} style={posterStyle} fallback={<span style={{ ...posterStyle, display: 'grid', placeItems: 'center' }}>♪</span>}/>
          <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}><div style={labelStyle}>{r.date ? r.date.replace(/-/g, '.') : '日付未登録'}</div><div style={{ fontSize: 14, fontWeight: 800 }}>{r.artist.name}</div><div style={{ fontSize: 12 }}>{r.tour.name}</div><div style={labelStyle}>{r.concert.venue?.trim() || '会場未登録'}</div></div><span style={{ color: theme.colors.primary, flexShrink: 0 }}>›</span>
        </button>)}
        {history.length > limit && <button type="button" style={{ ...linkButton, display: 'block', margin: '14px auto 0' }} onClick={() => setLimit(n => n + 30)}>もっと見る（残り{history.length - limit}件）</button>}
      </GlassCard>
      </div>
      <div style={labelStyle}>参戦済みの公演のみ集計しています。参戦予定・抽選中・見送は含みません。</div>
    </div>
    <ConfirmDialog isOpen={confirm} title="会場名の統合" message={`「${source}」を「${target}」に統合します。過去・今後の公演および共通情報の会場名が変更されます。よろしいですか？`} confirmLabel="統合する" onClose={() => setConfirm(false)} onConfirm={() => { if (source && target && source !== target && venues.includes(source) && venues.includes(target)) { onMergeVenue(source, target); setSource(''); setTarget(''); setMergeOpen(false); } }} />
  </PageShell>;
}
