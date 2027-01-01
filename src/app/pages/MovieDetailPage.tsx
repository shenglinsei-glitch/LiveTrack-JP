import { RelatedDramasSection } from '@/pages/drama/RelatedDramasSection';
import { AnnouncementDatePicker } from '@/components/common/AnnouncementDatePicker';
import { isExactDate, formatPartialDate } from '@/domain/partialDate';
import { MusicInfoEditor } from '@/components/music/MusicInfoEditor';
import { MusicInfoList } from '@/components/music/MusicInfoList';
import React, { useEffect, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import { Actor, Anime, Movie, MovieAnimeRelationType, MovieStatus, MovieTicketType, MovieType, WorkRegion, WORK_REGIONS } from '@/domain/types';
import { theme } from '@/components/common/theme';
import { Icons, IconButton } from '@/components/common/IconButton';
import { GlassCard } from '@/components/common/GlassCard';
import { Label, Value, SubValue, SectionTitle } from '@/components/detail/DetailText';
import { DetailHeader, DetailChip, DetailLinkIconButton } from '@/components/detail/DetailHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { DetailPageLayout } from '@/components/detail/DetailPageLayout';
import { TagSelectInput } from '@/components/common/TagSelectInput';
import { TagMultiSelectInput } from '@/components/common/TagMultiSelectInput';
import { NativeDateTimeInput, centeredNativeDateTimeInputStyle } from '@/components/common/nativeDateInput';
import { UnsavedChangesDialog } from '@/components/common/UnsavedChangesDialog';
import { RemoteImage } from '@/components/RemoteImage';
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard';

interface MovieDetailPageProps {
  movie: Movie;
  actors?: Actor[];
  animes?: Anime[];
  onOpenAnimeDetail?: (animeId: string) => void;
  onFollowActor?: (name: string) => void;
  onOpenActorDetail?: (actorId: string) => void;
  onUpdateMovie: (movie: Movie) => void;
  onDeleteMovie: (id: string) => void;
  onBack: () => void;
  initialEditMode?: boolean;
  initialIsNew?: boolean;
  cinemas?: string[];
  movieGenres?: string[];
  onAddCinema?: (cinema: string) => void;
  onAddMovieGenre?: (genre: string) => void;
}

const NORMAL_STATUSES: MovieStatus[] = ['未上映', '上映中', '鑑賞予定', '鑑賞済み', '見送り', '上映終了'];
const STAGE_GREETING_STATUSES: MovieStatus[] = ['未上映', '発売前', '抽選中', '上映中', '鑑賞予定', '鑑賞済み', '見送り', '上映終了'];
const TICKET_TYPES: MovieTicketType[] = ['通常', '舞台挨拶'];
const MOVIE_TYPES: MovieType[] = ['映画', '舞台', 'ミュージカル', 'アニメ劇場版', 'その他'];
const ANIME_RELATION_TYPES: MovieAnimeRelationType[] = ['劇場版', '総集編', '続編', 'スピンオフ', '特別上映', 'その他'];

const week = ['日', '月', '火', '水', '木', '金', '土'];
const formatDateWithWeek = (date?: string) => {
  if (!date) return '';
  if (!isExactDate(date)) return formatPartialDate(date);
  const d = dayjs(date);
  if (!d.isValid()) return ''; 
  return `${d.format('YYYY/MM/DD')}（${week[d.day()]}）`;
};
const formatDateTimeWithWeek = (value?: string) => {
  if (!value) return ''; 
  const d = dayjs(value.replace('T', ' '));
  if (!d.isValid()) return ''; 
  return `${d.format('YYYY/MM/DD')}（${week[d.day()]}） ${d.format('HH:mm')}`;
};
const calcDuration = (start?: string, end?: string) => {
  if (!start || !end) return '';
  const s = dayjs(`2000-01-01 ${start}`);
  const e = dayjs(`2000-01-01 ${end}`);
  if (!s.isValid() || !e.isValid()) return '';
  const diff = e.diff(s, 'minute');
  if (diff <= 0) return '';
  return `${Math.floor(diff / 60)}時間${diff % 60}分`;
};

const getEffectiveMovieStatus = (movie: Movie): MovieStatus => {
  const now = dayjs();
  const watchAt = movie.watchDate
    ? dayjs(`${movie.watchDate}${movie.startTime ? ` ${movie.startTime}` : ''}`.trim())
    : null;
  const releaseAt = isExactDate(movie.releaseDate) ? dayjs(movie.releaseDate) : null;

  if (watchAt?.isValid() && (watchAt.isBefore(now) || watchAt.isSame(now))) return '鑑賞済み';
  if (movie.status === '鑑賞済み' || movie.status === '見送り' || movie.status === '上映終了') return movie.status;
  if (movie.ticketType === '舞台挨拶' && movie.status === '発売前') return '発売前';
  if (movie.ticketType === '舞台挨拶' && movie.status === '抽選中') return '抽選中';
  if (watchAt?.isValid() && watchAt.isAfter(now)) return '鑑賞予定';
  if (movie.status === '鑑賞予定') return '鑑賞予定';
  if (releaseAt?.isValid() && (releaseAt.isBefore(now) || releaseAt.isSame(now))) return '上映中';
  return movie.status;
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  maxWidth: '100%',
  minWidth: 0,
  boxSizing: 'border-box',
  minHeight: 54,
  borderRadius: 18,
  border: '1px solid rgba(15,23,42,0.08)',
  background: 'rgba(255,255,255,0.85)',
  padding: '0 16px',
  fontSize: 15,
  color: theme.colors.text,
  outline: 'none',
};


const Input: React.FC<{ value: string; onChange: (v: string) => void; placeholder?: string; readOnly?: boolean; type?: string; suffix?: string }> = ({ value, onChange, placeholder, readOnly, type = 'text', suffix }) => (
  <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: '100%', minWidth: 0 }}>
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} readOnly={readOnly} type={type} style={inputStyle} />
    {suffix && <span style={{ position: 'absolute', right: 16, fontSize: 14, color: theme.colors.textSecondary, fontWeight: 800 }}>{suffix}</span>}
  </div>
);

const staticInputStyle: React.CSSProperties = {
  ...inputStyle,
  display: 'flex',
  alignItems: 'center',
  color: theme.colors.textSecondary,
};

const nativeDateInputStyle: React.CSSProperties = {
  ...inputStyle,
  ...centeredNativeDateTimeInputStyle,
  colorScheme: 'light',
  WebkitAppearance: 'none',
  appearance: 'none',
};

const MovieDatePicker: React.FC<{ value?: string; onChange: (v: string) => void }> = ({ value, onChange }) => (
  <NativeDateTimeInput
    type="date"
    value={value}
    onChange={onChange}
    style={nativeDateInputStyle}
  />
);

const MovieDateTimePicker: React.FC<{ value?: string; onChange: (v: string) => void }> = ({ value, onChange }) => (
  <NativeDateTimeInput
    type="datetime-local"
    value={value}
    onChange={onChange}
    style={nativeDateInputStyle}
  />
);

const MovieTimePicker: React.FC<{ value?: string; onChange: (v: string) => void; readOnly?: boolean }> = ({ value, onChange, readOnly }) => (
  <NativeDateTimeInput
    type="time"
    value={value}
    onChange={onChange}
    readOnly={readOnly}
    disabled={readOnly}
    style={{ ...nativeDateInputStyle, opacity: readOnly ? 0.75 : 1 }}
  />
);

const sectionCardStyle: React.CSSProperties = {
  marginBottom: 14,
};

const collapseButtonStyle: React.CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  background: 'transparent',
  border: 'none',
  padding: 0,
  cursor: 'pointer',
  textAlign: 'left',
};

const infoGridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: 16,
};

const infoItemStyle: React.CSSProperties = {
  minWidth: 0,
  wordBreak: 'break-word',
};

const ViewSection: React.FC<{
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
  countLabel?: string;
}> = ({ title, defaultOpen = true, children, countLabel }) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <GlassCard padding="20px" style={sectionCardStyle}>
      <button type="button" onClick={() => setOpen((v) => !v)} style={collapseButtonStyle}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <SectionTitle title={title} style={{ marginTop: 0, marginBottom: open ? 12 : 0 }} dividerStyle={{ opacity: open ? 1 : 0 }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 2 }}>
          {countLabel ? (
            <span style={{ fontSize: 11, fontWeight: 800, color: theme.colors.textWeak, whiteSpace: 'nowrap' }}>{countLabel}</span>
          ) : null}
          <Icons.ChevronLeft style={{ width: 18, height: 18, color: theme.colors.textWeak, transform: open ? 'rotate(-90deg)' : 'rotate(180deg)', transition: 'transform 0.2s ease' }} />
        </div>
      </button>
      {open ? children : null}
    </GlassCard>
  );
};

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
    <label style={{ fontSize: 12, color: theme.colors.textSecondary, fontWeight: 800, marginLeft: 4 }}>{label}</label>
    {children}
  </div>
);

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <GlassCard style={{ marginBottom: 14 }}>
    <div style={{ fontSize: 14, fontWeight: 900, color: theme.colors.text, marginBottom: 14 }}>{title}</div>
    <div style={{ display: 'grid', gap: 14 }}>{children}</div>
  </GlassCard>
);

export const MovieDetailPage: React.FC<MovieDetailPageProps> = ({ movie, actors = [], animes = [], onOpenAnimeDetail, onFollowActor, onOpenActorDetail, onUpdateMovie, onDeleteMovie, onBack, initialEditMode = false, initialIsNew = false, cinemas = [], movieGenres = [], onAddCinema, onAddMovieGenre }) => {
  const [isEditMode, setIsEditMode] = useState(initialEditMode);
  const [isNewDraft, setIsNewDraft] = useState(initialIsNew);
  const [formData, setFormData] = useState<Movie>(movie);

  useEffect(() => {
    setFormData(movie);
  }, [movie]);

  const isDirty = useMemo(() => JSON.stringify(formData) !== JSON.stringify(movie), [formData, movie]);

  const effectiveStatus = getEffectiveMovieStatus(formData);
  const durationLabel = calcDuration(formData.startTime, formData.endTime);
  const hasMovieWebsite = !!formData.websiteUrl;
  const hasLotteryLink = !!(formData.status === '発売前' ? formData.saleLink : formData.lotteryUrl);
  const movieLotteryHistory = useMemo(() => ([...(formData.lotteryHistory || [])].sort((a, b) => dayjs(b.at).valueOf() - dayjs(a.at).valueOf())), [formData.lotteryHistory]);
  const availableStatuses = formData.ticketType === '舞台挨拶' ? STAGE_GREETING_STATUSES : NORMAL_STATUSES;
  const relatedAnime = useMemo(() => animes.find((item) => item.id === formData.relatedAnimeId), [animes, formData.relatedAnimeId]);
  const normalizeActorName = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();
  const findFollowedActor = (name: string) => actors.find(actor => actor.isFollowed && normalizeActorName(actor.name) === normalizeActorName(name));

  const updateField = (field: keyof Movie, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const save = (shouldBack = false) => {
    const nextStatus = getEffectiveMovieStatus(formData);
    const nextMovie: Movie = {
      ...formData,
      status: nextStatus,
      lotteryName: formData.ticketType === '舞台挨拶' && nextStatus === '抽選中' ? formData.lotteryName : '',
      lotteryUrl: formData.ticketType === '舞台挨拶' && nextStatus === '抽選中' ? formData.lotteryUrl : '',
      lotteryResultAt: formData.ticketType === '舞台挨拶' && nextStatus === '抽選中' ? formData.lotteryResultAt : '',
      updatedAt: new Date().toISOString(),
    };

    if (formData.theaterName?.trim() && onAddCinema) {
      onAddCinema(formData.theaterName.trim());
    }

    if (formData.genres && onAddMovieGenre) {
      formData.genres.forEach((genre) => {
        const trimmed = genre.trim();
        if (trimmed) onAddMovieGenre(trimmed);
      });
    }

    onUpdateMovie(nextMovie);
    setFormData(nextMovie);
    setIsNewDraft(false);
    setIsEditMode(false);
    if (shouldBack) onBack();
  };

  const backGuard = useUnsavedChangesGuard({
    isDirty: isEditMode && isDirty,
    isNewDraft: isEditMode && isNewDraft,
    onBack,
    onSaveAndBack: () => save(true),
    onDiscard: () => {
      if (isNewDraft) onDeleteMovie(movie.id);
      else {
        setFormData(movie);
        setIsEditMode(false);
      }
    },
  });

  const StaticText: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div style={staticInputStyle}>{children}</div>
  );

  const SelectRow: React.FC<{ options: string[]; value: string; onChange: (v: string) => void }> = ({ options, value, onChange }) => (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {options.map(opt => (
        <button key={opt} type="button" onClick={() => onChange(opt)} style={{ flex: 1, minWidth: 80, padding: '12px', borderRadius: '14px', border: opt === value ? `2px solid ${theme.colors.primary}` : '1px solid rgba(0,0,0,0.08)', background: opt === value ? 'rgba(83,190,232,0.08)' : 'white', color: opt === value ? theme.colors.primary : theme.colors.text, fontSize: 14, fontWeight: 800, cursor: 'pointer' }}>
          {opt}
        </button>
      ))}
    </div>
  );

  
  const AddButton: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
    <button type="button" onClick={onClick} style={{ padding: '12px', borderRadius: '14px', border: '1px dashed rgba(0,0,0,0.2)', background: 'transparent', color: theme.colors.textSecondary, fontSize: 14, fontWeight: 800, cursor: 'pointer' }}>
      + {children}
    </button>
  );

  const RoundGhostButton: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
    <button type="button" onClick={onClick} style={{ padding: '10px 16px', borderRadius: '12px', border: '1px solid rgba(0,0,0,0.1)', background: 'white', color: theme.colors.error, fontSize: 13, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' }}>
      {children}
    </button>
  );

  const addListField = (field: 'actors' | 'directors') => {
    setFormData(prev => ({ ...prev, [field]: [...prev[field], ''] }));
  };

  const updateListField = (field: 'actors' | 'directors', index: number, value: string) => {
    setFormData(prev => ({ ...prev, [field]: prev[field].map((item, i) => i === index ? value : item) }));
  };

  const removeListField = (field: 'actors' | 'directors', index: number) => {
    setFormData(prev => ({ ...prev, [field]: prev[field].filter((_, i) => i !== index) }));
  };

  const openExternal = (url?: string) => {
    if (!url) return;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <DetailPageLayout backgroundUrl={formData.posterUrl} bottomPadding={120}>

          <DetailHeader
            title={formData.title}
            onTitleChange={(value) => updateField('title', value)}
            titlePlaceholder="作品名未設定"
            isEditMode={isEditMode}
            posterUrl={formData.posterUrl}
            posterAlt={formData.title}
            posterFallback={<div style={{ fontSize: 48, opacity: 0.2 }}>🎬</div>}
            onBack={isEditMode ? backGuard.requestBack : onBack}
            actions={
              <>
                {isEditMode ? (
                  <IconButton icon={<Icons.Check />} onClick={() => save()} primary />
                ) : (
                  <IconButton icon={<Icons.Edit />} onClick={() => setIsEditMode(true)} style={{ background: 'rgba(255,255,255,0.82)', border: 'none', color: theme.colors.primary }} />
                )}
                <IconButton icon={<Icons.Trash />} onClick={() => { if (window.confirm('この映画を削除しますか？')) onDeleteMovie(movie.id); }} style={{ background: 'rgba(255,255,255,0.82)', border: 'none', color: theme.colors.error }} />
              </>
            }
            tags={
              <>
                <StatusBadge domain="movie" status={effectiveStatus} style={{ minHeight: 28, padding: '0 12px', borderRadius: 999, fontSize: 12, lineHeight: 1 }} />
                <DetailChip label={formData.type || '映画'} subtle />
                <DetailChip label={formData.ticketType} subtle />
                {!isEditMode && hasMovieWebsite ? <DetailLinkIconButton onClick={() => openExternal(formData.websiteUrl)} title="映画ホームページを開く" /> : null}
                {!isEditMode && hasLotteryLink ? <DetailLinkIconButton onClick={() => openExternal(formData.status === '発売前' ? formData.saleLink : formData.lotteryUrl)} title={formData.status === '発売前' ? '販売ページを開く' : '抽選ページを開く'} /> : null}
              </>
            }
          />

          {isEditMode ? (
            <>
              <Section title="基本情報">
                <Field label="ポスターURL"><Input value={formData.posterUrl} onChange={(v) => updateField('posterUrl', v)} placeholder="https://..." /></Field>
                <Field label="劇場名">
                  <TagSelectInput
                    value={formData.theaterName}
                    onChange={(v) => updateField('theaterName', v)}
                    candidates={cinemas}
                    onAddCandidate={onAddCinema}
                    placeholder="劇場名を入力"
                  />
                </Field>
                <Field label="スクリーン"><Input value={formData.screenName} onChange={(v) => updateField('screenName', v)} placeholder="スクリーン名" /></Field>
                <Field label="座席"><Input value={formData.seat} onChange={(v) => updateField('seat', v)} placeholder="例：C列 12番" /></Field>
                <Field label="料金"><Input value={formData.price?.toString() || ''} onChange={(v) => updateField('price', v ? Number(v) : undefined)} placeholder="0" type="number" suffix="円" /></Field>
                <Field label="映画ホームページURL"><Input value={formData.websiteUrl || ''} onChange={(v) => updateField('websiteUrl', v)} placeholder="https://..." /></Field>
                <Field label="Type"><SelectRow options={MOVIE_TYPES} value={formData.type || '映画'} onChange={(v) => updateField('type', v as MovieType)} /></Field>
                <Field label="制作国・地区"><SelectRow options={WORK_REGIONS} value={formData.region || 'その他'} onChange={(v) => updateField('region', v as WorkRegion)} /></Field>
                <Field label="チケット種別">{isEditMode ? <SelectRow options={TICKET_TYPES} value={formData.ticketType} onChange={(v) => updateField('ticketType', v as MovieTicketType)} /> : <StaticText>{formData.ticketType}</StaticText>}</Field>
                <Field label="ステータス">{isEditMode ? <SelectRow options={availableStatuses} value={formData.status} onChange={(v) => updateField('status', v as MovieStatus)} /> : <StaticText>{effectiveStatus}</StaticText>}</Field>
              </Section>

              <Section title="関連アニメ">
                <Field label="アニメ作品">
                  <select
                    value={formData.relatedAnimeId || ''}
                    onChange={(e) => {
                      const animeId = e.target.value;
                      updateField('relatedAnimeId', animeId);
                      if (!animeId) updateField('animeRelationType', undefined);
                      else if (!formData.animeRelationType) updateField('animeRelationType', '劇場版');
                    }}
                    style={{ ...inputStyle, appearance: 'auto' }}
                  >
                    <option value="">関連なし</option>
                    {animes.map((item) => (
                      <option key={item.id} value={item.id}>{item.title}</option>
                    ))}
                  </select>
                </Field>
                {formData.relatedAnimeId ? (
                  <Field label="関係">
                    <SelectRow
                      options={ANIME_RELATION_TYPES}
                      value={formData.animeRelationType || '劇場版'}
                      onChange={(v) => updateField('animeRelationType', v as MovieAnimeRelationType)}
                    />
                  </Field>
                ) : null}
              </Section>

              {formData.ticketType === '舞台挨拶' && formData.status === '発売前' && (
                <Section title="舞台挨拶販売">
                  <Field label="発売日">{isEditMode ? <MovieDateTimePicker value={formData.saleAt} onChange={(v) => updateField('saleAt', v as any)} /> : <StaticText>{formatDateTimeWithWeek(formData.saleAt)}</StaticText>}</Field>
                  <Field label="締切日">{isEditMode ? <MovieDateTimePicker value={formData.deadlineAt} onChange={(v) => updateField('deadlineAt', v as any)} /> : <StaticText>{formatDateTimeWithWeek(formData.deadlineAt)}</StaticText>}</Field>
                  <Field label="販売ページURL"><Input value={formData.saleLink || ''} onChange={(v) => updateField('saleLink', v as any)} placeholder="https://..." readOnly={!isEditMode} /></Field>
                </Section>
              )}

              {formData.ticketType === '舞台挨拶' && formData.status === '抽選中' && (
                <Section title="舞台挨拶抽選">
                  <Field label="抽選名"><Input value={formData.lotteryName || ''} onChange={(v) => updateField('lotteryName', v as any)} placeholder="例：プレリザーブ" readOnly={!isEditMode} /></Field>
                  <Field label="抽選結果日時">{isEditMode ? <MovieDateTimePicker value={formData.lotteryResultAt} onChange={(v) => updateField('lotteryResultAt', v as any)} /> : <StaticText>{formatDateTimeWithWeek(formData.lotteryResultAt)}</StaticText>}</Field>
                  <Field label="抽選リンク"><Input value={formData.lotteryUrl || ''} onChange={(v) => updateField('lotteryUrl', v as any)} placeholder="https://..." readOnly={!isEditMode} /></Field>
                </Section>
              )}

              <Section title="日時情報">
                <Field label="公開日">{isEditMode ? <AnnouncementDatePicker value={formData.releaseDate} onChange={(v) => updateField('releaseDate', v)} style={nativeDateInputStyle} placeholder="公開日" /> : <StaticText>{formatDateWithWeek(formData.releaseDate)}</StaticText>}</Field>
                <Field label="鑑賞日">{isEditMode ? <MovieDatePicker value={formData.watchDate} onChange={(v) => updateField('watchDate', v)} /> : <StaticText>{formatDateWithWeek(formData.watchDate)}</StaticText>}</Field>
                <Field label="開演"><MovieTimePicker value={formData.startTime} onChange={(v) => updateField('startTime', v)} readOnly={!isEditMode} /></Field>
                <Field label="終演"><MovieTimePicker value={formData.endTime} onChange={(v) => updateField('endTime', v)} readOnly={!isEditMode} /></Field>
                <Field label="上映時間"><StaticText>{durationLabel || ''}</StaticText></Field>
              </Section>

              <Section title="出演者">
                {(formData.actors.length ? formData.actors : ['']).map((actor, index) => (
                  <div key={`actor-${index}`} style={{ display: 'flex', gap: 8, marginBottom: 10, width: '100%', minWidth: 0, alignItems: 'stretch' }}>
                    <Input value={actor} onChange={(v) => updateListField('actors', index, v)} placeholder="出演者名" readOnly={!isEditMode} />
                    {isEditMode && formData.actors.length > 1 && <RoundGhostButton onClick={() => removeListField('actors', index)}>削除</RoundGhostButton>}
                  </div>
                ))}
                {isEditMode && <AddButton onClick={() => addListField('actors')}>出演者を追加</AddButton>}
              </Section>

              <Section title="監督">
                {(formData.directors.length ? formData.directors : ['']).map((director, index) => (
                  <div key={`director-${index}`} style={{ display: 'flex', gap: 8, marginBottom: 10, width: '100%', minWidth: 0, alignItems: 'stretch' }}>
                    <Input value={director} onChange={(v) => updateListField('directors', index, v)} placeholder="監督名" readOnly={!isEditMode} />
                    {isEditMode && formData.directors.length > 1 && <RoundGhostButton onClick={() => removeListField('directors', index)}>削除</RoundGhostButton>}
                  </div>
                ))}
                {isEditMode && <AddButton onClick={() => addListField('directors')}>監督を追加</AddButton>}
              </Section>

              <Section title="ジャンル">
                <TagMultiSelectInput
                  values={formData.genres || []}
                  onChange={(v) => updateField('genres', v)}
                  candidates={movieGenres}
                  onAddCandidate={onAddMovieGenre}
                  placeholder="ジャンルを追加"
                  readOnly={!isEditMode}
                />
              </Section>

              <Section title="音楽情報">
                <MusicInfoEditor kind="movie" songs={formData.music || []} onChange={songs => updateField('music', songs)} />
              </Section>

              <Section title="感想">
                <textarea value={formData.memo || ''} onChange={(e) => updateField('memo', e.target.value)} placeholder="観たあとにメモを残せます" style={{ ...inputStyle, minHeight: 140, padding: 16, resize: 'vertical' }} />
              </Section>
            </>
          ) : (
            <>
              <ViewSection title="基本情報">
                <div style={infoGridStyle}>
                  <div style={infoItemStyle}>
                    <Label>劇場名</Label>
                    <Value placeholder="">{formData.theaterName}</Value>
                  </div>
                  <div style={infoItemStyle}>
                    <Label>スクリーン</Label>
                    <Value placeholder="">{formData.screenName}</Value>
                  </div>
                  <div style={infoItemStyle}>
                    <Label>座席</Label>
                    <Value placeholder="">{formData.seat}</Value>
                  </div>
                  <div style={infoItemStyle}>
                    <Label>料金</Label>
                    <Value placeholder="">{formData.price !== undefined ? `${formData.price.toLocaleString()} 円` : null}</Value>
                  </div>
                  <div style={infoItemStyle}>
                    <Label>Type</Label>
                    <Value placeholder="">{formData.type || '映画'}</Value>
                  </div>
                  <div style={infoItemStyle}>
                    <Label>制作国・地区</Label>
                    <Value placeholder="">{formData.region || 'その他'}</Value>
                  </div>
                  <div style={infoItemStyle}>
                    <Label>チケット種別</Label>
                    <Value placeholder="">{formData.ticketType}</Value>
                  </div>
                </div>
              </ViewSection>

              {relatedAnime ? (
                <ViewSection title="関連アニメ">
                  <button
                    type="button"
                    onClick={() => onOpenAnimeDetail?.(relatedAnime.id)}
                    style={{
                      width: '100%',
                      border: '1px solid rgba(83,190,232,0.18)',
                      background: 'rgba(255,255,255,0.72)',
                      borderRadius: 18,
                      padding: '14px 16px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      cursor: onOpenAnimeDetail ? 'pointer' : 'default',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          width: 58,
                          height: 80,
                          borderRadius: 12,
                          overflow: 'hidden',
                          flexShrink: 0,
                          background: 'rgba(83,190,232,0.08)',
                          boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                        }}
                      >
                        <RemoteImage
                          imageUrl={relatedAnime.posterUrl}
                          alt={relatedAnime.title}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          fallback={(
                            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, opacity: 0.3 }}>
                              📺
                            </div>
                          )}
                        />
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 15, fontWeight: 900, color: theme.colors.textMain, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {relatedAnime.title}
                        </div>
                        <div style={{ fontSize: 12, fontWeight: 800, color: theme.colors.primary, marginTop: 6 }}>
                          {formData.animeRelationType || '劇場版'}
                        </div>
                      </div>
                    </div>
                    <span style={{ fontSize: 20, color: theme.colors.primary, flexShrink: 0 }}>›</span>
                  </button>
                </ViewSection>
              ) : null}

              {formData.ticketType === '舞台挨拶' && formData.status === '発売前' && (
                <ViewSection title="舞台挨拶販売">
                  <div style={infoGridStyle}>
                    <div style={infoItemStyle}>
                      <Label>発売日</Label>
                      <Value placeholder="">{formData.saleAt ? formatDateTimeWithWeek(formData.saleAt) : null}</Value>
                    </div>
                    <div style={infoItemStyle}>
                      <Label>締切日</Label>
                      <Value placeholder="">{formData.deadlineAt ? formatDateTimeWithWeek(formData.deadlineAt) : null}</Value>
                    </div>
                    {formData.saleLink && (
                      <div>
                        <Label>販売ページ</Label>
                        <button
                          onClick={() => openExternal(formData.saleLink)}
                          style={{
                            border: 'none',
                            background: 'rgba(83, 190, 232, 0.12)',
                            color: theme.colors.primary,
                            fontSize: 14,
                            fontWeight: 800,
                            borderRadius: 999,
                            padding: '10px 14px',
                            cursor: 'pointer'
                          }}
                        >
                          販売ページを開く
                        </button>
                      </div>
                    )}
                  </div>
                </ViewSection>
              )}

              {formData.ticketType === '舞台挨拶' && formData.status === '抽選中' && (
                <ViewSection title="舞台挨拶抽選">
                  <div style={infoGridStyle}>
                    <div style={infoItemStyle}>
                      <Label>抽選名</Label>
                      <Value placeholder="">{formData.lotteryName}</Value>
                    </div>
                    <div style={infoItemStyle}>
                      <Label>抽選結果日時</Label>
                      <Value placeholder="">{formData.lotteryResultAt ? formatDateTimeWithWeek(formData.lotteryResultAt) : null}</Value>
                    </div>
                    {formData.lotteryUrl && (
                      <div>
                        <Label>抽選リンク</Label>
                        <button
                          onClick={() => openExternal(formData.lotteryUrl)}
                          style={{
                            border: 'none',
                            background: 'rgba(83, 190, 232, 0.12)',
                            color: theme.colors.primary,
                            fontSize: 14,
                            fontWeight: 800,
                            borderRadius: 999,
                            padding: '10px 14px',
                            cursor: 'pointer'
                          }}
                        >
                          抽選ページを開く
                        </button>
                      </div>
                    )}
                  </div>
                </ViewSection>
              )}


              {formData.ticketType === '舞台挨拶' && movieLotteryHistory.length > 0 && (
                <ViewSection title="抽選履歴" countLabel={`${movieLotteryHistory.length}件`}>
                  <div style={{ display: 'grid', gap: 10 }}>
                    {movieLotteryHistory.map((entry, index) => (
                      <div
                        key={`${entry.at}-${index}`}
                        style={{
                          borderRadius: 18,
                          border: '1px solid rgba(0,0,0,0.06)',
                          background: 'rgba(255,255,255,0.72)',
                          padding: '12px 14px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: 12,
                          alignItems: 'flex-start',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 14, fontWeight: 800, color: theme.colors.textMain }}>
                            {entry.result === 'WON' ? '当選' : '落選'}
                          </div>
                          <div style={{ fontSize: 12, color: theme.colors.textSecondary, fontWeight: 700, marginTop: 2, wordBreak: 'break-word' }}>
                            {entry.lotteryName || '舞台挨拶抽選'}
                          </div>
                          {(entry.lotteryResultAt || entry.at) && (
                            <div style={{ fontSize: 12, color: theme.colors.textWeak, marginTop: 4 }}>
                              結果：{formatDateTimeWithWeek(entry.lotteryResultAt || entry.at)}
                            </div>
                          )}
                        </div>
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 900,
                            padding: '4px 10px',
                            borderRadius: 999,
                            background: entry.result === 'WON' ? 'rgba(83,190,232,0.14)' : 'rgba(226,232,240,1)',
                            color: entry.result === 'WON' ? theme.colors.primary : theme.colors.textSecondary,
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                          }}
                        >
                          {entry.result === 'WON' ? '当選' : '落選'}
                        </div>
                      </div>
                    ))}
                  </div>
                </ViewSection>
              )}

              <ViewSection title="日時情報">
                <div style={infoGridStyle}>
                  <div style={infoItemStyle}>
                    <Label>公開日</Label>
                    <Value placeholder="">{formatDateWithWeek(formData.releaseDate)}</Value>
                  </div>
                  <div style={infoItemStyle}>
                    <Label>鑑賞日</Label>
                    <Value placeholder="">{formatDateWithWeek(formData.watchDate)}</Value>
                  </div>
                  <div style={infoItemStyle}>
                    <Label>開演</Label>
                    <Value placeholder="">{formData.startTime}</Value>
                  </div>
                  <div style={infoItemStyle}>
                    <Label>終演</Label>
                    <Value placeholder="">{formData.endTime}</Value>
                  </div>
                  <div style={infoItemStyle}>
                    <Label>上映時間</Label>
                    <Value placeholder="">{durationLabel || null}</Value>
                  </div>
                </div>
              </ViewSection>

              <ViewSection title="出演者" countLabel={formData.actors.length ? `${formData.actors.length}名` : undefined}>
                <div style={{ display: 'grid', gap: 10 }}>
                  {(formData.actors.length ? formData.actors : ['']).map((actor, index) => {
                    const followedActor = actor ? findFollowedActor(actor) : undefined;
                    return (
                      <div key={`actor-${index}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, background: 'rgba(255,255,255,0.62)', borderRadius: 16, padding: '10px 12px', border: '1px solid rgba(15,23,42,0.05)' }}>
                        {followedActor ? (
                          <button
                            type="button"
                            onClick={() => onOpenActorDetail?.(followedActor.id)}
                            style={{ border: 'none', background: 'transparent', padding: 0, color: theme.colors.text, fontSize: 14, fontWeight: 900, cursor: 'pointer', textAlign: 'left', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                          >
                            {actor}
                          </button>
                        ) : (
                          <span style={{ color: theme.colors.text, fontSize: 14, fontWeight: 800, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{actor}</span>
                        )}
                        {actor && (
                          followedActor ? (
                            <button type="button" onClick={() => onOpenActorDetail?.(followedActor.id)} style={{ border: 'none', borderRadius: 999, padding: '8px 12px', background: 'rgba(83,190,232,0.12)', color: theme.colors.primary, fontSize: 12, fontWeight: 900, cursor: 'pointer', whiteSpace: 'nowrap' }}>詳細</button>
                          ) : (
                            <button type="button" onClick={() => onFollowActor?.(actor)} style={{ border: 'none', borderRadius: 999, padding: '8px 12px', background: 'rgba(83,190,232,0.12)', color: theme.colors.primary, fontSize: 12, fontWeight: 900, cursor: 'pointer', whiteSpace: 'nowrap' }}>+ フォロー</button>
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              </ViewSection>

              <ViewSection title="監督" countLabel={formData.directors.length ? `${formData.directors.length}名` : undefined}>
                <div style={{ display: 'grid', gap: 10 }}>
                  {(formData.directors.length ? formData.directors : ['']).map((director, index) => (
                    <Value key={`director-${index}`}>{director}</Value>
                  ))}
                </div>
              </ViewSection>

              {formData.genres && formData.genres.length > 0 && (
                <ViewSection title="ジャンル" countLabel={`${formData.genres.length}件`}>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {formData.genres.map((genre, idx) => (
                      <span key={idx} style={{ background: 'rgba(83, 190, 232, 0.15)', color: theme.colors.primary, padding: '6px 12px', borderRadius: 12, fontSize: 13, fontWeight: 700 }}>{genre}</span>
                    ))}
                  </div>
                </ViewSection>
              )}

              {(formData.music || []).length > 0 && <ViewSection title="音楽情報" countLabel={`${formData.music!.length}曲`}>
                <MusicInfoList songs={formData.music} showType />
              </ViewSection>}

              <ViewSection title="感想" defaultOpen={!!formData.memo}>
                <Value style={{ whiteSpace: 'pre-wrap', lineHeight: 1.65, fontWeight: 600 }}>{formData.memo || null}</Value>
              </ViewSection>
            </>
          )}

          {!isEditMode && <RelatedDramasSection kind="movie" id={movie.id}/> }
      <UnsavedChangesDialog
            open={backGuard.isDialogOpen}
            onSaveAndBack={backGuard.saveAndBack}
            onDiscardAndBack={backGuard.discardAndBack}
            onCancel={backGuard.cancelBack}
          />
    </DetailPageLayout>
  );
};
