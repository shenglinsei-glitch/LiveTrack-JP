import { AnnouncementDatePicker } from '@/components/common/AnnouncementDatePicker';
import { formatAnnouncementDate } from '@/domain/partialDate';
import { SongListEditor } from '@/components/music/SongListEditor';
import React, { useState, useEffect, useRef } from 'react';
import { theme } from '@/components/common/theme';
import { GlassCard } from '@/components/common/GlassCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Artist, Tour, Concert, Status, LotteryHistoryItem, GoodsItem } from '@/domain/types';
import { Icons, IconButton } from '@/components/common/IconButton';
import { EditorBackButton } from '@/components/common/EditorBackButton';
import { UnsavedChangesDialog } from '@/components/common/UnsavedChangesDialog';
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard';
import { sortPerformancesForDisplay, checkGlobalDateConflicts } from '@/domain/logic';
import { PageShell } from '@/components/common/PageShell';
import { TagSelectInput } from '@/components/common/TagSelectInput';
import { DynamicListEditor } from '@/components/detail/DynamicListEditor';
import { GoodsSection } from '@/components/detail/GoodsSection';
import { NativeDateTimeInput } from '@/components/common/nativeDateInput';
import { ConcertGroupEditor } from '@/components/ConcertGroupEditor';
import { makeConcert, getConcertDefaults } from '@/domain/concertGroups';

const generateId = () => Math.random().toString(36).substr(2, 9);

const Field: React.FC<{ label: string; description?: string; children: React.ReactNode }> = ({ label, children, description }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '100%', minWidth: 0 }}>
    <label style={{ fontSize: '12px', color: theme.colors.textSecondary, marginLeft: '4px', fontWeight: 'bold' }}>{label}</label>
    {children}
    {description && <div style={{ fontSize: '10px', color: theme.colors.textWeak, marginLeft: '4px' }}>{description}</div>}
  </div>
);

interface Props {
  artistId: string;
  tourId?: string;
  tour?: Tour;
  allArtists: Artist[];
  onSave: (updatedTour: Tour) => void;
  onCancel: () => void;
  onDeleteTour: (artistId: string, tourId: string) => void;
  venues?: string[];
  onAddVenue?: (venue: string) => void;
}

const statusOptions: { value: Status; label: string; color: string }[] = [
  { value: '発売前', label: '発売前', color: theme.colors.status['発売前'] },
  { value: '検討中', label: '検討中', color: theme.colors.status['検討中'] },
  { value: '抽選中', label: '抽選中', color: theme.colors.status['抽選中'] },
  { value: '参戦予定', label: '参戦予定', color: theme.colors.status['参戦予定'] },
  { value: '参戦済み', label: '参戦済み', color: theme.colors.status['参戦済み'] },
  { value: '見送', label: '見送', color: theme.colors.status['見送'] },
];

const StatusPicker = ({ value, onChange }: { value: Status; onChange: (s: Status) => void }) => {
  const [isOpen, setIsOpen] = useState(false);
  const current = statusOptions.find(o => o.value === value) || statusOptions[0];
  return (
    <div style={{ position: 'relative' }}>
      <div
        onClick={() => setIsOpen(!isOpen)}
        style={{ ...inputStyle, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: current.color }} />
          {current.label}
        </div>
        <span style={{ fontSize: '10px', opacity: 0.5 }}>{isOpen ? '▲' : '▼'}</span>
      </div>
      {isOpen && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 100 }} onClick={() => setIsOpen(false)} />
          <GlassCard padding="8px" style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 101, marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
            {statusOptions.map(opt => (
              <div
                key={opt.value}
                onClick={() => { onChange(opt.value); setIsOpen(false); }}
                style={{
                  padding: '10px 12px', borderRadius: '8px', fontSize: '14px', fontWeight: '600', cursor: 'pointer',
                  background: value === opt.value ? 'rgba(83, 190, 232, 0.1)' : 'transparent',
                  color: value === opt.value ? theme.colors.primary : theme.colors.textMain,
                  display: 'flex', alignItems: 'center', gap: '8px'
                }}
              >
                <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: opt.color }} />{opt.label}
              </div>
            ))}
          </GlassCard>
        </>
      )}
    </div>
  );
};


const nativeDateInputStyle: React.CSSProperties = {
  width: '100%',
  maxWidth: '100%',
  minWidth: 0,
  boxSizing: 'border-box',
  minHeight: 44,
  padding: '0 12px',
  borderRadius: '12px',
  border: '1px solid rgba(0,0,0,0.08)',
  background: 'white',
  fontSize: '14px',
  outline: 'none',
  colorScheme: 'light',
  WebkitAppearance: 'none',
  appearance: 'none',
};

const CustomDatePicker = ({ value, onChange, showTime = false, placeholder }: { value: string | null | undefined; onChange: (val: string) => void; showTime?: boolean; placeholder?: string }) => (
  <NativeDateTimeInput
    type={showTime ? 'datetime-local' : 'date'}
    value={value}
    onChange={onChange}
    placeholder={placeholder || '未設定'}
    style={nativeDateInputStyle}
  />
);

export const ConcertEditorPage: React.FC<Props> = ({ artistId, tourId, tour, allArtists, onSave, onCancel, onDeleteTour, venues = [], onAddVenue }) => {
  const getInitialData = (): Tour => {
    const base = tourId && tour ? { ...tour } : { id: generateId(), name: '', imageUrl: '', memo: '', concerts: [], officialUrl: '' };
    return {
      ...base,
      concerts: Array.isArray(base.concerts) ? base.concerts : [],
    };
  };
  const [formData, setFormData] = useState<Tour>(getInitialData);
  const initialSnapshotRef = useRef<string>(JSON.stringify(formData));
  const [imageUrlDraft, setImageUrlDraft] = useState(formData.imageUrl);
  const [hasChanges, setHasChanges] = useState(false);
  const [groupDraft, setGroupDraft] = useState(false);
  const [songBatchPending, setSongBatchPending] = useState(false);
  const [expandedConcertId, setExpandedConcertId] = useState<string | null>(null);
  const [isDeleteTourModalOpen, setIsDeleteTourModalOpen] = useState(false);
  const [isDeleteConcertModalOpen, setIsDeleteConcertModalOpen] = useState<string | null>(null);
  const [conflictDates, setConflictDates] = useState<string[]>([]);

  useEffect(() => {
    if (tour) {
      const normalized = {
        ...tour,
        concerts: Array.isArray(tour.concerts) ? tour.concerts : [],
      };
      setFormData(normalized);
      setImageUrlDraft(normalized.imageUrl);
      initialSnapshotRef.current = JSON.stringify(normalized);
    }
  }, [tourId, tour]);

  useEffect(() => {
    setHasChanges(JSON.stringify(formData) !== initialSnapshotRef.current);
  }, [formData]);

  const handleSave = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();

    if (songBatchPending) {
      window.alert('セットリストの一括入力を追加または上書きしてから保存してください。');
      return false;
    }
    if (groupDraft) {
      window.alert("一括追加・共通抽選の未反映の入力があります。反映するか、入力をリセットしてください。");
      return false;
    }
    if (!formData.name.trim()) {
      window.alert("ツアー名を入力してください。");
      return false;
    }

    const conflicts = checkGlobalDateConflicts(allArtists, formData.id, formData.concerts);
    if (conflicts.length > 0) {
      setConflictDates(conflicts);
      return false;
    }

    if (onAddVenue) {
      formData.concerts.forEach((concert) => {
        const trimmed = concert.venue?.trim();
        if (trimmed) onAddVenue(trimmed);
      });
    }

    onSave(formData);
  };

  const handleAddConcert = () => {
    if (songBatchPending && !window.confirm('未反映のセットリスト入力を破棄しますか？')) return;
    const nc = makeConcert(formData, '');
    setFormData(prev => ({ ...prev, concertDefaults: getConcertDefaults(prev), concerts: [...(prev.concerts || []), nc] }));
    setExpandedConcertId(nc.id);
  };

  const handleUpdateConcert = (id: string, updates: Partial<Concert>) =>
    setFormData(prev => ({ ...prev, concerts: (prev.concerts || []).map(c => {
      if (c.id !== id) return c;
      const roundFields = ['lotteryName', 'saleAt', 'deadlineAt', 'resultAt'] as const;
      const detach = c.lotteryRoundId && (roundFields.some(k => k in updates && (updates[k] || null) !== (c[k] || null)) || (c.status === '見送' && updates.status && ['発売前', '検討中', '抽選中'].includes(updates.status))); 
      return { ...c, ...updates, ...(detach ? { lotteryRoundId: undefined } : {}) };
    }) }));

  const handleLoadImage = () => {
    if (imageUrlDraft.trim()) {
      setFormData(p => ({ ...p, imageUrl: imageUrlDraft.trim() }));
    }
  };


  const backGuard = useUnsavedChangesGuard({
    isDirty: hasChanges || groupDraft || songBatchPending,
    onBack: onCancel,
    onSaveAndBack: () => handleSave(),
  });

  return (
    <PageShell header={
      <header style={headerStyle}>
        <EditorBackButton onClick={backGuard.requestBack} style={{ background: 'transparent', boxShadow: 'none' }} />
        <h2 style={{ fontSize: '17px', margin: 0, fontWeight: 'bold' }}>ツアー・公演編集</h2>
        {tourId ? (
          <IconButton icon={<Icons.Trash />} onClick={() => setIsDeleteTourModalOpen(true)} size={40} style={{ color: theme.colors.error, border: 'none', background: 'transparent', boxShadow: 'none' }} />
        ) : (
          <div style={{ width: 40 }} />
        )}
      </header>
    }>
      <div style={{ paddingBottom: '160px' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '24px' }}>
          <div style={{ width: '120px', height: '160px', borderRadius: '16px', background: '#F3F4F6', border: '4px solid white', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {formData.imageUrl ? <img src={formData.imageUrl} referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span style={{ fontSize: '32px', opacity: 0.2 }}>🎸</span>}
          </div>
        </div>

        <section style={{ marginBottom: theme.spacing.xl }}>
          <h3 style={sectionTitleStyle}>ツアー情報</h3>
          <GlassCard padding={theme.spacing.md} style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.md }}>
            <Field label="ツアー名"><input type="text" value={formData.name} onChange={e => setFormData(p => ({ ...p, name: e.target.value }))} style={inputStyle} /></Field>
            <Field label="画像URL">
              <div style={{ display: 'flex', gap: '8px', width: '100%', minWidth: 0, alignItems: 'stretch' }}>
                <input
                  type="url"
                  value={imageUrlDraft}
                  onChange={e => setImageUrlDraft(e.target.value)}
                  style={inputStyle}
                />
                <button
                  type="button"
                  onClick={handleLoadImage}
                  style={{
                    padding: '0 16px',
                    borderRadius: '12px',
                    border: '1px solid rgba(0,0,0,0.08)',
                    background: 'white',
                    color: theme.colors.textSecondary,
                    fontSize: '13px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    transition: 'all 0.2s',
                  }}
                >
                  読み込み
                </button>
              </div>
            </Field>
            <Field label="公式サイトURL"><input type="url" value={formData.officialUrl || ''} onChange={e => setFormData(p => ({ ...p, officialUrl: e.target.value }))} style={inputStyle} /></Field>
          </GlassCard>
        </section>

        <ConcertGroupEditor key={formData.id} tour={formData} onChange={setFormData} onDraftChange={setGroupDraft} venues={venues} onAddVenue={onAddVenue} />

        <section style={{ marginBottom: theme.spacing.xl }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: theme.spacing.sm }}>
            <h3 style={{ ...sectionTitleStyle, marginBottom: 0 }}>公演一覧</h3>
            <button type="button" onClick={handleAddConcert} style={actionButtonStyle}>＋ 公演追加</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.sm }}>
            {sortPerformancesForDisplay(formData.concerts || []).map(c => {
              const exp = expandedConcertId === c.id;
              const isAttending = c.status === '参戦予定' || c.status === '参戦済み';

              return (
                <GlassCard key={c.id} padding="0" style={{ position: 'relative', zIndex: exp ? 10 : 1 }}>
                  <div onClick={() => { if (!songBatchPending || window.confirm('未反映のセットリスト入力を破棄しますか？')) setExpandedConcertId(exp ? null : c.id); }} style={{ padding: theme.spacing.md, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: '700', minWidth: 0, wordBreak: 'break-word' }}>{formatAnnouncementDate(c.concertAt || c.date)}</div>
                      <div style={{ fontSize: '12px', color: theme.colors.textSecondary, minWidth: 0, wordBreak: 'break-word' }}>{c.venue || '会場未入力'}</div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 'bold', color: theme.colors.status[c.status] }}>{c.status}</span>
                      <span>{exp ? '▲' : '▼'}</span>
                    </div>
                  </div>
                  {exp && (
                    <div style={{ padding: theme.spacing.md, borderTop: '1px solid rgba(0,0,0,0.05)', display: 'flex', flexDirection: 'column', gap: theme.spacing.md }}>
                      {/* 基本情報 */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
                        <Field label="ステータス"><StatusPicker value={c.status} onChange={v => handleUpdateConcert(c.id, { status: v, isParticipated: v === '参戦予定' || v === '参戦済み', ...(v !== c.status && (v === '発売前' || v === '検討中' || v === '抽選中') ? { lotteryResult: null } : {}) })} /></Field>
                        <Field label="会場">
                          <TagSelectInput
                            value={c.venue}
                            onChange={v => handleUpdateConcert(c.id, { venue: v })}
                            candidates={venues}
                            onAddCandidate={onAddVenue}
                            placeholder="会場を入力"
                          />
                        </Field>
                      </div>

                      {/* 日時 */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '12px' }}>
                        <Field label="開演日"><AnnouncementDatePicker value={c.concertAt || c.date} onChange={v => handleUpdateConcert(c.id, { concertAt: v, date: v })} style={nativeDateInputStyle} placeholder="開演日" /></Field>
                        <Field label="開場時刻"><NativeDateTimeInput type="time" value={c.doorTime || ''} onChange={value => handleUpdateConcert(c.id, { doorTime: value })} style={inputStyle} /></Field>
                        <Field label="開演時刻"><NativeDateTimeInput type="time" value={c.startTime || ''} onChange={value => handleUpdateConcert(c.id, { startTime: value })} style={inputStyle} /></Field>
                      </div>

                      {/* チケット情報 - 参戦予定/参戦済みの場合のみ */}
                      {isAttending && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
                          <Field label="座席種類"><input type="text" value={c.seatType || ''} onChange={e => handleUpdateConcert(c.id, { seatType: e.target.value })} style={inputStyle} placeholder="例：SS席" /></Field>
                          <Field label="座席"><input type="text" value={c.seatLocation || ''} onChange={e => handleUpdateConcert(c.id, { seatLocation: e.target.value })} style={inputStyle} placeholder="例：1階 A列 10番" /></Field>
                        </div>
                      )}

                      {/* 販売・抽選情報 */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
                        {c.status === '発売前' && <Field label="発売日"><CustomDatePicker value={c.saleAt} onChange={v => handleUpdateConcert(c.id, { saleAt: v })} showTime /></Field>}
                        {(c.status === '検討中' || c.status === '発売前') && <Field label="締切日"><CustomDatePicker value={c.deadlineAt} onChange={v => handleUpdateConcert(c.id, { deadlineAt: v })} showTime /></Field>}
                        {['発売前', '検討中', '抽選中'].includes(c.status) && <Field label="結果日"><CustomDatePicker value={c.resultAt} onChange={v => handleUpdateConcert(c.id, { resultAt: v })} showTime /></Field>}
                        <Field label="チケット価格"><input type="number" value={c.price || ''} onChange={e => handleUpdateConcert(c.id, { price: Number(e.target.value) })} style={inputStyle} /></Field>
                        <Field label="抽選名"><input type="text" value={c.lotteryName || ''} onChange={e => handleUpdateConcert(c.id, { lotteryName: e.target.value })} style={inputStyle} /></Field>
                      </div>
                      <Field label="販売サイトURL"><input type="url" value={c.saleLink} onChange={e => handleUpdateConcert(c.id, { saleLink: e.target.value })} style={inputStyle} /></Field>

                      {/* 抽選履歴は落選・再申込時も表示 */}
                      {(isAttending || !!c.lotteryHistory?.length) && (
                        <div>
                          <div style={{ fontSize: '12px', color: theme.colors.textSecondary, marginBottom: 8, fontWeight: 'bold' }}>抽選履歴</div>
                          <DynamicListEditor<LotteryHistoryItem>
                            items={c.lotteryHistory || []}
                            onChange={(items) => handleUpdateConcert(c.id, { lotteryHistory: items })}
                            createNew={() => ({ id: generateId(), at: new Date().toISOString(), result: 'LOST', lotteryName: '', resultAt: null })}
                            itemLabel="抽選履歴"
                            renderItem={(item, _, onUpdate) => (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                <input
                                  type="text"
                                  value={item.lotteryName || ''}
                                  onChange={(e) => onUpdate({ ...item, lotteryName: e.target.value })}
                                  placeholder="抽選名"
                                  style={inputStyle}
                                />
                                <select
                                  value={item.result}
                                  onChange={(e) => onUpdate({ ...item, result: e.target.value as 'WON' | 'LOST' })}
                                  style={inputStyle}
                                >
                                  <option value="WON">当選</option>
                                  <option value="LOST">落選</option>
                                </select>
                              </div>
                            )}
                          />
                        </div>
                      )}

                      {/* セットリスト - 参戦済みの場合のみ */}
                      {c.status === '参戦済み' && (
                        <div>
                          <div style={{ fontSize: '12px', color: theme.colors.textSecondary, marginBottom: 8, fontWeight: 'bold' }}>セットリスト</div>
                          <SongListEditor items={c.setlist || []} onPendingChange={setSongBatchPending} onChange={items => handleUpdateConcert(c.id, { setlist: items })} />
                        </div>
                      )}

                      {isAttending && (
                        <div>
                          <div style={{ fontSize: '12px', color: theme.colors.textSecondary, marginBottom: 8, fontWeight: 'bold' }}>グッズ</div>
                          <GoodsSection<GoodsItem>
                            items={c.goods || []}
                            onChange={(items) => handleUpdateConcert(c.id, { goods: items })}
                            isEditMode
                            itemLabel="グッズ"
                          />
                        </div>
                      )}

                      <button type="button" onClick={() => setIsDeleteConcertModalOpen(c.id)} style={{ padding: '8px', color: theme.colors.error, background: 'none', border: 'none', cursor: 'pointer', fontSize: '12px' }}>この公演を削除</button>
                    </div>
                  )}
                </GlassCard>
              );
            })}
          </div>
        </section>

        <button
          type="button"
          disabled={(!hasChanges && !groupDraft) || !formData.name}
          onClick={handleSave}
          style={{
            width: '100%', padding: '16px', borderRadius: '16px',
            background: (!hasChanges && !groupDraft) || !formData.name ? 'rgba(0,0,0,0.05)' : theme.colors.primary,
            color: 'white', border: 'none', fontWeight: 'bold', cursor: 'pointer'
          }}
        >
          保存
        </button>

        <ConfirmDialog isOpen={conflictDates.length > 0} title="同日公演の確認" message={`同日に他公演があります：${conflictDates.join(', ')}`} confirmLabel="強制保存" onClose={() => setConflictDates([])} onConfirm={() => { formData.concerts.forEach(c => { if (c.venue?.trim()) onAddVenue?.(c.venue.trim()); }); onSave(formData); }} />
        <UnsavedChangesDialog open={backGuard.isDialogOpen} onSaveAndBack={backGuard.saveAndBack} onDiscardAndBack={backGuard.discardAndBack} onCancel={backGuard.cancelBack} />
        <ConfirmDialog isOpen={isDeleteTourModalOpen} title="ツアー削除" message="すべて削除されます。復元不可。" confirmLabel="削除" isDestructive onClose={() => setIsDeleteTourModalOpen(false)} onConfirm={() => onDeleteTour(artistId, formData.id)} />
        <ConfirmDialog isOpen={!!isDeleteConcertModalOpen} title="公演削除" message="この公演を削除しますか？" confirmLabel="削除" isDestructive onClose={() => setIsDeleteConcertModalOpen(null)} onConfirm={() => isDeleteConcertModalOpen && setFormData(p => ({ ...p, concerts: p.concerts.filter(c => c.id !== isDeleteConcertModalOpen) }))} />
      </div>
    </PageShell>
  );
};

const headerStyle: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 100, background: theme.colors.background, padding: '8px 0', borderBottom: '1px solid rgba(0,0,0,0.05)' };
const sectionTitleStyle: React.CSSProperties = { fontSize: '13px', color: theme.colors.textSecondary, fontWeight: 'bold', marginBottom: '8px' };
const inputStyle: React.CSSProperties = { width: '100%', maxWidth: '100%', minWidth: 0, boxSizing: 'border-box', padding: '12px', borderRadius: '12px', border: '1px solid rgba(0,0,0,0.08)', background: 'white', fontSize: '14px', outline: 'none' };
const actionButtonStyle: React.CSSProperties = { border: 'none', background: 'none', color: theme.colors.primary, fontSize: '14px', fontWeight: '600', cursor: 'pointer' };
