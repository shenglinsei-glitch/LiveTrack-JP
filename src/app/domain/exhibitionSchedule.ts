import type { Exhibition, ExhibitionClosedDay, ExhibitionSpecialHours } from './types';

export const WEEKDAYS = ['月', '火', '水', '木', '金', '土', '日'] as const;
export type RuleTarget = Pick<ExhibitionClosedDay, 'type' | 'dateOrWeekday' | 'endDate'>;

export function dateKey(value?: string): string {
  if (typeof value !== 'string') return '';
  const match = value.trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:$|[ T])/);
  if (!match) return '';
  const key = `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;
  const date = new Date(`${key}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === key ? key : '';
}

export function weekdayKey(value: string): string {
  if (typeof value !== 'string') return '';
  const day = value.trim().replace(/曜日$/, '').replace(/曜$/, '');
  return WEEKDAYS.some(d => d === day) ? day : '';
}

export const ruleKey = (rule: RuleTarget) => JSON.stringify([
  rule.type,
  rule.type === 'weekday' ? weekdayKey(rule.dateOrWeekday) || rule.dateOrWeekday : dateKey(rule.dateOrWeekday) || rule.dateOrWeekday,
  rule.type === 'range' ? dateKey(rule.endDate) || rule.endDate : undefined,
]);

// Keep legacy closedDates visible and editable; new structured entries take precedence over duplicates.
export function getClosedRules(ex: Exhibition): ExhibitionClosedDay[] {
  const rules = [...(ex.closedDays || [])];
  const seen = new Set(rules.map(ruleKey));
  (ex.closedDates || []).forEach((value, index) => {
    if (typeof value !== 'string') return;
    const weekday = weekdayKey(value);
    const rule: ExhibitionClosedDay = {
      id: `legacy-closed-${index}`, type: weekday ? 'weekday' : 'date',
      dateOrWeekday: weekday || dateKey(value) || value,
    };
    if (!seen.has(ruleKey(rule))) { rules.push(rule); seen.add(ruleKey(rule)); }
  });
  return rules;
}

export function groupSpecialHours(rules: ExhibitionSpecialHours[]): ExhibitionSpecialHours[][] {
  const groups = new Map<string, ExhibitionSpecialHours[]>();
  rules.forEach((rule, index) => {
    // Keep ranges separate, while merging same-hour date or weekday entries for display only.
    const key = JSON.stringify([rule.type, rule.startTime, rule.endTime, rule.type === 'range' ? index : null]);
    const group = groups.get(key);
    if (group) group.push(rule); else groups.set(key, [rule]);
  });
  return [...groups.values()];
}

export function describeTargets(rules: RuleTarget[]): string {
  if (!rules.length) return '未指定';
  if (rules[0].type === 'weekday') {
    const values = new Set(rules.map(r => weekdayKey(r.dateOrWeekday) || r.dateOrWeekday || '未指定'));
    const days = WEEKDAYS.filter(d => values.has(d));
    const other = [...values].filter(d => !WEEKDAYS.some(w => w === d));
    return [...(days.length ? [`毎週 ${days.join('・')}曜日`] : []), ...other].join('、');
  }
  if (rules[0].type === 'range') return rules.map(r => `${r.dateOrWeekday || '未指定'} 〜 ${r.endDate || '未指定'}`).join('、');
  return [...new Set(rules.map(r => dateKey(r.dateOrWeekday) || r.dateOrWeekday || '未指定'))].sort().join('、');
}

function matches(rule: RuleTarget, date: string): boolean {
  if (rule.type === 'weekday') {
    return weekdayKey(rule.dateOrWeekday) === ['日', '月', '火', '水', '木', '金', '土'][new Date(`${date}T00:00:00Z`).getUTCDay()];
  }
  const start = dateKey(rule.dateOrWeekday);
  if (!start) return false;
  if (rule.type === 'date') return start === date;
  const end = dateKey(rule.endDate);
  return !!end && start <= date && date <= end;
}

export function resolveExhibitionHours(ex: Exhibition, rawDate: string) {
  const date = dateKey(rawDate);
  const start = dateKey(ex.startDate), end = dateKey(ex.endDate);
  if (!date || (start && date < start) || (end && date > end)) return { kind: 'outside' as const, startTime: '', endTime: '' };
  const rules = ex.noClosedDays ? [] : getClosedRules(ex);
  const explicitlyOpen = !ex.noClosedDays && (ex.exceptionalOpenDates || []).some(d => dateKey(d) === date);
  if (rules.some(r => r.type === 'date' && matches(r, date)) || (!explicitlyOpen && rules.some(r => matches(r, date)))) {
    return { kind: 'closed' as const, startTime: '', endTime: '' };
  }
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const weekend = weekday === 0 || weekday === 6;
  const regularStart = (weekend && !ex.holidaySameAsWeekday ? ex.holidayStartTime : '') || ex.regularOpenTime || ex.weekdayStartTime || '';
  const regularEnd = (weekend && !ex.holidaySameAsWeekday ? ex.holidayEndTime : '') || ex.regularCloseTime || ex.weekdayEndTime || '';
  // Specific date > range > weekday; latest rule wins within the same priority.
  for (const type of ['date', 'range', 'weekday'] as const) {
    const rule = [...(ex.specialHours || [])].reverse().find(r => r.type === type && matches(r, date) && (r.startTime || r.endTime));
    if (rule) return { kind: 'special' as const, startTime: rule.startTime || regularStart, endTime: rule.endTime || regularEnd };
  }
  return { kind: 'regular' as const, startTime: regularStart, endTime: regularEnd };
}

export function formatExhibitionHours(ex: Exhibition, date: string): string {
  const hours = resolveExhibitionHours(ex, date);
  if (hours.kind === 'outside') return '会期外';
  if (hours.kind === 'closed') return '休館日';
  if (!hours.startTime && !hours.endTime) return '開館時間未登録';
  return `${hours.startTime || '未定'} 〜 ${hours.endTime || '未定'}${hours.kind === 'special' ? '（特別時間）' : ''}`;
}
