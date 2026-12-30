import React, { createContext, useContext } from 'react';
import type { Anime, Drama, Artist, ConcertSetlistItem, Movie } from '@/domain/types';

interface MusicContextValue {
  artists: Artist[];
  movies: Movie[];
  dramas: Drama[];
  animes: Anime[];
  openArtist: (artistId: string) => void;
  openWork: (kind: '映画' | 'ドラマ' | 'アニメ', id: string) => void;
  toggleFavorite: (artistId: string, title: string) => void;
  saveFavorites: (artistId: string, songs: ConcertSetlistItem[]) => void;
}
export const MusicContext = createContext<MusicContextValue>({ artists: [], movies: [], dramas: [], animes: [], openArtist: () => {}, openWork: () => {}, toggleFavorite: () => {}, saveFavorites: () => {} });
export const useMusic = () => useContext(MusicContext);
