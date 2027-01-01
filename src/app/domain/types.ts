
export type Status = 
  | '発売前' 
  | '検討中' 
  | '抽選中' 
  | '参戦予定' 
  | '参戦済み' 
  | '見送'; 

// Fix: Corrected typo '见送' to '見送' to match the Status union type.
export const TOUR_ACTIVE_STATUSES: Status[] = ['発売前', '検討中', '抽選中', '参戦予定', '見送'];
export const TICKET_TRACK_STATUSES: Status[] = ['発売前', '検討中', '抽選中'];

export type DueAction = 
  | 'ASK_BUY_AT_SALE'
  | 'ASK_BUY_AT_DEADLINE'
  | 'ASK_RESULT'
  | 'NEED_SET_SALE_AT'
  | 'NEED_SET_DEADLINE_AT'
  | 'NEED_SET_RESULT_AT'
  | 'NEED_SET_CONCERT_AT';

export type CalendarEventType = 
  | '公演' 
  | '抽選結果' 
  | '発売開始' 
  | '申込締切'
  | '展覧'
  | '映画'
  | 'ドラマ'
  | 'アニメ'
  | 'ガチャ';

export interface CalendarEvent {
  dateKey: string;        // YYYY-MM-DD
  timeLabel?: string;     // HH:mm
  type: CalendarEventType;
  artistId: string;
  tourId: string;
  concertId: string;
  title: string;          // Artist Name + Tour Name
  status: string;
  movieId?: string;
  dramaId?: string;
  eventLabel?: string;
  exhibitionId?: string;
  animeId?: string;
  seasonId?: string;
  gachaId?: string;
}

export interface SiteLink {
  name: string;
  url: string;
}

export interface ConcertSetlistItem {
  id: string;
  song: string;
  order: number;
}

export interface GoodsItem {
  id: string;
  imageUrl?: string;
  name: string;
  price?: number;
  quantity?: number;
}

export interface Concert {
  id: string;
  date: string;
  venue: string;
  price: number;
  saleLink: string;
  status: Status;
  isParticipated: boolean;
  imageIds: string[];
  images?: string[];
  saleAt?: string | null;
  deadlineAt?: string | null;
  resultAt?: string | null;
  concertAt?: string | null;
  lotteryName?: string | null;
  lotteryRoundId?: string;
  lotteryResult?: 'WON' | 'LOST' | null;

  /**
   * 抽選結果の履歴（当選/落選）。
   * 1回の抽選につき複数回記録される可能性があるため append-only。
   */
  lotteryHistory?: LotteryHistoryItem[];

  // Concert Detail Fields (参戦予定/参戦済み用)
  doorTime?: string; // 開場 HH:mm
  startTime?: string; // 開演 HH:mm
  seatType?: string; // 座席種類
  seatLocation?: string; // 座席
  setlist?: ConcertSetlistItem[]; // セットリスト
  goods?: GoodsItem[]; // グッズ
}

export interface LotteryHistoryItem {
  id: string;
  /** 記録した時刻（ISO） */
  at: string;
  /** 結果 */
  result: 'WON' | 'LOST';
  /** 抽選名（例：FC先行） */
  lotteryName?: string | null;
  roundId?: string;
  saleAt?: string | null;
  deadlineAt?: string | null;
  price?: number;
  saleLink?: string;
  /** 結果発表日時（保存されている resultAt のスナップショット） */
  resultAt?: string | null;
}

export interface ConcertLotteryRound {
  id: string;
  lotteryName: string;
  saleAt: string | null;
  deadlineAt: string | null;
  resultAt: string | null;
  price: number;
  saleLink: string;
}

export interface Tour {
  id: string;
  name: string;
  imageUrl: string;
  memo?: string;
  concerts: Concert[];
  officialUrl?: string;
  concertDefaults?: { venue: string; price: number; saleLink: string };
  lotteryRounds?: ConcertLotteryRound[];
}

export interface Artist {
  id: string;
  name: string;
  imageUrl: string;
  links: SiteLink[];
  tours: Tour[];
  favoriteSongs?: ConcertSetlistItem[];
  order?: number;
}

// --- Exhibition Types ---
export type ExhibitionTicketStatus = 'none' | 'reserved' | 'bought' | 'visited';
export type ExhibitionTicketSalesStatus = 'none' | 'before_sale' | 'not_purchased' | 'purchased';
export type ExhibitionStatus = 'NONE' | 'PLANNED' | 'RESERVED' | 'SKIPPED' | 'VISITED' | 'ENDED';

export interface ExhibitionArtist {
  id: string;
  name: string;
  note?: string;
}

export interface ExhibitionSpecialHours {
  id: string;
  type: 'date' | 'weekday' | 'range';
  dateOrWeekday: string; // YYYY-MM-DD (range start) or 日/月/火/水/木/金/土
  endDate?: string; // inclusive range end
  startTime: string; // HH:mm
  endTime: string; // HH:mm
}

export interface ExhibitionClosedDay {
  id: string;
  type: 'date' | 'weekday' | 'range';
  dateOrWeekday: string; // YYYY-MM-DD (range start) or 日/月/火/水/木/金/土
  endDate?: string; // inclusive range end
}

export interface ExhibitionUrl {
  id: string;
  name: string; // e.g. 公式サイト, チケット, SNS
  url: string;
}

export interface ExhibitionGoods extends GoodsItem {}

export interface Exhibition {
  id: string;
  title: string;
  imageUrl?: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD

  // Basic & Venue
  websiteUrl?: string;
  area?: string;      // e.g. 新宿区 (legacy)
  venueName?: string; // e.g. 森美術館 (legacy)
  venue?: string;     // legacy backup
  venueTags?: string[]; // NEW: 会場タグ（推奨）

  // Opening Hours
  weekdayStartTime?: string; // HH:mm (legacy: regularOpenTime)
  weekdayEndTime?: string;   // HH:mm (legacy: regularCloseTime)
  holidaySameAsWeekday: boolean;
  holidayStartTime?: string;
  holidayEndTime?: string;
  regularOpenTime?: string; // HH:mm 通常開館
  regularCloseTime?: string; // HH:mm 通常閉館
  specialHours?: ExhibitionSpecialHours[]; // 特別時間
  closedDates?: string[]; // 休館日 YYYY-MM-DD or 曜日 (legacy)
  closedDays?: ExhibitionClosedDay[]; // NEW: 休館日（推奨）
  noClosedDays?: boolean; // NEW: 会期中無休
  exceptionalOpenDates?: string[]; // 例外開館日

  // Pricing
  weekdayPrice?: number; // legacy
  holidayPrice?: number; // legacy
  holidayPriceSameAsWeekday: boolean; // legacy
  isFree?: boolean; // 入場無料
  admissionFee?: number; // 入場料（統一）

  // Ticket & Status
  ticketSalesStatus: ExhibitionTicketSalesStatus;
  saleStartAt?: string;
  hasAdvanceTicket?: boolean;
  advanceSaleAt?: string;
  advanceTicketPurchased?: boolean;
  needsReservation: boolean;
  reservationRequired?: boolean; // NEW: 予約必須（推奨）
  reservationStartAt?: string;
  reservationEndAt?: string;

  // Visit record
  reservedAt?: string; // YYYY-MM-DD HH:mm 予約した訪問予定日時
  visitedAt?: string; // YYYY-MM-DD HH:mm 実際の訪問日時（legacy）
  visitedAtDate?: string; // NEW: YYYY-MM-DD（推奨）
  visitTime?: string; // HH:mm 観覧時間

  status: ExhibitionStatus;

  // Content
  description?: string;
  artists?: ExhibitionArtist[];
  imageIds?: string[];
  goods?: ExhibitionGoods[]; // グッズ
  comment?: string; // コメント
  urls?: ExhibitionUrl[]; // NEW: 複数URL対応
}



export type MovieStatus = '未上映' | '発売前' | '抽選中' | '上映中' | '鑑賞予定' | '鑑賞済み' | '見送り' | '上映終了';
export type MovieTicketType = '通常' | '舞台挨拶';
export type MovieType = '映画' | '舞台' | 'ミュージカル' | 'アニメ劇場版' | 'その他';
export type MovieAnimeRelationType = '劇場版' | '総集編' | '続編' | 'スピンオフ' | '特別上映' | 'その他';
export type WorkRegion = '日本' | '中国' | 'その他';
export const WORK_REGIONS: WorkRegion[] = ['日本', '中国', 'その他'];

export interface MovieLotteryHistoryItem {
  at: string;
  result: 'WON' | 'LOST';
  lotteryName?: string;
  lotteryResultAt?: string;
}

export interface Movie {
  id: string;
  title: string;
  posterUrl: string;
  theaterName: string;
  screenName: string;
  seat: string;
  releaseDate?: string;
  watchDate?: string;
  startTime?: string;
  endTime?: string;
  memo?: string;
  actors: string[];
  directors: string[];
  genres?: string[];
  price?: number;
  type: MovieType;
  ticketType: MovieTicketType;
  status: MovieStatus;
  websiteUrl?: string;
  region?: WorkRegion;

  // アニメ作品との関連付け（映画側を正として保存し、アニメ側は逆引き表示）
  relatedAnimeId?: string;
  animeRelationType?: MovieAnimeRelationType;
  music?: MusicInfo[];

  saleAt?: string;
  deadlineAt?: string;
  saleLink?: string;

  lotteryName?: string;
  lotteryUrl?: string;
  lotteryResultAt?: string;
  lotteryPrice?: number;
  lotteryResult?: 'WON' | 'LOST' | null;
  lotteryHistory?: MovieLotteryHistoryItem[];

  createdAt: string;
  updatedAt: string;
}


export interface Actor {
  id: string;
  name: string;
  avatar?: string;
  isFollowed: boolean;
  createdAt: string;
  updatedAt: string;
}

// --- Anime Types ---
export type OriginalType = '漫画' | '小説' | 'オリジナル' | 'その他';

export type AnimeStatus = '放送前' | '放送中' | '視聴予定' | '視聴中' | '保留' | '視聴済み' | '視聴中止' | '見送り';
export type AnimeBroadcastWeekday = '' | '日' | '月' | '火' | '水' | '木' | '金' | '土';

export type MusicType = '主題歌' | '挿入歌' | 'OP' | 'ED' | 'その他';
export interface MusicInfo {
  songTitle: string;
  artistName: string;
  artistId?: string;
  coverUrl?: string;
  musicUrl?: string;
  type?: MusicType;
}
export type OpeningSong = MusicInfo;
export type EndingSong = MusicInfo;

export interface Episode {
  id: string;
  episodeNumber: number;
  title?: string;
  summary?: string;
  review?: string;
  watchedDate?: string;
}

export type AnimeExtraFieldCategory = 'staff' | 'cast' | 'other';

// Optional user-defined metadata, independent for a work and each season.
export interface AnimeExtraField {
  id: string;
  category: AnimeExtraFieldCategory;
  label: string;
  value: string;
}

export interface Season {
  id: string;
  seasonNumber?: string;
  seasonTitle: string;
  posterUrl?: string;
  websiteUrl?: string;
  startDate?: string;
  endDate?: string;
  studio?: string;
  director?: string;
  extraFields?: AnimeExtraField[];
  originalType?: OriginalType;
  originalTitle?: string;
  openingSongs?: OpeningSong[];
  endingSongs?: EndingSong[];
  genres?: string[];
  summary?: string;
  rating?: number;
  review?: string;
  totalEpisodes?: number;
  broadcastWeekday?: AnimeBroadcastWeekday;
  broadcastTime?: string;
  episodes?: Episode[];
  collapsed?: boolean;
  status?: AnimeStatus;
  watchDecision?: 'SKIPPED' | 'WILL_WATCH';
  useAnimeTitle?: boolean;
}

export interface Anime {
  id: string;
  title: string;
  posterUrl?: string;
  websiteUrl?: string;
  status: AnimeStatus;
  startDate?: string;
  endDate?: string;
  studio?: string;
  director?: string;
  extraFields?: AnimeExtraField[];
  originalType?: OriginalType;
  originalTitle?: string;
  openingSongs?: OpeningSong[];
  endingSongs?: EndingSong[];
  genres?: string[];
  summary?: string;
  rating?: number;
  review?: string;
  totalEpisodes?: number;
  broadcastWeekday?: AnimeBroadcastWeekday;
  broadcastTime?: string;
  watchDecision?: 'SKIPPED' | 'WILL_WATCH';
  seasons?: Season[];
  createdAt: string;
  updatedAt: string;
}

// --- Gacha / Kuji Types ---
export type GachaKind = 'ガチャ' | '一番くじ' | 'ブラインド商品' | 'ランダム特典' | 'その他';
export type GachaStatus = '発売前' | '抽選予定' | '抽選済み' | '一部売却済み' | '完了' | '見送り';

export interface GachaPrize {
  id: string;
  name: string;
  imageUrl?: string;
  imageData?: string;
  rank?: string;
  wanted: boolean;
  wonCount?: number;
  keepCount?: number;
  soldCount?: number;
  salePrice?: number;
  soldTotal?: number;
  soldAt?: string;
  memo?: string;
}

export interface Gacha {
  id: string;
  name: string;
  posterUrl?: string;
  kind: GachaKind;
  releaseDate?: string;
  drawDateTime?: string;
  drawCount?: number;
  drawPlace?: string;
  pricePerDraw?: number;
  otherCosts?: number;
  status: GachaStatus;
  prizes: GachaPrize[];
  memo?: string;
  createdAt: string;
  updatedAt: string;
}


export interface DisplaySettings {
  showAttended: boolean;
  showSkipped: boolean;
}

// Concert list page (local UI state)
// NOTE: These types are additive and do not affect existing persisted data.
export type ConcertListSortKey = 'date' | 'artist' | 'status_group';

export interface ConcertListFilters {
  // If empty / undefined => show all statuses.
  statuses?: Status[];
}

export type StatusItem = {
  id: string;
  type: 'concert' | 'exhibition' | 'movie' | 'drama' | 'anime' | 'gacha';
  parentId: string;
  title: string;
  date: string;
  status: string;
  actionType: 'lottery' | 'result' | 'ticket' | 'exhibition_start' | 'exhibition_end' | 'movie' | 'drama' | 'anime_update' | 'gacha';
  displayStatus: string;
  raw: any;
};

export type PageId =
  | 'HOME'
  | 'CONTENT'
  | 'STATUS'
  | 'EXHIBITIONS'
  | 'EXHIBITION_DETAIL'
  | 'MUSIC'
  | 'ARTIST_LIST'
  | 'CONCERT_LIST'
  | 'CALENDAR'
  | 'ARTIST_DETAIL'
  | 'CONCERT_HOME'
  | 'ARTIST_EDITOR'
  | 'CONCERT_EDITOR'
  | 'MOVIE_DETAIL'
  | 'DRAMA_DETAIL'
  | 'VIDEO_RANKING'
  | 'ACTOR_DETAIL'
  | 'ANIME_DETAIL'
  | 'ANIME_EDITOR'
  | 'GACHA_DETAIL'
  | 'TAG_MANAGEMENT'
  | 'NOTIFICATION_SETTINGS';

export interface TagMasters {
  venues: string[]; // 公演会場
  cinemas: string[]; // 映画館
  exhibitionVenues: string[]; // 展覧会場
  movieGenres: string[]; // 映画ジャンル
  animeGenres: string[]; // アニメジャンル
  animeStudios: string[]; // アニメ制作会社
  directors: string[]; // 監督
  artists: string[]; // アーティスト
  general: string[]; // その他
}

export type TagMasterKey = keyof TagMasters;

// Dramas have no ticket or lottery fields; broadcast and watch state are independent.
export type DramaStatus = '視聴予定' | '視聴中' | '視聴済み' | '見送り';
export type DramaRelation = { kind: 'movie' | 'drama' | 'anime'; id: string };
export interface Drama {
  id: string;
  title: string;
  posterUrl: string;
  startDate?: string;
  endDate?: string;
  platform?: string;
  totalEpisodes?: number;
  websiteUrl?: string;
  region?: WorkRegion;
  status: DramaStatus;
  watchStart?: string;
  watchEnd?: string;
  cast: { name: string; role?: string }[];
  extraFields: { id: string; label: string; value: string }[];
  music: MusicInfo[];
  relations: DramaRelation[];
  memo?: string;
  createdAt: string;
  updatedAt: string;
}
export interface VideoRankings { movies: string[]; dramas: string[]; animes: string[]; overall: { kind: 'movie' | 'drama'; id: string }[] }
