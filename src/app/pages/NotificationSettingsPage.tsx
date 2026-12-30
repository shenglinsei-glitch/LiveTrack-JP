import React, { useEffect, useMemo, useState } from 'react';
import { DetailPageLayout } from '@/components/detail/DetailPageLayout';
import { GlassCard } from '@/components/common/GlassCard';
import { IconButton, Icons } from '@/components/common/IconButton';
import { theme } from '@/components/common/theme';
import { Artist, Exhibition, Movie, Drama } from '@/domain/types';
import {
  buildScheduledPushReminders,
  getFormalNotificationSettings,
  saveFormalNotificationSettings,
  syncScheduledPushReminders,
  type FormalNotificationSettings,
} from '@/utils/notificationSchedule';
import {
  getExistingPushSubscription,
  getNotificationSupportState,
  getPushServerUrl,
  isStandaloneWebApp,
  registerPushSubscription,
  requestNotificationPermission,
  sendServerTestNotification,
  scheduleDelayedServerTestNotification,
  setPushServerUrl,
  showTestNotification,
  testPushServerConnection,
  type NotificationSupportState,
} from '@/utils/pushNotification';

interface NotificationSettingsPageProps {
  onBack: () => void;
  artists: Artist[];
  movies: Movie[];
  dramas: Drama[];
  exhibitions: Exhibition[];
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

export const NotificationSettingsPage: React.FC<NotificationSettingsPageProps> = ({ onBack, artists, movies, dramas, exhibitions }) => {
  const [state, setState] = useState<NotificationSupportState>(() => getNotificationSupportState());
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [serverUrl, setServerUrlState] = useState(() => getPushServerUrl());
  const [serverReady, setServerReady] = useState(false);
  const [pushRegistered, setPushRegistered] = useState(false);
  const [formalSettings, setFormalSettings] = useState<FormalNotificationSettings>(() => getFormalNotificationSettings());
  const scheduledCount = useMemo(
    () => buildScheduledPushReminders(artists, movies, exhibitions, formalSettings, dramas).length,
    [artists, movies, exhibitions, formalSettings, dramas],
  );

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

  const handleDelayedServerTest = () => run(async () => {
    setPushServerUrl(serverUrl);
    await scheduleDelayedServerTestNotification(30);
    setMessage('30秒後のテスト通知を予約しました。今すぐFaveArchiveを完全に閉じてください。');
  });

  const updateFormalSetting = <K extends keyof FormalNotificationSettings>(key: K, value: FormalNotificationSettings[K]) => {
    setFormalSettings((prev) => {
      const next = { ...prev, [key]: value };
      saveFormalNotificationSettings(next);
      return next;
    });
  };

  const handleSyncFormalNotifications = () => run(async () => {
    setPushServerUrl(serverUrl);
    const result = await syncScheduledPushReminders(artists, movies, exhibitions, formalSettings, dramas);
    if (result.skipped) {
      throw new Error('先にこのiPhoneをPush登録してください。');
    }
    setMessage(`通知予定を同期しました（${result.count}件）。`);
  });

  const selectStyle: React.CSSProperties = {
    minWidth: 110,
    border: '1px solid rgba(15,23,42,0.10)',
    borderRadius: 10,
    padding: '8px 10px',
    background: 'rgba(255,255,255,0.86)',
    color: theme.colors.text,
    fontSize: 13,
    outline: 'none',
  };

  const rowStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 42,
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

            <button type="button" style={buttonStyle(false, busy || !pushRegistered || !serverUrl.trim())} disabled={busy || !pushRegistered || !serverUrl.trim()} onClick={handleDelayedServerTest}>
              30秒後にテスト通知
            </button>
          </div>
        </GlassCard>

        <GlassCard>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 900, color: theme.colors.text, marginBottom: 6 }}>予定通知</div>
              <div style={{ fontSize: 12, lineHeight: 1.7, color: theme.colors.textWeak }}>
                時刻が入力されている予定だけをCloudflareへ同期します。画像・座席・料金などは送信しません。
              </div>
            </div>

            <div style={rowStyle}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: theme.colors.text }}>
                <input type="checkbox" checked={formalSettings.concertPreviousDay} onChange={(e) => updateFormalSetting('concertPreviousDay', e.target.checked)} />
                公演・前日
              </label>
              <span style={{ fontSize: 12, color: theme.colors.textWeak }}>24時間前</span>
            </div>

            <div style={rowStyle}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: theme.colors.text }}>
                <input type="checkbox" checked={formalSettings.concertSameDay} onChange={(e) => updateFormalSetting('concertSameDay', e.target.checked)} />
                公演・当日
              </label>
              <select style={selectStyle} value={formalSettings.concertSameDayMinutes} disabled={!formalSettings.concertSameDay} onChange={(e) => updateFormalSetting('concertSameDayMinutes', Number(e.target.value))}>
                <option value={60}>1時間前</option>
                <option value={120}>2時間前</option>
                <option value={180}>3時間前</option>
                <option value={360}>6時間前</option>
              </select>
            </div>

            <div style={rowStyle}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: theme.colors.text }}>
                <input type="checkbox" checked={formalSettings.lotteryResult} onChange={(e) => updateFormalSetting('lotteryResult', e.target.checked)} />
                抽選結果
              </label>
              <select style={selectStyle} value={formalSettings.lotteryResultMinutes} disabled={!formalSettings.lotteryResult} onChange={(e) => updateFormalSetting('lotteryResultMinutes', Number(e.target.value))}>
                <option value={0}>予定時刻</option>
                <option value={10}>10分前</option>
                <option value={30}>30分前</option>
                <option value={60}>1時間前</option>
              </select>
            </div>

            <div style={rowStyle}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: theme.colors.text }}>
                <input type="checkbox" checked={formalSettings.saleStart} onChange={(e) => updateFormalSetting('saleStart', e.target.checked)} />
                発売開始
              </label>
              <select style={selectStyle} value={formalSettings.saleStartMinutes} disabled={!formalSettings.saleStart} onChange={(e) => updateFormalSetting('saleStartMinutes', Number(e.target.value))}>
                <option value={10}>10分前</option>
                <option value={30}>30分前</option>
                <option value={60}>1時間前</option>
                <option value={180}>3時間前</option>
              </select>
            </div>

            <div style={rowStyle}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: theme.colors.text }}>
                <input type="checkbox" checked={formalSettings.movieWatch} onChange={(e) => updateFormalSetting('movieWatch', e.target.checked)} />
                映画鑑賞予定
              </label>
              <select style={selectStyle} value={formalSettings.movieWatchMinutes} disabled={!formalSettings.movieWatch} onChange={(e) => updateFormalSetting('movieWatchMinutes', Number(e.target.value))}>
                <option value={180}>3時間前</option>
                <option value={720}>12時間前</option>
                <option value={1440}>前日</option>
              </select>
            </div>

            <div style={rowStyle}>
              <label style={{ display:'flex',alignItems:'center',gap:8,fontSize:13,color:theme.colors.text }}>
                <input type="checkbox" checked={formalSettings.dramaBroadcast} onChange={e=>updateFormalSetting('dramaBroadcast',e.target.checked)}/>ドラマ放送開始
              </label>
              <select style={selectStyle} value={formalSettings.dramaBroadcastMinutes} disabled={!formalSettings.dramaBroadcast} onChange={e=>updateFormalSetting('dramaBroadcastMinutes',Number(e.target.value))}>
                <option value={1440}>前日 9:00</option><option value={0}>当日 9:00</option>
              </select>
            </div>
            <div style={rowStyle}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: theme.colors.text }}>
                <input type="checkbox" checked={formalSettings.exhibitionVisit} onChange={(e) => updateFormalSetting('exhibitionVisit', e.target.checked)} />
                展覧会鑑賞予定
              </label>
              <select style={selectStyle} value={formalSettings.exhibitionVisitMinutes} disabled={!formalSettings.exhibitionVisit} onChange={(e) => updateFormalSetting('exhibitionVisitMinutes', Number(e.target.value))}>
                <option value={180}>3時間前</option>
                <option value={720}>12時間前</option>
                <option value={1440}>前日</option>
              </select>
            </div>

            <div style={{ paddingTop: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                現在の通知予定：<b>{scheduledCount}</b>件
              </div>
              <button type="button" style={{ ...buttonStyle(true, busy || !pushRegistered), width: 'auto', minHeight: 40, padding: '0 16px' }} disabled={busy || !pushRegistered} onClick={handleSyncFormalNotifications}>
                通知予定を同期
              </button>
            </div>
          </div>
        </GlassCard>

        {message && (
          <div style={{ padding: '10px 12px', borderRadius: 12, background: 'rgba(0,0,0,0.035)', fontSize: 13, lineHeight: 1.6, color: theme.colors.textSecondary }}>
            {message}
          </div>
        )}

        <div style={{ padding: '2px 4px', fontSize: 12, lineHeight: 1.7, color: theme.colors.textWeak }}>
          公演は開場時刻、映画は鑑賞開始時刻、展覧会は予約日時を基準に通知します。抽選結果・発売開始は入力された日時を使用します。
          {!isStandaloneWebApp() && ' ブラウザ表示中は、端末によって通知機能が制限される場合があります。'}
        </div>
      </div>
    </DetailPageLayout>
  );
};
