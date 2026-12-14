import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { theme } from '@/components/common/theme';
import { Icons, IconButton } from '@/components/common/IconButton';
import { NativeDateTimeInput } from '@/components/common/nativeDateInput';
import { FormField } from '@/components/detail/FormSection';
import type { Exhibition, ExhibitionClosedDay, ExhibitionSpecialHours } from '@/domain/types';
import { dateKey, describeTargets, getClosedRules, groupSpecialHours, ruleKey, weekdayKey, WEEKDAYS } from '@/domain/exhibitionSchedule';
import type { RuleTarget } from '@/domain/exhibitionSchedule';

const newId = () => `schedule-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
const labelStyle: React.CSSProperties = { fontSize: 12, color: theme.colors.textSecondary, fontWeight: 700 };
const stack: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 };
const inputStyle: React.CSSProperties = { width: '100%', minWidth: 0, boxSizing: 'border-box', minHeight: 44, borderRadius: 14, border: '1px solid rgba(15,23,42,.08)', background: 'rgba(255,255,255,.9)', padding: '0 10px', fontSize: 14 };
const buttonStyle: React.CSSProperties = { border: '1px solid rgba(15,23,42,.08)', background: 'rgba(255,255,255,.75)', borderRadius: 12, padding: '9px 12px', color: theme.colors.text, fontSize: 13, fontWeight: 700, cursor: 'pointer', minHeight: 40 };
const addStyle: React.CSSProperties = { ...buttonStyle, width: '100%', color: '#177B9F', background: 'rgba(83,190,232,.10)' };
const summaryStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 6, border: '1px solid rgba(15,23,42,.08)', borderRadius: 12, padding: '8px 10px', background: 'rgba(255,255,255,.34)', minWidth: 0 };

function WeekdayButtons({ values, onChange }: { values: string[]; onChange: (values: string[]) => void }) {
  return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,minmax(0,1fr))', gap: 4 }}>
    {WEEKDAYS.map(day => {
      const selected = values.includes(day);
      return <button key={day} type="button" aria-label={`${day}曜日`} aria-pressed={selected} onClick={() => onChange(selected ? values.filter(v => v !== day) : [...values, day])} style={{ ...buttonStyle, padding: '8px 0', minWidth: 0, background: selected ? theme.colors.primary : 'rgba(255,255,255,.78)', color: selected ? '#fff' : theme.colors.text, borderColor: selected ? theme.colors.primary : 'rgba(15,23,42,.08)' }}>{day}</button>;
    })}
  </div>;
}

type EditorKind = 'special' | 'closed' | 'open';
type EditState = { kind: EditorKind; rules: ExhibitionClosedDay[]; type: RuleTarget['type']; startTime?: string; endTime?: string; };
type RuleResult = { targets: RuleTarget[]; startTime: string; endTime: string };

function RuleDialog({ edit, initialDate, onCancel, onApply }: { edit: EditState; initialDate: string; onCancel: () => void; onApply: (result: RuleResult) => void }) {
  const [type, setType] = useState(edit.type);
  const [weekdays, setWeekdays] = useState(() => edit.rules.filter(r => r.type === 'weekday').map(r => weekdayKey(r.dateOrWeekday)).filter(Boolean));
  const [dates, setDates] = useState(() => [...new Set(edit.rules.filter(r => r.type === 'date').map(r => dateKey(r.dateOrWeekday)).filter(Boolean))].sort());
  const [pendingDate, setPendingDate] = useState('');
  const [rangeStart, setRangeStart] = useState(() => dateKey(edit.rules.find(r => r.type === 'range')?.dateOrWeekday) || initialDate);
  const [rangeEnd, setRangeEnd] = useState(() => dateKey(edit.rules.find(r => r.type === 'range')?.endDate) || initialDate);
  const [startTime, setStartTime] = useState(edit.startTime || '');
  const [endTime, setEndTime] = useState(edit.endTime || '');
  const [error, setError] = useState('');
  const title = edit.kind === 'special' ? '特別時間' : edit.kind === 'open' ? '例外開館日' : '休館日';
  const allDates = [...new Set([...dates, dateKey(pendingDate)].filter(Boolean))].sort();
  const appendDate = () => {
    if (!dateKey(pendingDate)) { setError('日付を選択してください。'); return; }
    setDates(allDates); setPendingDate(''); setError('');
  };
  const apply = () => {
    let targets: RuleTarget[] = [];
    if (type === 'weekday') targets = WEEKDAYS.filter(d => weekdays.includes(d)).map(d => ({ type, dateOrWeekday: d }));
    else if (type === 'date') targets = allDates.map(d => ({ type, dateOrWeekday: d }));
    else {
      const start = dateKey(rangeStart), end = dateKey(rangeEnd);
      if (!start || !end || start > end) { setError('開始日と終了日を正しく指定してください。'); return; }
      targets = [{ type, dateOrWeekday: start, endDate: end }];
    }
    if (!targets.length) { setError('対象日を1件以上選択してください。'); return; }
    if (edit.kind === 'special') {
      if (!startTime && !endTime) { setError('開館時間または閉館時間を入力してください。'); return; }
      if (startTime && endTime && startTime >= endTime) { setError('閉館時間は開館時間より後に設定してください。'); return; }
    }
    onApply({ targets, startTime, endTime });
  };
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') onCancel(); };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [onCancel]);
  return createPortal(
    <div style={{ position: 'fixed', inset: 0, zIndex: 3100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,.38)', backdropFilter: 'blur(4px)', padding: 16, boxSizing: 'border-box' }}>
      <div role="dialog" aria-modal="true" aria-label={title} style={{ ...stack, width: '100%', maxWidth: 440, maxHeight: 'calc(100dvh - 32px)', overflowY: 'auto', background: '#f8fafc', borderRadius: 24, padding: 18, boxSizing: 'border-box', boxShadow: theme.shadows.pop }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><strong style={{ fontSize: 17 }}>{title}</strong><button type="button" onClick={onCancel} style={buttonStyle} aria-label="閉じる">×</button></div>
        {edit.kind === 'special' && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 8 }}>
          <div style={stack}><span style={labelStyle}>開館時間</span><NativeDateTimeInput type="time" value={startTime} onChange={setStartTime} style={inputStyle} allowClear={false} aria-label="開館時間" />{startTime && <button type="button" onClick={() => setStartTime('')} style={{ ...buttonStyle, padding: 4, minHeight: 30, fontSize: 11 }}>通常時間に戻す</button>}</div>
          <div style={stack}><span style={labelStyle}>閉館時間</span><NativeDateTimeInput type="time" value={endTime} onChange={setEndTime} style={inputStyle} allowClear={false} aria-label="閉館時間" />{endTime && <button type="button" onClick={() => setEndTime('')} style={{ ...buttonStyle, padding: 4, minHeight: 30, fontSize: 11 }}>通常時間に戻す</button>}</div>
          <div style={{ ...labelStyle, gridColumn: '1 / -1' }}>未入力の時間は通常時間を使用します。</div>
        </div>}
        <span style={labelStyle}>対象日</span>
        {edit.kind === 'special' && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 5 }}>
          {([['weekday','曜日指定'], ['date','日付指定'], ['range','期間指定']] as const).map(([key, text]) => <button type="button" key={key} aria-pressed={type === key} style={{ ...buttonStyle, padding: '8px 3px', background: type === key ? theme.colors.primary : '#fff', color: type === key ? '#fff' : theme.colors.text }} onClick={() => { setType(key); setError(''); }}>{text}</button>)}
        </div>}
        {type === 'weekday' && <WeekdayButtons values={weekdays} onChange={setWeekdays} />}
        {type === 'date' && <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {dates.map(d => <button type="button" key={d} aria-label={`${d}を削除`} onClick={() => setDates(old => old.filter(v => v !== d))} style={{ ...buttonStyle, minHeight: 32, padding: '5px 8px' }}>{d.replace(/-/g,'/')} ×</button>)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ flex: 1, minWidth: 0 }}><NativeDateTimeInput type="date" value={pendingDate} onChange={setPendingDate} style={inputStyle} allowClear={false} aria-label="追加する日付" /></div>
            <button type="button" style={{ ...buttonStyle, flexShrink: 0 }} onClick={appendDate}>＋ 追加</button>
          </div>
          <span style={labelStyle}>{allDates.length}日選択中・連続しない日付も追加できます。</span>
        </>}
        {type === 'range' && <div style={stack}>
          <span style={labelStyle}>開始日</span><NativeDateTimeInput type="date" value={rangeStart} onChange={setRangeStart} style={inputStyle} allowClear={false} aria-label="開始日" />
          <span style={labelStyle}>終了日（当日を含む）</span><NativeDateTimeInput type="date" value={rangeEnd} onChange={setRangeEnd} style={inputStyle} allowClear={false} aria-label="終了日" />
        </div>}
        {error && <div role="alert" style={{ fontSize: 13, color: theme.colors.warning }}>{error}</div>}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 5 }}>
          <button type="button" onClick={onCancel} style={buttonStyle}>キャンセル</button>
          <button type="button" onClick={apply} style={{ ...buttonStyle, background: theme.colors.primary, borderColor: theme.colors.primary, color: '#fff' }}>反映</button>
        </div>
      </div>
    </div>, document.body,
  );
}

function SummaryRow({ text, secondary, onEdit, onDelete }: { text: string; secondary?: string; onEdit: () => void; onDelete: () => void }) {
  return <div style={summaryStyle}>
    <button type="button" onClick={onEdit} style={{ flex: 1, minWidth: 0, border: 'none', background: 'none', textAlign: 'left', padding: '5px 0', overflowWrap: 'anywhere', cursor: 'pointer', color: theme.colors.text }}>
      <div style={{ fontSize: secondary ? 12 : 13, fontWeight: 600, color: secondary ? theme.colors.textSecondary : theme.colors.text }}>{text}</div>
      {secondary && <div style={{ fontSize: 14, fontWeight: 700, marginTop: 3 }}>{secondary}</div>}
    </button>
    <IconButton title="編集" icon={<Icons.Edit width={15} height={15}/>} size={32} onClick={onEdit} style={{ flexShrink: 0 }}/>
    <IconButton title="削除" icon={<Icons.Trash width={15} height={15}/>} size={32} onClick={onDelete} style={{ flexShrink: 0 }}/>
  </div>;
}

export const ExhibitionScheduleEditor: React.FC<{ exhibition: Exhibition; onChange: (patch: Partial<Exhibition>) => void }> = ({ exhibition, onChange }) => {
  const [edit, setEdit] = useState<EditState | null>(null);
  const closed = getClosedRules(exhibition);
  const weekly = closed.filter(r => r.type === 'weekday');
  const specific = closed.filter(r => r.type === 'date');
  const ranges = closed.filter(r => r.type === 'range');
  const special = exhibition.specialHours || [];
  const exceptions: ExhibitionClosedDay[] = (exhibition.exceptionalOpenDates || []).map((date, i) => ({ id: `open-${i}`, type: 'date', dateOrWeekday: date }));
  const setClosed = (rules: ExhibitionClosedDay[]) => onChange({ closedDays: rules, closedDates: [] });
  const startEdit = (kind: EditorKind, type: RuleTarget['type'], rules: ExhibitionClosedDay[] = []) => {
    const first = kind === 'special' ? rules[0] as ExhibitionSpecialHours | undefined : undefined;
    setEdit({ kind, type, rules, startTime: first?.startTime, endTime: first?.endTime });
  };
  const remove = (rules: ExhibitionClosedDay[], deleted: ExhibitionClosedDay[]) => {
    const ids = new Set(deleted.map(r => r.id));
    return rules.filter(r => !ids.has(r.id));
  };
  const deleteSpecial = (group: ExhibitionSpecialHours[]) => {
    const ids = new Set(group.map(r => r.id));
    onChange({ specialHours: special.filter(r => !ids.has(r.id)) });
  };
  const apply = ({ targets, startTime, endTime }: RuleResult) => {
    if (!edit) return;
    const ids = new Set(edit.rules.map(r => r.id));
    const newRules = targets.map(t => ({ ...t, id: edit.rules.find(r => ruleKey(r) === ruleKey(t))?.id || newId() }));
    if (edit.kind === 'special') {
      const unchanged = edit.rules.length === newRules.length && edit.startTime === startTime && edit.endTime === endTime && newRules.every(r => edit.rules.some(old => ruleKey(r) === ruleKey(old)));
      if (!unchanged) {
        const keys = new Set(newRules.map(ruleKey));
        onChange({ specialHours: [...special.filter(r => !ids.has(r.id) && !(r.startTime === startTime && r.endTime === endTime && keys.has(ruleKey(r)))), ...newRules.map(r => ({ ...r, startTime, endTime }))] });
      }
    } else if (edit.kind === 'closed') {
      const remaining = remove(closed, edit.rules);
      const existingKeys = new Set(remaining.map(ruleKey));
      setClosed([...remaining, ...newRules.filter(r => !existingKeys.has(ruleKey(r)))]);
    } else {
      onChange({ exceptionalOpenDates: [...new Set([...exceptions.filter(r => !ids.has(r.id)).map(r => r.dateOrWeekday), ...newRules.map(r => r.dateOrWeekday)])].sort() });
    }
    setEdit(null);
  };
  return <>
    <FormField label="特別時間">
      <div style={stack}>
        {groupSpecialHours(special).map(group => <SummaryRow key={group[0].id} text={describeTargets(group)} secondary={`${group[0].startTime || '通常'} 〜 ${group[0].endTime || '通常'}`} onEdit={() => startEdit('special', group[0].type, group)} onDelete={() => deleteSpecial(group)} />)}
        <button type="button" style={addStyle} onClick={() => startEdit('special', 'date')}>＋ 特別時間を追加</button>
        {special.length > 0 && <span style={labelStyle}>日付指定 ＞ 期間指定 ＞ 曜日指定。同じ優先度では後から設定した内容が優先されます。</span>}
      </div>
    </FormField>
    <FormField label="休館日">
      <div style={stack}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600 }}><input type="checkbox" checked={!!exhibition.noClosedDays} onChange={e => onChange({ noClosedDays: e.target.checked })}/>会期中無休</label>
        {!exhibition.noClosedDays && <>
          <span style={labelStyle}>曜日指定</span>
          <WeekdayButtons values={weekly.map(r => weekdayKey(r.dateOrWeekday)).filter(Boolean)} onChange={values => {
            const retained = closed.filter(r => r.type !== 'weekday' || !weekdayKey(r.dateOrWeekday) || values.includes(weekdayKey(r.dateOrWeekday)));
            const added = WEEKDAYS.filter(d => values.includes(d) && !weekly.some(r => weekdayKey(r.dateOrWeekday) === d)).map(d => ({ id: newId(), type: 'weekday' as const, dateOrWeekday: d }));
            setClosed([...retained, ...added]);
          }}/>
          {weekly.some(r => weekdayKey(r.dateOrWeekday)) && <span style={labelStyle}>{describeTargets(weekly.filter(r => weekdayKey(r.dateOrWeekday)))}</span>}
          {weekly.filter(r => !weekdayKey(r.dateOrWeekday)).map(r => <SummaryRow key={r.id} text={describeTargets([r])} onEdit={() => startEdit('closed', 'weekday', [r])} onDelete={() => setClosed(remove(closed, [r]))}/>)}
          <span style={labelStyle}>日付指定</span>
          {specific.length > 0 && <SummaryRow text={describeTargets(specific)} onEdit={() => startEdit('closed','date',specific)} onDelete={() => setClosed(remove(closed,specific))}/>}
          <button type="button" style={addStyle} onClick={() => startEdit('closed','date',specific)}>＋ 日付追加</button>
          <span style={labelStyle}>期間指定</span>
          {ranges.map(r => <SummaryRow key={r.id} text={describeTargets([r])} onEdit={() => startEdit('closed','range',[r])} onDelete={() => setClosed(remove(closed,[r]))}/>)}
          <button type="button" style={addStyle} onClick={() => startEdit('closed','range')}>＋ 期間追加</button>
          <span style={labelStyle}>例外開館日（曜日・期間休館の例外）</span>
          {exceptions.length > 0 && <SummaryRow text={describeTargets(exceptions)} onEdit={() => startEdit('open','date',exceptions)} onDelete={() => onChange({ exceptionalOpenDates: [] })}/>}
          <button type="button" style={addStyle} onClick={() => startEdit('open','date',exceptions)}>＋ 例外開館日を追加</button>
          <span style={labelStyle}>日付指定の休館は最優先です。特別時間だけでは休館を解除しません。</span>
        </>}
      </div>
    </FormField>
    {edit && <RuleDialog edit={edit} initialDate={dateKey(exhibition.startDate)} onCancel={() => setEdit(null)} onApply={apply}/>}
  </>;
};
