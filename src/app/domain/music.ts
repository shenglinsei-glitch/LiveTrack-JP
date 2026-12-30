import type { Anime, Drama, ConcertSetlistItem, Movie, MusicInfo, MusicType } from './types';

export const MUSIC_TYPES: MusicType[] = ['主題歌', '挿入歌', 'OP', 'ED', 'その他'];
export const songKey = (title: string) => title.trim().replace(/\s+/g, ' ').toLowerCase();
export const createSong = (song = '', order = 1): ConcertSetlistItem => ({
  id: `song-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`, song, order,
});
export const parseSongLines = (text: string): string[] => {
  const lines = text.split(/\r\n|\n|\r/).map(line => line.trim()).filter(Boolean);
  // A space after a number is ambiguous (e.g. "7 rings"). Only treat it as
  // numbering when the pasted lines form a sequential numbered list.
  const numbers = lines.map(line => line.match(/^([0-9０-９]+)\s+\S/));
  const numeric = (value: string) => Number(value.normalize('NFKC'));
  const sequential = lines.length > 1 && numbers.every((m, i) => m && numeric(m[1]) === numeric(numbers[0]![1]) + i);
  return lines.map(line => line.replace(/^(?:[0-9０-９]+[.．、)）](?![0-9０-９])\s*|[-・•]\s+)/, '')
    .replace(sequential ? /^[0-9０-９]+\s+/ : /$^/, '').trim()).filter(Boolean);
};
export const orderSongs = (items: ConcertSetlistItem[]) => items.map((item, i) => ({ ...item, order: i + 1 }));
export const uniqueSongs = (items: ConcertSetlistItem[]) => {
  const seen = new Set<string>();
  return orderSongs(items.filter(item => {
    const key = songKey(item.song);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map(item => ({ ...item, song: item.song.trim() })));
};
export const toggleFavorite = (items: ConcertSetlistItem[], title: string) => {
  const key = songKey(title);
  if (!key) return items;
  const clean = uniqueSongs(items);
  return clean.some(item => songKey(item.song) === key)
    ? orderSongs(clean.filter(item => songKey(item.song) !== key))
    : [...clean, createSong(title.trim(), clean.length + 1)];
};
export const appendSongLines = (items: ConcertSetlistItem[], text: string, replace: boolean, unique: boolean) => {
  const next = [...(replace ? [] : items), ...parseSongLines(text).map(title => createSong(title))];
  return unique ? uniqueSongs(next) : orderSongs(next);
};

export interface RelatedMusicWork {
  id: string;
  kind: '映画' | 'ドラマ' | 'アニメ';
  title: string;
  posterUrl?: string;
  songs: { title: string; type: MusicType; season?: string }[];
}
export const getRelatedMusicWorks = (artistId: string, movies: Movie[], animes: Anime[], dramas: Drama[] = []): RelatedMusicWork[] => {
  const works: RelatedMusicWork[] = [];
  const collect = (work: RelatedMusicWork, songs: MusicInfo[] | undefined, type?: MusicType, season?: string) => {
    for (const song of songs || []) {
      if (song.artistId !== artistId || !song.songTitle.trim()) continue;
      const entry = { title: song.songTitle, type: type || song.type || '主題歌', season };
      if (!work.songs.some(s => songKey(s.title) === songKey(entry.title) && s.type === entry.type && s.season === season)) work.songs.push(entry);
    }
  };
  for (const movie of movies) {
    const work: RelatedMusicWork = { id: movie.id, kind: '映画', title: movie.title, posterUrl: movie.posterUrl, songs: [] };
    collect(work, movie.music);
    if (work.songs.length) works.push(work);
  }
  for (const drama of dramas) {
    const work: RelatedMusicWork = {id:drama.id,kind:"ドラマ",title:drama.title,posterUrl:drama.posterUrl,songs:[]};
    collect(work,drama.music);if(work.songs.length)works.push(work);
  }
  for (const anime of animes) {
    const work: RelatedMusicWork = { id: anime.id, kind: 'アニメ', title: anime.title, posterUrl: anime.posterUrl, songs: [] };
    collect(work, anime.openingSongs, 'OP');
    collect(work, anime.endingSongs, 'ED');
    for (const [index, season] of (anime.seasons || []).entries()) {
      const number = season.seasonNumber?.trim();
      const title = !season.useAnimeTitle ? season.seasonTitle?.trim() : '';
      const label = [number, title && title !== number ? title : ''].filter(Boolean).join(' ') || `シーズン ${index + 1}`;
      collect(work, season.openingSongs, 'OP', label);
      collect(work, season.endingSongs, 'ED', label);
    }
    if (work.songs.length) works.push(work);
  }
  return works;
};

export const unlinkArtistMusic = (songs: MusicInfo[] | undefined, artistId: string, artistName?: string) => songs?.map(song =>
  song.artistId === artistId ? { ...song, artistId: undefined, artistName: artistName || song.artistName } : song);
