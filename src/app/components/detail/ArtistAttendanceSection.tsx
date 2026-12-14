import React from 'react';
import type { Artist } from '@/domain/types';
import { attendedRecords, attendanceByYear } from '@/domain/attendance';
import { DetailSection } from '@/components/detail/DetailSection';
import { theme } from '@/components/common/theme';

export function ArtistAttendanceSection({ artist, onOpenAttendance }: { artist: Artist; onOpenAttendance: () => void }) {
  const attended = attendedRecords([artist]);
  const years = attendanceByYear(attended);
  const currentYear = String(new Date().getFullYear());
  const pending = (artist.tours || []).reduce((n,t) => n + (t.concerts || []).filter(c => c.status === '参戦予定').length, 0);
  const max = Math.max(1, ...years.map(y => y.count));
  return <DetailSection title="参戦記録" defaultOpen rightAction={<button type="button" onKeyDown={e => e.stopPropagation()} onClick={onOpenAttendance} style={{ border: 0, background: 'transparent', color: '#187DA5', fontSize: 11, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap', padding: 0 }}>詳しく見る ›</button>}>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 4, textAlign: 'center' }}>
      {[{ label: '総参戦回数', value: attended.length }, { label: '今年の参戦', value: attended.filter(r => r.year === currentYear).length }, { label: '参戦予定', value: pending }].map(item => <div key={item.label}>
        <div style={{ fontSize: 10, color: theme.colors.textSecondary, fontWeight: 700 }}>{item.label}</div>
        <div style={{ fontSize: 25, fontWeight: 900, color: theme.colors.primary, lineHeight: 1.4 }}>{item.value}<span style={{ fontSize: 11, color: theme.colors.textSecondary }}>回</span></div>
      </div>)}
    </div>
    {years.length > 0 && <div style={{ display: 'grid', gap: 8, borderTop: '1px solid #E5E7EB', paddingTop: 12, marginTop: 12 }}>
      {[...years.filter(y => y.key !== 'unknown')].reverse().concat(years.filter(y => y.key === 'unknown')).map(y => <div key={y.key} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, color: theme.colors.textSecondary }}>
        <span style={{ width: 52, flexShrink: 0 }}>{y.label}</span><div style={{ flex: 1, height: 7, borderRadius: 4, background: '#E5E7EB' }}><div style={{ width: `${y.count / max * 100}%`, height: '100%', background: theme.colors.primary, borderRadius: 4 }}/></div><strong style={{ width: 38, textAlign: 'right', color: theme.colors.text }}>{y.count}回</strong>
      </div>)}
    </div>}
  </DetailSection>;
}
