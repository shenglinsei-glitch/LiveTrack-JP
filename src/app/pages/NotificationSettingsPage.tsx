import React, { useEffect, useState } from 'react';
import { DetailPageLayout } from '@/components/detail/DetailPageLayout';
import { GlassCard } from '@/components/common/GlassCard';
import { IconButton, Icons } from '@/components/common/IconButton';
import { theme } from '@/components/common/theme';
import {
  getExistingPushSubscription,
  getExternalPushTestUrl,
  getNotificationSupportState,
  getPushServerUrl,
  isStandaloneWebApp,
  registerPushSubscription,
  requestNotificationPermission,
  sendServerTestNotification,
  setPushServerUrl,
  showTestNotification,
  testPushServerConnection,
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
  const [serverUrl, setServerUrlState] = useState(() => getPushServerUrl());
  const [serverReady, setServerReady] = useState(false);
  const [pushRegistered, setPushRegistered] = useState(false);

  const refreshState = () => setState(getNotificationSupportState());

  useEffect(() => {
    refreshState();
    getExistingPushSubscription().then((subscription) => setPushRegistered(Boolean(subscription))).catch(() => {});
    const handleVisibility = () => { if (!document.hidden) refreshState(); };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setMessage('');
    try {
      await task();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '処理に失敗しました。');
      refreshState();
    } finally {
      setBusy(false);
    }
  };

  const handleAllow = () => run(async () => {
    const permission = await requestNotificationPermission();
    refreshState();
    if (permission === 'granted') setMessage('通知を許可しました。下の「通知をテスト」で確認できます。');
    else if (permission === 'denied') setMessage('通知がブロックされています。端末の設定からFaveArchiveの通知を許可してください。');
  });

  const handleTest = () => run(async () => {
    await showTestNotification();
    setMessage('端末内のテスト通知を送信しました。');
  });

  const handleServerCheck = () => run(async () => {
    const saved = setPushServerUrl(serverUrl);
    setServerUrlState(saved);
    await testPushServerConnection();
    setServerReady(true);
    setMessage('Cloudflare Workerに接続できました。');
  });

  const handleRegisterPush = () => run(async () => {
    setPushServerUrl(serverUrl);
    await registerPushSubscription();
    setPushRegistered(true);
    setServerReady(true);
    setMessage('このiPhoneをサーバーPush通知に登録しました。');
  });

  const handleServerTest = () => run(async () => {
    setPushServerUrl(serverUrl);
    await sendServerTestNotification();
    setMessage('Cloudflare Workerからテスト通知を送信しました。');
  });

  const handleCopyExternalTest = () => run(async () => {
    setPushServerUrl(serverUrl);
    const url = getExternalPushTestUrl();
    await navigator.clipboard.writeText(url);
    setMessage('外部テストURLをコピーしました。FaveArchiveを完全に閉じてからSafariで開くと、閉じた状態でのPush通知を確認できます。');
  });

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

      <div style={{ padding: 16, paddingTop: 'calc(80px + env(safe-area-inset-top))', paddingBottom: 140, display: 'flex', flexDirection: 'column', gap: 14 }}>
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

            <button type="button" style={buttonStyle(true, busy || state === 'unsupported' || state === 'needs-install' || state === 'denied')} disabled={busy || state === 'unsupported' || state === 'needs-install' || state === 'denied'} onClick={handleAllow}>
              {state === 'granted' ? '通知は許可済みです' : '通知を許可'}
            </button>

            <button type="button" style={buttonStyle(false, busy || state !== 'granted')} disabled={busy || state !== 'granted'} onClick={handleTest}>
              端末内の通知をテスト
            </button>
          </div>
        </GlassCard>

        <GlassCard>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 900, color: theme.colors.text, marginBottom: 6 }}>サーバーPush</div>
              <div style={{ fontSize: 12, lineHeight: 1.7, color: theme.colors.textWeak }}>
                Cloudflare Workerを設定すると、FaveArchiveを閉じている間も通知を受信できます。
              </div>
            </div>

            <input
              value={serverUrl}
              onChange={(event) => { setServerUrlState(event.target.value); setServerReady(false); }}
              placeholder="https://favearchive-push.xxxxx.workers.dev"
              autoCapitalize="none"
              autoCorrect="off"
              inputMode="url"
              style={{
                width: '100%',
                boxSizing: 'border-box',
                border: '1px solid rgba(15,23,42,0.10)',
                borderRadius: 12,
                padding: '11px 12px',
                background: 'rgba(255,255,255,0.86)',
                color: theme.colors.text,
                fontSize: 13,
                outline: 'none',
              }}
            />

            <button type="button" style={buttonStyle(false, busy || !serverUrl.trim())} disabled={busy || !serverUrl.trim()} onClick={handleServerCheck}>
              サーバー接続を確認
            </button>

            <button type="button" style={buttonStyle(true, busy || state !== 'granted' || !serverUrl.trim())} disabled={busy || state !== 'granted' || !serverUrl.trim()} onClick={handleRegisterPush}>
              {pushRegistered ? 'Push登録を更新' : 'このiPhoneをPush登録'}
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: theme.colors.textSecondary }}>
              <span style={{ color: pushRegistered ? theme.colors.primary : theme.colors.textWeak }}>●</span>
              {pushRegistered ? 'ブラウザのPush Subscriptionあり' : 'Push Subscription未登録'}
              {serverReady && <span style={{ marginLeft: 'auto', color: theme.colors.primary, fontWeight: 800 }}>SERVER OK</span>}
            </div>

            <button type="button" style={buttonStyle(false, busy || !pushRegistered || !serverUrl.trim())} disabled={busy || !pushRegistered || !serverUrl.trim()} onClick={handleServerTest}>
              サーバー通知をテスト
            </button>

            <button type="button" style={buttonStyle(false, busy || !pushRegistered || !serverUrl.trim())} disabled={busy || !pushRegistered || !serverUrl.trim()} onClick={handleCopyExternalTest}>
              閉じた状態のテストURLをコピー
            </button>
          </div>
        </GlassCard>

        {message && (
          <div style={{ padding: '10px 12px', borderRadius: 12, background: 'rgba(0,0,0,0.035)', fontSize: 13, lineHeight: 1.6, color: theme.colors.textSecondary }}>
            {message}
          </div>
        )}

        <div style={{ padding: '2px 4px', fontSize: 12, lineHeight: 1.7, color: theme.colors.textWeak }}>
          この段階では通知経路だけを確認します。公演・抽選結果・発売などの自動通知データは、Push経路の確認後に接続します。
          {!isStandaloneWebApp() && ' ブラウザ表示中は、端末によって通知機能が制限される場合があります。'}
        </div>
      </div>
    </DetailPageLayout>
  );
};
