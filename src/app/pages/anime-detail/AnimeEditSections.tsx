import React, { useState } from 'react';
import type { Anime, AnimeStatus, AnimeBroadcastWeekday, OriginalType, AnimeExtraField, AnimeExtraFieldCategory } from '@/domain/types';
import { theme } from '@/components/common/theme';
import { Label } from '@/components/detail/DetailText';
import { TagSelectInput } from '@/components/common/TagSelectInput';
import { TagMultiSelectInput } from '@/components/common/TagMultiSelectInput';
import { MusicInfoEditor } from '@/components/music/MusicInfoEditor';
import { asArray, getNextDayWeekday } from '@/utils/animeStatusHelpers';
import { CollapseChevron, DateField, Input, TextArea, selectStyle, responsiveTwoColumnStyle } from './AnimeSharedStyles';

export type ExtraFieldCandidate = Pick<AnimeExtraField, 'category' | 'label'>;
export interface AnimeEditOptions {
  availableGenres: string[];
  availableStudios: string[];
  availableExtraFields: ExtraFieldCandidate[];
  onAddAnimeGenre?: (genre: string) => void;
  onAddAnimeStudio?: (studio: string) => void;
}

type EditableDetails = Pick<Anime, 'posterUrl' | 'websiteUrl' | 'studio' | 'director' | 'originalType' | 'originalTitle' | 'extraFields' | 'genres' | 'rating' | 'summary' | 'review' | 'openingSongs' | 'endingSongs' | 'startDate' | 'endDate' | 'totalEpisodes' | 'broadcastWeekday' | 'broadcastTime'>;

export const compactButton: React.CSSProperties = {
  border: '1px solid rgba(83,190,232,0.24)', background: 'rgba(83,190,232,0.09)',
  color: theme.colors.primary, borderRadius: 12, padding: '9px 12px',
  fontSize: 12, fontWeight: 800, cursor: 'pointer',
};

const fieldSelectStyle = { ...selectStyle, minHeight: 44, fontSize: 13 };
const ORIGINAL_TYPES: OriginalType[] = ['漫画', '小説', 'オリジナル', 'その他'];
const ANIME_STATUSES: AnimeStatus[] = ['放送前', '放送中', '視聴予定', '視聴中', '保留', '視聴済み', '視聴中止', '見送り'];
const BROADCAST_WEEKDAYS: AnimeBroadcastWeekday[] = ['', '日', '月', '火', '水', '木', '金', '土'];

export const AnimeStatusField: React.FC<{ value?: AnimeStatus; onChange: (value: AnimeStatus) => void }> = ({ value, onChange }) => (
  <div>
    <Label>ステータス</Label>
    <select aria-label="ステータス" value={value || '放送前'} onChange={e => onChange(e.target.value as AnimeStatus)} style={selectStyle}>
      {ANIME_STATUSES.map(status => <option key={status} value={status}>{status}</option>)}
    </select>
  </div>
);

export const AnimeScheduleFields: React.FC<{
  value: EditableDetails;
  onChange: (patch: Partial<EditableDetails>) => void;
}> = ({ value, onChange }) => (
  <div style={{ display: 'grid', gap: 10, minWidth: 0 }}>
    <div style={{ ...responsiveTwoColumnStyle, marginBottom: 0 }}>
      <div style={{ minWidth: 0 }}>
        <Label>放送開始日</Label>
        <DateField allowPartial placeholder="放送開始日" value={value.startDate || ''} onChange={v => onChange({ startDate: v, broadcastWeekday: getNextDayWeekday(v) })} />
      </div>
      <div style={{ minWidth: 0 }}>
        <Label>放送終了日</Label>
        <DateField allowPartial placeholder="放送終了日" value={value.endDate || ''} onChange={v => onChange({ endDate: v })} />
      </div>
    </div>
    <div>
      <Label>集数</Label>
      <Input type="number" value={value.totalEpisodes?.toString() || ''} onChange={v => onChange({ totalEpisodes: v ? Number(v) : undefined })} placeholder="全話数" />
    </div>
  </div>
);

export const AnimeEditSection: React.FC<{ title: string; count?: number; children: React.ReactNode }> = ({ title, count, children }) => {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ borderTop: '1px solid rgba(15,23,42,0.07)', minWidth: 0 }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(v => !v)}
        style={{ width: '100%', minHeight: 46, border: 'none', background: 'transparent', padding: '9px 0', display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left', cursor: 'pointer', color: theme.colors.textMain }}>
        <span style={{ fontSize: 13, fontWeight: 800, flex: 1 }}>{title}</span>
        {count !== undefined && count > 0 && <span style={{ fontSize: 11, fontWeight: 700, color: theme.colors.textSecondary }}>{count}件</span>}
        <CollapseChevron open={open} />
      </button>
      <div hidden={!open} style={{ display: open ? 'grid' : 'none', gap: 10, padding: '0 0 14px', minWidth: 0 }}>
        {children}
      </div>
    </div>
  );
};

interface FieldDefinition {
  key: string;
  label: string;
  filled: boolean;
  clear: () => void;
  content: React.ReactNode;
}

const PRESET_LABELS: Record<AnimeExtraFieldCategory, string[]> = {
  staff: ['脚本', 'シリーズ構成', '音楽', '音楽監督', '音響監督', '音楽制作', 'キャラクターデザイン', '総作画監督', '作画監督', '美術監督', '撮影監督', '編集', 'プロデューサー'],
  cast: [],
  other: ['配信サービス', '関連リンク', '備考'],
};

const FieldRow: React.FC<{ label: string; onRemove: () => void; children: React.ReactNode }> = ({ label, onRemove, children }) => (
  <div style={{ minWidth: 0 }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <Label style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{label}</Label>
      <button type="button" aria-label={`${label}を削除`} title={`${label}を削除`} onClick={onRemove}
        style={{ border: 'none', background: 'transparent', color: theme.colors.textSecondary, fontSize: 18, lineHeight: 1, width: 34, height: 34, flexShrink: 0, cursor: 'pointer' }}>×</button>
    </div>
    {children}
  </div>
);

const OptionalFields: React.FC<{
  definitions?: FieldDefinition[];
  category: AnimeExtraFieldCategory;
  fields: AnimeExtraField[];
  candidates: ExtraFieldCandidate[];
  onChange: (fields: AnimeExtraField[]) => void;
}> = ({ definitions = [], category, fields, candidates, onChange }) => {
  const [added, setAdded] = useState<string[]>(() => definitions.filter(field => field.filled).map(field => field.key));
  const [custom, setCustom] = useState(false);
  const [label, setLabel] = useState('');
  const scoped = fields.filter(field => field.category === category);
  const shown = definitions.filter(field => field.filled || added.includes(field.key));
  const remaining = definitions.filter(field => !field.filled && !added.includes(field.key));
  const usedLabels = new Set([...definitions.map(field => field.label), ...scoped.map(field => field.label.trim())]);
  const suggestions = Array.from(new Set([...PRESET_LABELS[category], ...candidates.filter(field => field.category === category).map(field => field.label)]))
    .filter(name => name && !usedLabels.has(name));

  const addCustom = (name: string) => {
    const clean = name.trim();
    if (!clean || usedLabels.has(clean)) return;
    onChange([...fields, { id: `field-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, category, label: clean, value: '' }]);
    setCustom(false);
    setLabel('');
  };

  return (
    <>
      {shown.map(field => <FieldRow key={field.key} label={field.label} onRemove={() => {
        field.clear();
        setAdded(old => old.filter(key => key !== field.key));
      }}>{field.content}</FieldRow>)}
      {scoped.map(field => <FieldRow key={field.id} label={field.label} onRemove={() => onChange(fields.filter(item => item.id !== field.id))}>
        <Input value={field.value} onChange={value => onChange(fields.map(item => item.id === field.id ? { ...item, value } : item))} placeholder={category === 'cast' ? '声優名' : `${field.label}を入力`} />
      </FieldRow>)}
      <select aria-label={category === 'staff' ? 'スタッフ項目を追加' : category === 'cast' ? 'キャストを追加' : 'その他の項目を追加'} value="" style={fieldSelectStyle} onChange={e => {
        const choice = e.target.value;
        if (choice === 'custom') { setCustom(true); return; }
        if (choice.startsWith('field:')) { setAdded(old => [...old, choice.slice(6)]); setCustom(false); setLabel(''); return; }
        if (choice.startsWith('extra:')) addCustom(choice.slice(6));
      }}>
        <option value="">＋ {category === 'cast' ? 'キャストを追加' : '項目を追加'}</option>
        {remaining.map(field => <option key={field.key} value={`field:${field.key}`}>{field.label}</option>)}
        {suggestions.map(name => <option key={name} value={`extra:${name}`}>{name}</option>)}
        <option value="custom">{category === 'cast' ? 'キャラクター名を入力' : '自由入力…'}</option>
      </select>
      {custom && <div style={{ display: 'grid', gap: 8 }}>
        <Input value={label} onChange={setLabel} placeholder={category === 'cast' ? 'キャラクター名' : '項目名（例：シリーズ演出）'} />
        {usedLabels.has(label.trim()) && <span style={{ fontSize: 12, color: theme.colors.textSecondary }}>すでに追加されている項目です</span>}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" style={compactButton} onClick={() => { setCustom(false); setLabel(''); }}>キャンセル</button>
          <button type="button" style={{ ...compactButton, opacity: !label.trim() || usedLabels.has(label.trim()) ? 0.5 : 1 }} disabled={!label.trim() || usedLabels.has(label.trim())} onClick={() => addCustom(label)}>追加</button>
        </div>
      </div>}
    </>
  );
};

export const AnimeOptionalDetailsEditor: React.FC<AnimeEditOptions & {
  value: EditableDetails;
  onChange: (patch: Partial<EditableDetails>) => void;
  isSeason?: boolean;
  includeSchedule?: boolean;
}> = ({ value, onChange, isSeason, includeSchedule, availableGenres, availableStudios, availableExtraFields, onAddAnimeGenre, onAddAnimeStudio }) => {
  const fields = asArray(value.extraFields);
  const setFields = (extraFields: AnimeExtraField[]) => onChange({ extraFields });
  const staff: FieldDefinition[] = [
    { key: 'studio', label: 'アニメーション制作', filled: !!value.studio?.trim(), clear: () => onChange({ studio: '' }), content: <TagSelectInput value={value.studio || ''} onChange={studio => onChange({ studio })} candidates={availableStudios} onAddCandidate={onAddAnimeStudio} placeholder="アニメーション制作" /> },
    { key: 'director', label: '監督', filled: !!value.director?.trim(), clear: () => onChange({ director: '' }), content: <Input value={value.director || ''} onChange={director => onChange({ director })} placeholder="監督名" /> },
    { key: 'originalType', label: '原作種別', filled: !!value.originalType, clear: () => onChange({ originalType: undefined }), content: <select aria-label="原作種別" value={value.originalType || ''} onChange={e => onChange({ originalType: (e.target.value || undefined) as OriginalType | undefined })} style={selectStyle}><option value="">未選択</option>{ORIGINAL_TYPES.map(type => <option key={type} value={type}>{type}</option>)}</select> },
    { key: 'originalTitle', label: '原作作者', filled: !!value.originalTitle?.trim(), clear: () => onChange({ originalTitle: '' }), content: <Input value={value.originalTitle || ''} onChange={originalTitle => onChange({ originalTitle })} placeholder="原作作者" /> },
  ];
  const other: FieldDefinition[] = [
    ...(isSeason ? [{ key: 'posterUrl', label: 'ポスター画像URL', filled: !!value.posterUrl?.trim(), clear: () => onChange({ posterUrl: '' }), content: <Input value={value.posterUrl || ''} onChange={posterUrl => onChange({ posterUrl })} placeholder="https://..." /> }] : []),
    { key: 'websiteUrl', label: '公式サイトURL', filled: !!value.websiteUrl?.trim(), clear: () => onChange({ websiteUrl: '' }), content: <Input value={value.websiteUrl || ''} onChange={websiteUrl => onChange({ websiteUrl })} placeholder="https://..." /> },
    { key: 'genres', label: 'ジャンル', filled: asArray(value.genres).some(Boolean), clear: () => onChange({ genres: [] }), content: <TagMultiSelectInput values={value.genres || []} onChange={genres => onChange({ genres })} candidates={availableGenres} onAddCandidate={onAddAnimeGenre} placeholder="ジャンルを追加" /> },
    { key: 'rating', label: '評価（0.0〜5.0）', filled: value.rating !== undefined, clear: () => onChange({ rating: undefined }), content: <Input type="number" value={value.rating?.toString() || ''} onChange={v => onChange({ rating: v ? parseFloat(v) : undefined })} placeholder="0.0" /> },
    { key: 'broadcastWeekday', label: '毎週更新曜日', filled: !!value.broadcastWeekday, clear: () => onChange({ broadcastWeekday: '' }), content: <select aria-label="毎週更新曜日" value={value.broadcastWeekday || ''} onChange={e => onChange({ broadcastWeekday: e.target.value as AnimeBroadcastWeekday })} style={selectStyle}>{BROADCAST_WEEKDAYS.map(day => <option key={day || 'none'} value={day}>{day ? `${day}曜` : '未設定'}</option>)}</select> },
    { key: 'summary', label: 'あらすじ', filled: !!value.summary?.trim(), clear: () => onChange({ summary: '' }), content: <TextArea value={value.summary || ''} onChange={summary => onChange({ summary })} placeholder="あらすじ" rows={3} /> },
    { key: 'review', label: '感想', filled: !!value.review?.trim(), clear: () => onChange({ review: '' }), content: <TextArea value={value.review || ''} onChange={review => onChange({ review })} placeholder="感想" rows={3} /> },
  ];
  const count = (category: AnimeExtraFieldCategory, fixed: FieldDefinition[] = []) => fixed.filter(field => field.filled).length + fields.filter(field => field.category === category && field.value.trim()).length;
  return (
    <div style={{ minWidth: 0 }}>
      {includeSchedule && <AnimeEditSection title="作品全体の放送情報" count={[value.startDate, value.endDate, value.totalEpisodes].filter(v => v !== undefined && v !== '').length}>
        <AnimeScheduleFields value={value} onChange={onChange} />
      </AnimeEditSection>}
      <AnimeEditSection title="スタッフ・原作" count={count('staff', staff)}>
        <OptionalFields definitions={staff} category="staff" fields={fields} candidates={availableExtraFields} onChange={setFields} />
      </AnimeEditSection>
      <AnimeEditSection title="キャスト" count={count('cast')}>
        <OptionalFields category="cast" fields={fields} candidates={availableExtraFields} onChange={setFields} />
      </AnimeEditSection>
      <AnimeEditSection title="主題歌（OP / ED）" count={asArray(value.openingSongs).length + asArray(value.endingSongs).length}>
        <Label>オープニング曲</Label>
        <MusicInfoEditor kind="OP" songs={value.openingSongs || []} onChange={openingSongs => onChange({ openingSongs })} />
        <Label style={{ marginTop: 8 }}>エンディング曲</Label>
        <MusicInfoEditor kind="ED" songs={value.endingSongs || []} onChange={endingSongs => onChange({ endingSongs })} />
      </AnimeEditSection>
      <AnimeEditSection title="その他の情報" count={count('other', other)}>
        <OptionalFields definitions={other} category="other" fields={fields} candidates={availableExtraFields} onChange={setFields} />
      </AnimeEditSection>
    </div>
  );
};
