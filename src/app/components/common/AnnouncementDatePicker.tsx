import React, { useState } from 'react';
import { NativeDateTimeInput } from '@/components/common/nativeDateInput';
import { datePrecision, exactDateKey, type DatePrecision } from '@/domain/partialDate';
import { theme } from '@/components/common/theme';

const options: { value: DatePrecision; label: string }[] = [
  { value: 'day', label: '年月日' }, { value: 'month', label: '年月' },
  { value: 'year', label: '年' }, { value: 'unknown', label: '未定' },
];

export function AnnouncementDatePicker({ value, onChange, style, placeholder = '日付' }: {
  value?: string | null; onChange: (value: string) => void; style?: React.CSSProperties; placeholder?: string;
}) {
  const [mode, setMode] = useState<DatePrecision>(() => datePrecision(value));
  const [lastValue, setLastValue] = useState(value || '');
  // Synchronize external changes (e.g. clearing a form), but keep the chosen precision while entering an empty field.
  if ((value || '') !== lastValue) {
    setLastValue(value || '');
    setMode(datePrecision(value));
  }
  const emit = (next: string, selectedMode = mode) => {
    setLastValue(next);
    setMode(selectedMode);
    onChange(next);
  };
  const year = value?.match(/^\d{4}/)?.[0] || '';
  const month = value?.match(/^\d{4}[-/.](\d{1,2})/)?.[1]?.padStart(2, '0') || '';
  const selectStyle: React.CSSProperties = { ...style, flex: 1, width: '100%', minWidth: 0, maxWidth: '100%', boxSizing: 'border-box', minHeight: 42, padding: '0 8px', color: theme.colors.text, background: 'white', border: '1px solid rgba(15,23,42,0.1)', borderRadius: 12 };
  const currentYear = new Date().getFullYear();
  const years = Array.from(new Set([...Array.from({ length: 151 }, (_, i) => String(currentYear - 100 + i)), ...(year ? [year] : [])])).sort();
  const changeMode = (next: DatePrecision) => {
    if (next === 'unknown') emit('', next);
    else if (next === 'year') emit(year, next);
    else if (next === 'month') emit(year && month ? `${year}-${month}` : year, next);
    else { setMode(next); } // Keep known year/month until an actual complete date is chosen.
  };
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, width: '100%' }}>
    <select aria-label={`${placeholder}の精度`} style={selectStyle} value={mode} onChange={e => changeMode(e.target.value as DatePrecision)}>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
    {mode === 'day' && <NativeDateTimeInput type="date" aria-label={placeholder} value={exactDateKey(value)} onChange={next => { if (next || datePrecision(value) === 'day') emit(next, next ? 'day' : 'unknown'); }} style={style} />}
    {(mode === 'year' || mode === 'month') && <div style={{ display: 'flex', gap: 6, minWidth: 0 }}>
      <select aria-label={`${placeholder}の年`} value={year} style={selectStyle} onChange={e => emit(e.target.value ? (mode === 'month' && month ? `${e.target.value}-${month}` : e.target.value) : '', mode)}>
        <option value="">年を選択</option>{years.map(y => <option key={y} value={y}>{y}年</option>)}
      </select>
      {mode === 'month' && <select aria-label={`${placeholder}の月`} value={month} disabled={!year} style={selectStyle} onChange={e => emit(e.target.value ? `${year}-${e.target.value}` : year, 'month')}>
        <option value="">月を選択</option>{Array.from({ length: 12 }, (_, i) => <option key={i} value={String(i+1).padStart(2,'0')}>{i+1}月</option>)}
      </select>}
    </div>}
    {mode === 'day' && value && !exactDateKey(value) && <span style={{ fontSize: 11, color: theme.colors.textSecondary }}>日付確定までは現在の予定を保持します</span>}
  </div>;
}
