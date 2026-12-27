import { AnnouncementDatePicker } from '@/components/common/AnnouncementDatePicker';
import { datePrecision, formatAnnouncementDate } from '@/domain/partialDate';
import React, { useState, useEffect } from 'react';
import { GlassCard } from '@/components/common/GlassCard';
import { TagSelectInput } from '@/components/common/TagSelectInput';
import { NativeDateTimeInput } from '@/components/common/nativeDateInput';
import { theme } from '@/components/common/theme';
import type { ConcertLotteryRound, Tour } from '@/domain/types';
import { applyLotteryRound, getConcertDefaults, isRoundEligible, makeConcert, newConcertId, type RoundStatus } from '@/domain/concertGroups';

const inputStyle: React.CSSProperties = { width: '100%', minWidth: 0, boxSizing: 'border-box', padding: 10, borderRadius: 12, border: '1px solid rgba(0,0,0,0.08)', background: 'white', fontSize: 14 };
const buttonStyle: React.CSSProperties = { ...inputStyle, color: theme.colors.primary, fontWeight: 700, cursor: 'pointer' };
const grid: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 8 };
const labelStyle: React.CSSProperties = { fontSize: 12, fontWeight: 700, color: theme.colors.textSecondary };
const Field = ({ label, children }: { label: string; children: React.ReactNode }) => <label style={{ ...labelStyle, display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>{label}{children}</label>;
const emptyRound = (tour: Tour): ConcertLotteryRound => ({ id: newConcertId(), lotteryName: '', saleAt: null, deadlineAt: null, resultAt: null, price: getConcertDefaults(tour).price, saleLink: getConcertDefaults(tour).saleLink });

export function ConcertGroupEditor({ tour, onChange, onDraftChange, venues, onAddVenue }: { tour: Tour; onChange: (fn: (prev: Tour) => Tour) => void; onDraftChange: (dirty: boolean) => void; venues: string[]; onAddVenue?: (venue: string) => void }) {
  const defaults = getConcertDefaults(tour);
  const [dates, setDates] = useState(['']);
  const [round, setRound] = useState<ConcertLotteryRound>(() => emptyRound(tour));
  const [selected, setSelected] = useState<string[]>([]);
  const [status, setStatus] = useState<RoundStatus>('抽選中');
  const [notice, setNotice] = useState('');
  const [showRound, setShowRound] = useState(false);
  const [roundDirty, setRoundDirty] = useState(false);
  const hasDraft = dates.some(Boolean) || roundDirty;
  useEffect(() => { onDraftChange(hasDraft); }, [hasDraft, onDraftChange]);
  const [showDefaults, setShowDefaults] = useState(true);
  const [defaultIds, setDefaultIds] = useState<string[]>([]);
  const setDefaults = (patch: Partial<typeof defaults>) => onChange(prev => ({ ...prev, concertDefaults: { ...getConcertDefaults(prev), ...patch } }));
  const patchRound = (patch: Partial<ConcertLotteryRound>) => { if ((Object.keys(patch) as (keyof ConcertLotteryRound)[]).every(k => (patch[k] || null) === (round[k] || null))) return; setRound(r => ({ ...r, ...patch })); setRoundDirty(true); };
  const eligible = tour.concerts.filter(c => isRoundEligible(c, round.id));
  const targets = selected.filter(id => eligible.some(c => c.id === id));
  const selectableDefaults = tour.concerts.filter(c => c.status !== '参戦予定' && c.status !== '参戦済み' && c.status !== '抽選中');
  const toggle = (ids: string[], id: string, checked: boolean) => checked ? [...new Set([...ids, id])] : ids.filter(x => x !== id);
  const addDates = () => {
    const valid = dates.filter(d => datePrecision(d) !== 'unknown');
    if (!valid.length) return;
    onChange(prev => ({ ...prev, concertDefaults: getConcertDefaults(prev), concerts: [...prev.concerts, ...valid.map(d => makeConcert(prev, d))] }));
    setDates(['']); setNotice(`${valid.length}件の日程を追加しました。`);
  };
  const applyRound = () => {
    if (!targets.length || !round.lotteryName.trim()) return;
    onChange(prev => applyLotteryRound(prev, { ...round, lotteryName: round.lotteryName.trim() }, targets, status));
    setRoundDirty(false); setSelected([]); setNotice(`${targets.length}件に抽選情報を設定しました。下の保存ボタンで確定してください。`);
    setRound(emptyRound(tour));
  };
  return <section style={{ marginBottom: theme.spacing.xl, display: 'flex', flexDirection: 'column', gap: 12 }}>
    <GlassCard padding={theme.spacing.md} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <button type="button" onClick={() => setShowDefaults(v => !v)} style={{ ...buttonStyle, textAlign: 'left' }}>公演共通情報 {showDefaults ? '▲' : '▼'}</button>
      {showDefaults && <>
        <div style={labelStyle}>新規日程に引き継ぐ初期値です。既存公演は自動変更しません。</div>
        <Field label="会場"><TagSelectInput value={defaults.venue} onChange={venue => setDefaults({ venue })} candidates={venues} onAddCandidate={onAddVenue} placeholder="会場を入力" /></Field>
        <Field label="チケット価格"><input type="number" min={0} style={inputStyle} value={defaults.price || ''} onChange={e => setDefaults({ price: Number(e.target.value) })} /></Field>
        <Field label="販売サイトURL"><input type="url" style={inputStyle} value={defaults.saleLink} onChange={e => setDefaults({ saleLink: e.target.value })}/></Field>
        {selectableDefaults.length > 0 && <details><summary style={labelStyle}>既存の公演に共通情報を反映</summary>
          {selectableDefaults.map(c => <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, fontSize: 13 }}><input type="checkbox" checked={defaultIds.includes(c.id)} onChange={e => setDefaultIds(v => toggle(v,c.id,e.target.checked))}/>{formatAnnouncementDate(c.concertAt || c.date)}　{c.venue}　{c.status}</label>)}
          <button type="button" style={{ ...buttonStyle, marginTop: 8 }} disabled={!defaultIds.some(id => selectableDefaults.some(c => c.id === id))} onClick={() => { onChange(prev => ({ ...prev, concerts: prev.concerts.map(c => defaultIds.includes(c.id) && selectableDefaults.some(x => x.id === c.id) ? { ...c, ...getConcertDefaults(prev) } : c) })); setDefaultIds([]); setNotice('選択した公演に共通情報を反映しました。'); }}>選択した公演に反映（会場・価格・URL）</button>
        </details>}
      </>}
    </GlassCard>
    <GlassCard padding={theme.spacing.md} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontWeight: 700, fontSize: 14 }}>公演日程の一括追加</div>
      <div style={labelStyle}>日付のみで追加できます。開場・開演時刻は後から入力可能。</div>
      {dates.map((date, i) => <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', minWidth: 0 }}><div style={{ flex: 1, minWidth: 0 }}><AnnouncementDatePicker value={date} onChange={value => setDates(prev => prev.map((d,j) => j === i ? value : d))} style={inputStyle} placeholder="公演日"/></div><button type="button" aria-label="日程を削除" style={{ ...buttonStyle, width: 'auto' }} onClick={() => setDates(prev => prev.length === 1 ? [''] : prev.filter((_,j) => j !== i))}>×</button></div>)}
      <div style={grid}><button type="button" style={buttonStyle} onClick={() => setDates(v => [...v, ''])}>＋ 日程追加</button><button type="button" style={buttonStyle} disabled={!dates.some(Boolean)} onClick={addDates}>公演一覧に追加</button></div>
    </GlassCard>
    <GlassCard padding={theme.spacing.md} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <button type="button" style={{ ...buttonStyle, textAlign: 'left' }} onClick={() => { if (!showRound && !roundDirty && !tour.lotteryRounds?.some(r => r.id === round.id)) setRound(emptyRound(tour)); setShowRound(v => !v); }}>共通抽選・販売情報 {showRound ? '▲' : '▼'} ({tour.lotteryRounds?.length || 0})</button>
      {showRound && <>
        <div style={labelStyle}>抽選情報を一度入力し、対象日程を選択してください。過去の当落履歴は残ります。</div>
        <Field label="抽選回"><select style={inputStyle} value={tour.lotteryRounds?.some(r => r.id === round.id) ? round.id : ''} onChange={e => { const r = tour.lotteryRounds?.find(x => x.id === e.target.value); setRound(r ? { ...r } : emptyRound(tour)); setSelected(r ? tour.concerts.filter(c => c.lotteryRoundId === r.id && isRoundEligible(c,r.id) && c.status !== '見送').map(c => c.id) : []); setRoundDirty(false); const linked = r && tour.concerts.find(c => c.lotteryRoundId === r.id && ['発売前','検討中','抽選中'].includes(c.status)); if (linked) setStatus(linked.status as RoundStatus); }}><option value="">新しい抽選</option>{(tour.lotteryRounds || []).map(r => <option key={r.id} value={r.id}>{r.lotteryName} {r.resultAt || r.saleAt || ''}</option>)}</select></Field>
        <Field label="抽選名"><input style={inputStyle} value={round.lotteryName} placeholder="FC先行" onChange={e => patchRound({ lotteryName: e.target.value })}/></Field>
        <div style={grid}>
          <Field label="発売・受付開始"><NativeDateTimeInput type="datetime-local" value={round.saleAt} onChange={saleAt => patchRound({ saleAt })} style={inputStyle} allowClear={false}/></Field>
          <Field label="申込締切"><NativeDateTimeInput type="datetime-local" value={round.deadlineAt} onChange={deadlineAt => patchRound({ deadlineAt })} style={inputStyle} allowClear={false}/></Field>
          <Field label="当落発表"><NativeDateTimeInput type="datetime-local" value={round.resultAt} onChange={resultAt => patchRound({ resultAt })} style={inputStyle} allowClear={false}/></Field>
          <Field label="チケット価格"><input type="number" min={0} style={inputStyle} value={round.price || ''} onChange={e => patchRound({ price: Number(e.target.value) })}/></Field>
        </div>
        <Field label="販売サイトURL"><input type="url" style={inputStyle} value={round.saleLink} onChange={e => patchRound({ saleLink: e.target.value })}/></Field>
        <Field label="反映後のステータス"><select style={inputStyle} value={status} onChange={e => { setStatus(e.target.value as RoundStatus); setRoundDirty(true); }}><option>発売前</option><option>検討中</option><option>抽選中</option></select></Field>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', ...labelStyle }}><span>対象公演 ({targets.length}件)</span><button type="button" style={{ ...buttonStyle, width: 'auto', padding: '4px 8px' }} onClick={() => { setSelected(targets.length === eligible.length ? [] : eligible.map(c => c.id)); setRoundDirty(true); }}>全選択 / 解除</button></div>
        {tour.concerts.map(c => <label key={c.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, opacity: isRoundEligible(c, round.id) ? 1 : .5 }}><input type="checkbox" disabled={!isRoundEligible(c, round.id)} checked={targets.includes(c.id)} onChange={e => { setSelected(v => toggle(v,c.id,e.target.checked)); setRoundDirty(true); }}/><span>{formatAnnouncementDate(c.concertAt || c.date)}　{c.venue}　{c.status}</span></label>)}
        <button type="button" style={buttonStyle} disabled={!targets.length || !round.lotteryName.trim()} onClick={applyRound}>選択した公演に反映</button>
        <button type="button" style={buttonStyle} onClick={() => { setRound(emptyRound(tour)); setSelected([]); setRoundDirty(false); }}>抽選入力をリセット</button>
        {!!tour.lotteryRounds?.length && <details>
          <summary style={labelStyle}>抽選回別の履歴</summary>
          {tour.lotteryRounds.map(r => <div key={r.id} style={{ marginTop: 12, borderTop: '1px solid rgba(0,0,0,.08)', paddingTop: 8 }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>{r.lotteryName || '抽選名未設定'}</div>
            <div style={labelStyle}>{r.resultAt || '結果日時未設定'}</div>
            {tour.concerts.flatMap(c => {
              const history = (c.lotteryHistory || []).filter(h => h.roundId === r.id);
              return history.length ? history.map(h => <div key={`${c.id}-${h.id}`} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, marginTop: 5 }}><span>{formatAnnouncementDate(c.concertAt || c.date)}　{c.venue}</span><span>{h.result === 'WON' ? '当選' : '落選'}</span></div>) : c.lotteryRoundId === r.id ? [<div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, marginTop: 5 }}><span>{formatAnnouncementDate(c.concertAt || c.date)}　{c.venue}</span><span>{c.status}</span></div>] : [];
            })}
          </div>)}
        </details>}
      </>}
    </GlassCard>
    {notice && <div role="status" style={labelStyle}>{notice}</div>}
  </section>;
}
