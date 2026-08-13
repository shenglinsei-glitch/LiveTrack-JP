import React, { useEffect, useMemo, useState } from 'react';
import { Gacha, GachaKind, GachaPrize, GachaStatus } from '@/domain/types';
import { DetailHeader, DetailChip } from '@/components/detail/DetailHeader';
import { DetailPageLayout } from '@/components/detail/DetailPageLayout';
import { Label, SectionTitle, Value } from '@/components/detail/DetailText';
import { GlassCard } from '@/components/common/GlassCard';
import { Icons, IconButton } from '@/components/common/IconButton';
import { theme } from '@/components/common/theme';
import { NativeDateTimeInput, centeredNativeDateTimeInputStyle } from '@/components/common/nativeDateInput';
import { deriveGachaStatus, formatCurrency, formatDate, formatDateTime, GACHA_STATUSES, getGachaStats, getGachaStatusTone, getPrizeSoldAmount } from '@/utils/gacha';
import { compressImageFileToAvatarDataUrl, getDataUrlByteSize, type AvatarCropOptions } from '@/utils/imageCompression';
import { UnsavedChangesDialog } from '@/components/common/UnsavedChangesDialog';
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard';

interface GachaDetailPageProps {
  gacha: Gacha;
  onUpdateGacha: (gacha: Gacha) => void;
  onDeleteGacha: (id: string) => void;
  onBack: () => void;
  initialEditMode?: boolean;
  initialIsNew?: boolean;
}

const GACHA_KINDS: GachaKind[] = ['ガチャ', '一番くじ', 'ブラインド商品', 'ランダム特典', 'その他'];
type PrizeResultViewMode = 'list' | 'image';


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

const nativeDateInputStyle: React.CSSProperties = {
  ...inputStyle,
  ...centeredNativeDateTimeInputStyle,
  colorScheme: 'light',
  WebkitAppearance: 'none',
  appearance: 'none',
};

const sectionCardStyle: React.CSSProperties = { marginBottom: 14 };
const collapseButtonStyle: React.CSSProperties = { width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, background: 'transparent', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' };
const infoGridStyle: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16 };
const infoItemStyle: React.CSSProperties = { minWidth: 0, wordBreak: 'break-word' };
const resultViewToggleStyle: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 2, padding: 3, borderRadius: 999, background: 'rgba(255,255,255,0.66)', border: '1px solid rgba(15,23,42,0.06)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.5)', flexShrink: 0 };
const resultViewButtonStyle = (active: boolean): React.CSSProperties => ({ minHeight: 24, minWidth: 44, borderRadius: 999, border: 'none', padding: '0 8px', background: active ? theme.colors.primary : 'transparent', color: active ? '#fff' : theme.colors.textWeak, fontSize: 11, fontWeight: 900, cursor: 'pointer', transition: 'all 0.18s ease', boxShadow: active ? '0 5px 12px rgba(83,190,232,0.20)' : 'none' });


const createId = (prefix = 'gacha-prize') => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const getPrizeImageSrc = (prize: GachaPrize) => prize.imageData || prize.imageUrl || '';
const formatFileSize = (bytes: number) => {
  if (!bytes) return '0KB';
  if (bytes < 1024) return `${bytes}B`;
  return `${Math.max(1, Math.round(bytes / 1024))}KB`;
};

const Input: React.FC<{ value: string; onChange: (v: string) => void; placeholder?: string; type?: string; suffix?: string }> = ({ value, onChange, placeholder, type = 'text', suffix }) => (
  <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: '100%', minWidth: 0 }}>
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} type={type} style={{ ...inputStyle, paddingRight: suffix ? 50 : inputStyle.paddingRight }} />
    {suffix && <span style={{ position: 'absolute', right: 16, fontSize: 14, color: theme.colors.textSecondary, fontWeight: 800 }}>{suffix}</span>}
  </div>
);

const TextArea: React.FC<{ value: string; onChange: (v: string) => void; placeholder?: string }> = ({ value, onChange, placeholder }) => (
  <textarea
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder={placeholder}
    style={{
      ...inputStyle,
      minHeight: 110,
      padding: '14px 16px',
      resize: 'vertical',
      lineHeight: 1.6,
      fontFamily: 'inherit',
    }}
  />
);

const DatePicker: React.FC<{ value?: string; onChange: (v: string) => void }> = ({ value, onChange }) => (
  <NativeDateTimeInput type="date" value={value} onChange={onChange} style={nativeDateInputStyle} />
);

const DateTimePicker: React.FC<{ value?: string; onChange: (v: string) => void }> = ({ value, onChange }) => (
  <NativeDateTimeInput type="datetime-local" value={value} onChange={onChange} style={nativeDateInputStyle} />
);

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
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

const ViewSection: React.FC<{ title: string; children: React.ReactNode; countLabel?: string; defaultOpen?: boolean; titleRight?: React.ReactNode }> = ({ title, children, countLabel, defaultOpen = true, titleRight }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <GlassCard padding="20px" style={sectionCardStyle}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <button type="button" onClick={() => setOpen(v => !v)} style={{ ...collapseButtonStyle, width: 'auto', flex: 1, minWidth: 0 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <SectionTitle title={title} style={{ marginTop: 0, marginBottom: open ? 12 : 0 }} dividerStyle={{ opacity: open ? 1 : 0 }} />
          </div>
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingTop: 0, flexShrink: 0 }}>
          {open && titleRight ? titleRight : null}
          {countLabel ? <span style={{ fontSize: 11, fontWeight: 800, color: theme.colors.textWeak, whiteSpace: 'nowrap' }}>{countLabel}</span> : null}
          <button type="button" onClick={() => setOpen(v => !v)} aria-label={open ? '閉じる' : '開く'} style={{ width: 26, height: 26, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 999, border: 'none', background: 'transparent', padding: 0, cursor: 'pointer' }}>
            <Icons.ChevronLeft style={{ width: 18, height: 18, color: theme.colors.textWeak, transform: open ? 'rotate(-90deg)' : 'rotate(180deg)', transition: 'transform 0.2s ease' }} />
          </button>
        </div>
      </div>
      {open ? children : null}
    </GlassCard>
  );
};

const SelectRow: React.FC<{ options: string[]; value: string; onChange: (v: string) => void }> = ({ options, value, onChange }) => (
  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
    {options.map(opt => (
      <button key={opt} type="button" onClick={() => onChange(opt)} style={{ flex: 1, minWidth: 86, padding: '12px', borderRadius: 14, border: opt === value ? `2px solid ${theme.colors.primary}` : '1px solid rgba(0,0,0,0.08)', background: opt === value ? 'rgba(83,190,232,0.08)' : 'white', color: opt === value ? theme.colors.primary : theme.colors.text, fontSize: 14, fontWeight: 800, cursor: 'pointer' }}>
        {opt}
      </button>
    ))}
  </div>
);

const AddButton: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
  <button type="button" onClick={onClick} style={{ padding: '12px', borderRadius: 14, border: '1px dashed rgba(0,0,0,0.2)', background: 'transparent', color: theme.colors.textSecondary, fontSize: 14, fontWeight: 800, cursor: 'pointer' }}>+ {children}</button>
);

const DeleteButton: React.FC<{ onClick: () => void; label?: string }> = ({ onClick, label = '削除' }) => (
  <button type="button" onClick={onClick} style={{ padding: '10px 14px', borderRadius: 12, border: '1px solid rgba(0,0,0,0.1)', background: 'white', color: theme.colors.error, fontSize: 13, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' }}>{label}</button>
);

const StatTile: React.FC<{ label: string; value: React.ReactNode; strong?: boolean; negative?: boolean }> = ({ label, value, strong, negative }) => (
  <div style={{ borderRadius: 18, background: strong ? 'rgba(83,190,232,0.12)' : 'rgba(255,255,255,0.62)', border: strong ? '1px solid rgba(83,190,232,0.18)' : '1px solid rgba(15,23,42,0.05)', padding: '14px 12px', minWidth: 0 }}>
    <div style={{ fontSize: 11, fontWeight: 900, color: theme.colors.textWeak, marginBottom: 4 }}>{label}</div>
    <div style={{ fontSize: strong ? 20 : 16, fontWeight: 900, color: negative ? theme.colors.error : strong ? theme.colors.primary : theme.colors.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</div>
  </div>
);

const PrizeThumb: React.FC<{ prize: GachaPrize; size?: number }> = ({ prize, size = 58 }) => {
  const src = getPrizeImageSrc(prize);
  return (
    <div style={{ width: size, height: size, borderRadius: Math.max(14, Math.round(size * 0.28)), overflow: 'hidden', background: '#ffffff', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid rgba(15,23,42,0.04)' }}>
      {src ? <img src={src} alt={prize.name} style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#ffffff', display: 'block' }} /> : <span style={{ fontSize: Math.round(size * 0.43), opacity: 0.28 }}>🎁</span>}
    </div>
  );
};


const ResultViewToggle: React.FC<{ value: PrizeResultViewMode; onChange: (value: PrizeResultViewMode) => void }> = ({ value, onChange }) => (
  <div style={resultViewToggleStyle} aria-label="抽選結果表示切替">
    <button type="button" onClick={() => onChange('list')} style={resultViewButtonStyle(value === 'list')}>リスト</button>
    <button type="button" onClick={() => onChange('image')} style={resultViewButtonStyle(value === 'image')}>画像</button>
  </div>
);

const PrizeImageTile: React.FC<{ prize: GachaPrize }> = ({ prize }) => {
  const src = getPrizeImageSrc(prize);
  const title = prize.name || '名称未設定';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
        minWidth: 0,
        alignSelf: 'start',
        borderRadius: 17,
        padding: 5,
        background: 'rgba(255,255,255,0.70)',
        border: '1px solid rgba(15,23,42,0.045)',
        boxShadow: '0 3px 12px rgba(15,23,42,0.045)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '1 / 0.92',
          borderRadius: 13,
          overflow: 'hidden',
          background: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {src ? (
          <img
            src={src}
            alt={title}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              display: 'block',
              background: '#fff',
            }}
          />
        ) : (
          <span style={{ fontSize: 38, opacity: 0.24 }}>🎁</span>
        )}
      </div>
      <div
        title={title}
        style={{
          minHeight: 18,
          padding: '0 2px 1px',
          textAlign: 'center',
          color: theme.colors.text,
          fontSize: 11.5,
          fontWeight: 900,
          lineHeight: 1.18,
          wordBreak: 'break-word',
          overflow: 'hidden',
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
        }}
      >
        {title}
      </div>
    </div>
  );
};

const cropSliderStyle: React.CSSProperties = { width: '100%', accentColor: theme.colors.primary };
const cropNumberStyle: React.CSSProperties = { width: 76, border: '1px solid rgba(15,23,42,0.12)', borderRadius: 10, padding: '7px 8px', fontSize: 12, fontWeight: 800, color: theme.colors.textSecondary, background: '#fff' };

const PrizeImageEditor: React.FC<{ prize: GachaPrize; onUpdate: (updates: Partial<GachaPrize>) => void }> = ({ prize, onUpdate }) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [crop, setCrop] = useState<Required<AvatarCropOptions>>({ zoom: 1, offsetX: 0, offsetY: 0 });
  const inputId = `gacha-prize-image-${prize.id}`;
  const localSize = getDataUrlByteSize(prize.imageData);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const updateCrop = (updates: Partial<Required<AvatarCropOptions>>) => setCrop(prev => ({ ...prev, ...updates }));

  const resetCropPreview = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setCrop({ zoom: 1, offsetX: 0, offsetY: 0 });
  };

  const handleUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      const text = '画像ファイルを選択してください。';
      setMessage(text);
      window.alert(text);
      return;
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setCrop({ zoom: 1, offsetX: 0, offsetY: 0 });
    setMessage('切り抜き範囲を調整してから保存してください。');
  };

  const saveCroppedImage = async () => {
    if (!selectedFile) return;
    setIsProcessing(true);
    setMessage(null);
    try {
      const result = await compressImageFileToAvatarDataUrl(selectedFile, { maxSizePx: 160, initialQuality: 0.72, maxBytes: 30 * 1024, ...crop });
      onUpdate({ imageData: result.dataUrl });
      setMessage(`保存済み：${result.width}×${result.height} / ${formatFileSize(result.sizeBytes)}`);
      resetCropPreview();
    } catch (error) {
      const text = error instanceof Error ? error.message : '画像の処理に失敗しました。';
      setMessage(text);
      window.alert(text);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', minWidth: 0 }}>
        <PrizeThumb prize={prize} size={72} />
        <div style={{ flex: 1, minWidth: 0, display: 'grid', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <label
              htmlFor={inputId}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 38, padding: '0 13px', borderRadius: 13, background: theme.colors.primary, color: '#fff', fontSize: 13, fontWeight: 900, cursor: isProcessing ? 'wait' : 'pointer', opacity: isProcessing ? 0.65 : 1 }}
            >
              {isProcessing ? '保存中...' : '画像を選択'}
            </label>
            {prize.imageData ? (
              <button type="button" onClick={() => { onUpdate({ imageData: undefined }); setMessage(null); }} style={{ minHeight: 38, padding: '0 13px', borderRadius: 13, border: '1px solid rgba(0,0,0,0.1)', background: 'white', color: theme.colors.textSecondary, fontSize: 13, fontWeight: 900, cursor: 'pointer' }}>
                ローカル画像を削除
              </button>
            ) : null}
          </div>
          <div style={{ fontSize: 11, fontWeight: 700, color: theme.colors.textWeak, lineHeight: 1.45 }}>
            選択後にサイズ・位置を調整して、160×160 JPEG / 白背景で保存します。左右/上下は数値入力で自由に指定できます。黒背景の自動変換は行いません。30KBを超える場合は自動で追加圧縮します。原画像は保存しません。
            {localSize > 0 ? <span> 現在：{formatFileSize(localSize)}</span> : null}
          </div>
          {message ? <div style={{ fontSize: 11, fontWeight: 800, color: message.includes('失敗') ? theme.colors.error : theme.colors.primary }}>{message}</div> : null}
        </div>
      </div>

      {previewUrl ? (
        <div style={{ display: 'grid', gap: 12, borderRadius: 18, background: 'rgba(255,255,255,0.72)', border: '1px solid rgba(15,23,42,0.06)', padding: 12 }}>
          <div style={{ display: 'grid', placeItems: 'center' }}>
            <div style={{ width: 180, height: 180, maxWidth: '100%', borderRadius: 24, overflow: 'hidden', background: '#ffffff', border: '1px solid rgba(15,23,42,0.08)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.6)' }}>
              <img
                src={previewUrl}
                alt="切り抜きプレビュー"
                style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#ffffff', display: 'block', transform: `translate(${crop.offsetX * 0.9}px, ${crop.offsetY * 0.9}px) scale(${crop.zoom})`, transformOrigin: 'center', transition: isProcessing ? 'none' : 'transform 0.08s ease-out' }}
              />
            </div>
          </div>
          <div style={{ display: 'grid', gap: 10 }}>
            <label style={{ display: 'grid', gap: 5, fontSize: 11, fontWeight: 900, color: theme.colors.textSecondary }}>
              サイズ {crop.zoom.toFixed(2)}x
              <input type="range" min="0.5" max="4" step="0.05" value={crop.zoom} onChange={(e) => updateCrop({ zoom: Number(e.target.value) })} style={cropSliderStyle} />
            </label>
            <label style={{ display: 'grid', gap: 5, fontSize: 11, fontWeight: 900, color: theme.colors.textSecondary }}>
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span>左右 {crop.offsetX}</span>
                <input type="number" step="1" value={crop.offsetX} onChange={(e) => updateCrop({ offsetX: Number(e.target.value) || 0 })} style={cropNumberStyle} />
              </span>
              <input type="range" min="-300" max="300" step="1" value={Math.max(-300, Math.min(300, crop.offsetX))} onChange={(e) => updateCrop({ offsetX: Number(e.target.value) })} style={cropSliderStyle} />
            </label>
            <label style={{ display: 'grid', gap: 5, fontSize: 11, fontWeight: 900, color: theme.colors.textSecondary }}>
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span>上下 {crop.offsetY}</span>
                <input type="number" step="1" value={crop.offsetY} onChange={(e) => updateCrop({ offsetY: Number(e.target.value) || 0 })} style={cropNumberStyle} />
              </span>
              <input type="range" min="-300" max="300" step="1" value={Math.max(-300, Math.min(300, crop.offsetY))} onChange={(e) => updateCrop({ offsetY: Number(e.target.value) })} style={cropSliderStyle} />
            </label>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" onClick={saveCroppedImage} disabled={isProcessing} style={{ flex: 1, minWidth: 130, minHeight: 40, padding: '0 14px', borderRadius: 14, border: 'none', background: theme.colors.primary, color: '#fff', fontSize: 13, fontWeight: 900, cursor: isProcessing ? 'wait' : 'pointer', opacity: isProcessing ? 0.65 : 1 }}>
              {isProcessing ? '保存中...' : 'この範囲で保存'}
            </button>
            <button type="button" onClick={() => { resetCropPreview(); setMessage(null); }} disabled={isProcessing} style={{ minHeight: 40, padding: '0 14px', borderRadius: 14, border: '1px solid rgba(0,0,0,0.1)', background: 'white', color: theme.colors.textSecondary, fontSize: 13, fontWeight: 900, cursor: isProcessing ? 'wait' : 'pointer' }}>
              キャンセル
            </button>
          </div>
        </div>
      ) : null}

      <input id={inputId} type="file" accept="image/*" onChange={handleUpload} disabled={isProcessing} style={{ display: 'none' }} />
    </div>
  );
};

export const GachaDetailPage: React.FC<GachaDetailPageProps> = ({ gacha, onUpdateGacha, onDeleteGacha, onBack, initialEditMode = false, initialIsNew = false }) => {
  const [isEditMode, setIsEditMode] = useState(initialEditMode);
  const [isNewDraft, setIsNewDraft] = useState(initialIsNew);
  const [formData, setFormData] = useState<Gacha>(gacha);
  const [prizeResultView, setPrizeResultView] = useState<PrizeResultViewMode>('list');

  useEffect(() => setFormData(gacha), [gacha]);

  const isDirty = useMemo(() => JSON.stringify(formData) !== JSON.stringify(gacha), [formData, gacha]);

  const stats = useMemo(() => getGachaStats(formData), [formData]);
  const effectiveStatus = deriveGachaStatus(formData);
  const tone = getGachaStatusTone(effectiveStatus);

  const updateField = (field: keyof Gacha, value: any) => setFormData(prev => ({ ...prev, [field]: value }));
  const updatePrize = (id: string, updates: Partial<GachaPrize>) => setFormData(prev => ({ ...prev, prizes: (prev.prizes || []).map(prize => prize.id === id ? { ...prize, ...updates } : prize) }));
  const addPrize = () => setFormData(prev => ({ ...prev, prizes: [...(prev.prizes || []), { id: createId(), name: '', imageUrl: '', imageData: '', rank: '', wanted: false, wonCount: 0, keepCount: 0, soldCount: 0, salePrice: undefined, soldTotal: undefined, memo: '' }] }));
  const removePrize = (id: string) => setFormData(prev => ({ ...prev, prizes: (prev.prizes || []).filter(prize => prize.id !== id) }));

  const save = (shouldBack = false) => {
    const next: Gacha = { ...formData, status: deriveGachaStatus(formData), updatedAt: new Date().toISOString() };
    onUpdateGacha(next);
    setFormData(next);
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
      if (isNewDraft) onDeleteGacha(gacha.id);
      else {
        setFormData(gacha);
        setIsEditMode(false);
      }
    },
  });

  return (
    <DetailPageLayout backgroundUrl={formData.posterUrl} bottomPadding={120}>
      <DetailHeader
        title={formData.name}
        onTitleChange={(value) => updateField('name', value)}
        titlePlaceholder="名前未設定"
        isEditMode={isEditMode}
        posterUrl={formData.posterUrl}
        posterAlt={formData.name}
        posterFallback={<div style={{ fontSize: 48, opacity: 0.2 }}>🎁</div>}
        onBack={isEditMode ? backGuard.requestBack : onBack}
        actions={(
          <>
            {isEditMode ? <IconButton icon={<Icons.Check />} onClick={() => save()} primary /> : <IconButton icon={<Icons.Edit />} onClick={() => setIsEditMode(true)} style={{ background: 'rgba(255,255,255,0.82)', border: 'none', color: theme.colors.primary }} />}
            <IconButton icon={<Icons.Trash />} onClick={() => { if (window.confirm('このガチャ記録を削除しますか？')) onDeleteGacha(gacha.id); }} style={{ background: 'rgba(255,255,255,0.82)', border: 'none', color: theme.colors.error }} />
          </>
        )}
        tags={(
          <>
            <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 28, padding: '0 12px', borderRadius: 999, fontSize: 12, fontWeight: 900, color: '#fff', background: tone.color, boxShadow: '0 4px 12px rgba(0,0,0,0.10)', whiteSpace: 'nowrap', lineHeight: 1 }}>{tone.label}</span>
            <DetailChip label={formData.kind} subtle />
            {stats.drawCount > 0 ? <DetailChip label={`${stats.drawCount}回`} subtle /> : null}
          </>
        )}
      />

      {isEditMode ? (
        <>
          <Section title="基本情報">
            <Field label="ポスターURL"><Input value={formData.posterUrl || ''} onChange={(v) => updateField('posterUrl', v)} placeholder="https://..." /></Field>
            <Field label="種類"><SelectRow options={GACHA_KINDS} value={formData.kind} onChange={(v) => updateField('kind', v as GachaKind)} /></Field>
            <Field label="ステータス"><SelectRow options={GACHA_STATUSES} value={formData.status} onChange={(v) => updateField('status', v as GachaStatus)} /></Field>
            <Field label="発売日"><DatePicker value={formData.releaseDate} onChange={(v) => updateField('releaseDate', v)} /></Field>
            <Field label="抽選日時"><DateTimePicker value={formData.drawDateTime} onChange={(v) => updateField('drawDateTime', v)} /></Field>
            <Field label="抽選場所"><Input value={formData.drawPlace || ''} onChange={(v) => updateField('drawPlace', v)} placeholder="店舗・会場・オンライン" /></Field>
          </Section>

          <Section title="費用">
            <Field label="1回の料金"><Input value={formData.pricePerDraw?.toString() || ''} onChange={(v) => updateField('pricePerDraw', v === '' ? undefined : Number(v))} type="number" suffix="円" /></Field>
            <Field label="抽選回数"><Input value={formData.drawCount?.toString() || ''} onChange={(v) => updateField('drawCount', v === '' ? undefined : Number(v))} type="number" suffix="回" /></Field>
            <Field label="その他費用"><Input value={formData.otherCosts?.toString() || ''} onChange={(v) => updateField('otherCosts', v === '' ? undefined : Number(v))} type="number" suffix="円" /></Field>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
              <StatTile label="抽選総額" value={formatCurrency(stats.drawSubtotal)} />
              <StatTile label="売却回収" value={`-${formatCurrency(stats.soldTotal)}`} negative />
              <StatTile label="最終費用" value={formatCurrency(stats.finalCost)} strong />
              <StatTile label="保留1個あたり" value={stats.unitKeepCost !== undefined ? formatCurrency(stats.unitKeepCost) : '未計算'} />
            </div>
          </Section>

          <Section title="ラインナップ / 抽選結果">
            {(formData.prizes || []).map((prize, index) => (
              <GlassCard key={prize.id} padding="14px" style={{ borderRadius: 22, background: 'rgba(255,255,255,0.56)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                  <div style={{ fontSize: 13, fontWeight: 900, color: theme.colors.textSecondary }}>#{index + 1}</div>
                  <DeleteButton onClick={() => removePrize(prize.id)} />
                </div>
                <div style={{ display: 'grid', gap: 10 }}>
                  <Field label="画像URL"><Input value={prize.imageUrl || ''} onChange={(v) => updatePrize(prize.id, { imageUrl: v })} placeholder="https://..." /></Field>
                  <Field label="ローカル画像"><PrizeImageEditor prize={prize} onUpdate={(updates) => updatePrize(prize.id, updates)} /></Field>
                  <Field label="名前"><Input value={prize.name || ''} onChange={(v) => updatePrize(prize.id, { name: v })} placeholder="賞品名 / キャラ名" /></Field>
                  <Field label="賞 / レア度"><Input value={prize.rank || ''} onChange={(v) => updatePrize(prize.id, { rank: v })} placeholder="A賞 / レア / ノーマル" /></Field>
                  <Field label="欲しい"><SelectRow options={['欲しい', '不要']} value={prize.wanted ? '欲しい' : '不要'} onChange={(v) => updatePrize(prize.id, { wanted: v === '欲しい' })} /></Field>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
                    <Field label="抽中"><Input value={prize.wonCount?.toString() || ''} onChange={(v) => updatePrize(prize.id, { wonCount: v === '' ? 0 : Number(v) })} type="number" suffix="個" /></Field>
                    <Field label="保留"><Input value={prize.keepCount?.toString() || ''} onChange={(v) => updatePrize(prize.id, { keepCount: v === '' ? 0 : Number(v) })} type="number" suffix="個" /></Field>
                    <Field label="売却"><Input value={prize.soldCount?.toString() || ''} onChange={(v) => updatePrize(prize.id, { soldCount: v === '' ? 0 : Number(v) })} type="number" suffix="個" /></Field>
                    <Field label="売却単価"><Input value={prize.salePrice?.toString() || ''} onChange={(v) => updatePrize(prize.id, { salePrice: v === '' ? undefined : Number(v), soldTotal: undefined })} type="number" suffix="円" /></Field>
                  </div>
                  <Field label="売却合計（手入力可）"><Input value={prize.soldTotal?.toString() || ''} onChange={(v) => updatePrize(prize.id, { soldTotal: v === '' ? undefined : Number(v) })} type="number" suffix="円" /></Field>
                  <Field label="メモ"><TextArea value={prize.memo || ''} onChange={(v) => updatePrize(prize.id, { memo: v })} placeholder="交換予定、売却先など" /></Field>
                </div>
              </GlassCard>
            ))}
            <AddButton onClick={addPrize}>款式を追加</AddButton>
          </Section>

          <Section title="メモ">
            <TextArea value={formData.memo || ''} onChange={(v) => updateField('memo', v)} placeholder="抽選の感想、狙い、交換予定など" />
          </Section>
        </>
      ) : (
        <>
          <ViewSection title="基本情報">
            <div style={infoGridStyle}>
              <div style={infoItemStyle}><Label>種類</Label><Value>{formData.kind}</Value></div>
              <div style={infoItemStyle}><Label>発売日</Label><Value>{formatDate(formData.releaseDate)}</Value></div>
              <div style={infoItemStyle}><Label>抽選日時</Label><Value>{formatDateTime(formData.drawDateTime)}</Value></div>
              <div style={infoItemStyle}><Label>抽選場所</Label><Value>{formData.drawPlace}</Value></div>
              <div style={infoItemStyle}><Label>抽選回数</Label><Value>{stats.drawCount ? `${stats.drawCount}回` : null}</Value></div>
              <div style={infoItemStyle}><Label>抽中総数</Label><Value>{stats.wonTotal ? `${stats.wonTotal}個` : null}</Value></div>
            </div>
          </ViewSection>

          <ViewSection title="費用まとめ">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
              <StatTile label="1回料金" value={formatCurrency(stats.pricePerDraw)} />
              <StatTile label="抽選総額" value={formatCurrency(stats.drawSubtotal)} />
              <StatTile label="その他費用" value={formatCurrency(stats.otherCosts)} />
              <StatTile label="売却回収" value={`-${formatCurrency(stats.soldTotal)}`} negative />
              <StatTile label="最終費用" value={formatCurrency(stats.finalCost)} strong />
              <StatTile label="保留1個あたり" value={stats.unitKeepCost !== undefined ? formatCurrency(stats.unitKeepCost) : '未計算'} />
            </div>
          </ViewSection>

          <ViewSection
            title="抽選結果"
            countLabel={(formData.prizes || []).length ? `${formData.prizes.length}款` : undefined}
            titleRight={(formData.prizes || []).length ? <ResultViewToggle value={prizeResultView} onChange={setPrizeResultView} /> : undefined}
          >
            {(formData.prizes || []).length === 0 ? (
              <Value>まだラインナップがありません</Value>
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                <style>{`.gacha-prize-image-grid{grid-template-columns:repeat(3,minmax(0,1fr));}@media (min-width:640px){.gacha-prize-image-grid{grid-template-columns:repeat(4,minmax(0,1fr));}}`}</style>
                {prizeResultView === 'image' ? (
                  <div className="gacha-prize-image-grid" style={{ display: 'grid', gap: '8px 10px', alignItems: 'start' }}>
                    {(formData.prizes || []).map((prize) => <PrizeImageTile key={prize.id} prize={prize} />)}
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    {(formData.prizes || []).map((prize) => {
                      const soldAmount = getPrizeSoldAmount(prize);
                      return (
                        <div key={prize.id} style={{ display: 'flex', gap: 12, alignItems: 'center', borderRadius: 20, background: 'rgba(255,255,255,0.62)', border: '1px solid rgba(15,23,42,0.05)', padding: 12, minWidth: 0 }}>
                          <PrizeThumb prize={prize} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', gap: 6, alignItems: 'center', minWidth: 0, marginBottom: 4 }}>
                              {prize.rank ? <span style={{ flexShrink: 0, fontSize: 10, fontWeight: 900, color: theme.colors.primary, background: 'rgba(83,190,232,0.12)', borderRadius: 999, padding: '3px 7px' }}>{prize.rank}</span> : null}
                              <div style={{ fontSize: 14, fontWeight: 900, color: theme.colors.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{prize.name || '名称未設定'}</div>
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: 11, fontWeight: 800, color: theme.colors.textSecondary }}>
                              <span>{prize.wanted ? '欲しい' : '不要'}</span>
                              <span>抽中 {prize.wonCount || 0}</span>
                              <span>保留 {prize.keepCount || 0}</span>
                              <span>売却 {prize.soldCount || 0}</span>
                              {soldAmount > 0 ? <span style={{ color: theme.colors.error }}>回収 {formatCurrency(soldAmount)}</span> : null}
                            </div>
                            {prize.memo ? <div style={{ marginTop: 5, fontSize: 12, fontWeight: 600, color: theme.colors.textSecondary, lineHeight: 1.45 }}>{prize.memo}</div> : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </ViewSection>

          <ViewSection title="結果サマリー">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
              <StatTile label="欲しい抽中" value={`${stats.wantedWonTotal}個`} />
              <StatTile label="不要抽中" value={`${stats.unwantedWonTotal}個`} />
              <StatTile label="保留" value={`${stats.keepTotal}個`} />
              <StatTile label="売却" value={`${stats.soldCount}個`} />
            </div>
          </ViewSection>

          <ViewSection title="メモ" defaultOpen={!!formData.memo}>
            <Value style={{ whiteSpace: 'pre-wrap', lineHeight: 1.65, fontWeight: 600 }}>{formData.memo || null}</Value>
          </ViewSection>
        </>
      )}
      <UnsavedChangesDialog
        open={backGuard.isDialogOpen}
        onSaveAndBack={backGuard.saveAndBack}
        onDiscardAndBack={backGuard.discardAndBack}
        onCancel={backGuard.cancelBack}
      />
    </DetailPageLayout>
  );
};
