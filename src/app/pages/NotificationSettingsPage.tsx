import React, { useEffect, useState } from 'react';
import { DetailPageLayout } from '@/components/detail/DetailPageLayout';
import { GlassCard } from '@/components/common/GlassCard';
import { IconButton, Icons } from '@/components/common/IconButton';
import { theme } from '@/components/common/theme';
import {
  getNotificationSupportState,
  isStandaloneWebApp,
  requestNotificationPermission,
  showTestNotification,
  type NotificationSupportState,
} from '@/utils/pushNotification';

interface NotificationSettingsPageProps {
  onBack: () => void;
}

const stateLabel = (state: NotificationSupportState) => {
  switch (state) {
    case 'granted': return '許可済み';
    case 'denied': return 'ブロック中';
    case 'needs-install': return 'ホーム画面への追加が必要';
    case 'unsupported': return 'この環境では利用できません';
    default: return '未設定';
  }
};

export const NotificationSettingsPage: React.FC<NotificationSettingsPageProps> = ({ onBack }) => {
  const [state, setState] = useState<NotificationSupportState>(() => getNotificationSupportState());
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const refreshState = () => setState(getNotificationSupportState());

  useEffect(() => {
    refreshState();
    const handleVisibility = () => { if (!document.hidden) refreshState(); };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const handleAllow = async () => {
    setBusy(true);
    setMessage('');
    try {
      const permission = await requestNotificationPermission();
      refreshState();
      if (permission === 'granted') setMessage('通知を許可しました。下の「通知をテスト」で確認できます。');
      else if (permission === 'denied') setMessage('通知がブロックされています。端末の設定からFaveArchiveの通知を許可してください。');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '通知設定に失敗しました。');
      refreshState();
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async () => {
    setBusy(true);
    setMessage('');
    try {
      await showTestNotification();
      setMessage('テスト通知を送信しました。');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'テスト通知に失敗しました。');
      refreshState();
    } finally {
      setBusy(false);
    }
  };

  const buttonStyle = (primary = false, disabled = false): React.CSSProperties => ({
    width: '100%',
    minHeight: 46,
    border: primary ? 'none' : '1px solid rgba(83,190,232,0.28)',
    borderRadius: 14,
    background: primary ? theme.colors.primary : 'rgba(83,190,232,0.08)',
    color: primary ? '#fff' : theme.colors.primary,
    fontSize: 14,
    fontWeight: 800,
    cursor: disabled ? 'default' : 'pointer',
    opacity: disabled ? 0.45 : 1,
  });

  return (
    <DetailPageLayout>
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100, background: '#F9FAFB', paddingTop: 'env(safe-area-inset-top)' }}>
        <div style={{ display: 'flex', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid rgba(15,23,42,0.06)' }}>
          <IconButton icon={<Icons.ChevronLeft />} onClick={onBack} />
          <div style={{ flex: 1, textAlign: 'center', fontSize: 18, fontWeight: 900, color: theme.colors.text }}>通知設定</div>
          <div style={{ width: 44 }} />
        </div>
      </div>

      <div style={{ padding: 16, paddingTop: 'calc(80px + env(safe-area-inset-top))', paddingBottom: 140 }}>
        <GlassCard>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 900, color: theme.colors.text, marginBottom: 6 }}>通知の状態</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 14, color: theme.colors.textSecondary }}>{stateLabel(state)}</span>
                {state === 'granted' && <span style={{ fontSize: 12, fontWeight: 800, color: theme.colors.primary }}>● ON</span>}
              </div>
            </div>

            {state === 'needs-install' && (
              <div style={{ fontSize: 13, lineHeight: 1.7, color: theme.colors.textSecondary }}>
                iPhoneではSafariの共有メニューから「ホーム画面に追加」し、追加したFaveArchiveからこの画面を開いてください。
              </div>
            )}

            {state === 'denied' && (
              <div style={{ fontSize: 13, lineHeight: 1.7, color: theme.colors.textSecondary }}>
                通知がブロックされています。iPhoneの「設定 → 通知 → FaveArchive」から許可状態を確認してください。
              </div>
            )}

            <button
              type="button"
              style={buttonStyle(true, busy || state === 'unsupported' || state === 'needs-install' || state === 'denied')}
              disabled={busy || state === 'unsupported' || state === 'needs-install' || state === 'denied'}
              onClick={handleAllow}
            >
              {state === 'granted' ? '通知は許可済みです' : '通知を許可'}
            </button>

            <button
              type="button"
              style={buttonStyle(false, busy || state !== 'granted')}
              disabled={busy || state !== 'granted'}
              onClick={handleTest}
            >
              通知をテスト
            </button>

            {message && (
              <div style={{ padding: '10px 12px', borderRadius: 12, background: 'rgba(0,0,0,0.035)', fontSize: 13, lineHeight: 1.6, color: theme.colors.textSecondary }}>
                {message}
              </div>
            )}

            <div style={{ paddingTop: 4, borderTop: '1px solid rgba(15,23,42,0.06)', fontSize: 12, lineHeight: 1.7, color: theme.colors.textWeak }}>
              現在は通知機能の動作確認段階です。公演・抽選結果・発売などの自動通知は、次の段階でサーバー側と接続して追加します。
              {!isStandaloneWebApp() && ' ブラウザ表示中は、端末によって通知機能が制限される場合があります。'}
            </div>
          </div>
        </GlassCard>
      </div>
    </DetailPageLayout>
  );
};
