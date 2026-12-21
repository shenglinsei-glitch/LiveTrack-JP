import React from 'react';
import type { AnimeExtraField } from '@/domain/types';
import { theme } from '@/components/common/theme';
import { Label, Value } from '@/components/detail/DetailText';
import { infoItemStyle, chipWrapStyle } from './AnimeSharedStyles';
import { asArray } from '@/utils/animeStatusHelpers';

export const InfoItem: React.FC<{ label: string; children?: React.ReactNode }> = ({ label, children }) => {
  if (children === null || children === undefined || children === '') return null;
  return (
    <div style={infoItemStyle}>
      <Label>{label}</Label>
      <Value placeholder="">{children}</Value>
    </div>
  );
};

export const ExtraInfoItems: React.FC<{ fields?: AnimeExtraField[] }> = ({ fields }) => (
  <>
    {asArray(fields).filter(field => field.label?.trim() && field.value?.trim()).map(field => (
      <InfoItem key={field.id} label={field.category === 'cast' ? `キャスト：${field.label}` : field.label}>
        {field.value}
      </InfoItem>
    ))}
  </>
);

export const GenreChips: React.FC<{ genres?: string[] }> = ({ genres }) => {
  const values = asArray(genres).filter(Boolean);
  if (!values.length) return null;
  return (
    <div style={chipWrapStyle}>
      {values.map((genre, idx) => (
        <span
          key={`${genre}-${idx}`}
          style={{
            background: 'rgba(83,190,232,0.15)',
            color: theme.colors.primary,
            padding: '6px 12px',
            borderRadius: 12,
            fontSize: 13,
            fontWeight: 800
          }}
        >
          {genre}
        </span>
      ))}
    </div>
  );
};

export { MusicInfoList as SongList } from '@/components/music/MusicInfoList';
