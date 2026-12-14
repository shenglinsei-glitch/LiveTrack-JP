import type { CSSProperties } from 'react';
import { theme } from '@/components/common/theme';
export const musicInput: CSSProperties = { width: '100%', minWidth: 0, boxSizing: 'border-box', border: '1px solid rgba(15,23,42,0.12)', borderRadius: 12, padding: '10px 12px', fontSize: 14, color: theme.colors.text, background: 'rgba(255,255,255,0.8)', fontFamily: 'inherit' };
export const musicButton: CSSProperties = { padding: '8px 12px', borderRadius: 10, border: '1px solid rgba(15,23,42,0.1)', background: 'rgba(255,255,255,0.75)', color: theme.colors.textSecondary, fontSize: 13, fontWeight: 700, cursor: 'pointer', minWidth: 0 };
export const primaryMusicButton: CSSProperties = { ...musicButton, color: '#147ba5', background: 'rgba(83,190,232,0.13)', borderColor: 'rgba(83,190,232,0.3)' };
export const musicRow: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, maxWidth: '100%', boxSizing: 'border-box' };
