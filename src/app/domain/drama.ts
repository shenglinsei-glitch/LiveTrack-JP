import type {
  Drama,
  DramaStatus,
  AnimeStatus,
  Anime,
  Season,
  VideoRankings,
  Movie,
  CalendarEvent,
  StatusItem,
} from "./types"
import { exactDateKey, announcementEnd } from "./partialDate"
import { getAnimeStatusColor } from "@/utils/animeStatusHelpers"

export const DRAMA_STATUSES: string[] = [
  "放送前",
  "放送中",
  "視聴予定",
  "視聴中",
  "保留",
  "視聴済み",
  "視聴中止",
  "見送り",
]
export const DRAMA_STAFF = ["原作タイプ", "原作者", "制作会社", "監督", "脚本"]
const str = (v: unknown) => (typeof v === "string" ? v : "")
export const newDrama = (): Drama => ({
  id:
    "drama-" +
    (globalThis.crypto?.randomUUID?.() || Date.now() + "-" + Math.random()),
  title: "",
  posterUrl: "",
  region: "その他",
  status: "視聴予定",
  cast: [],
  extraFields: [],
  music: [],
  relations: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
})
export function normalizeDrama(raw: any): Drama {
  const base = newDrama()
  const arr = (v: any) => (Array.isArray(v) ? v : [])
  const total = Number(raw?.totalEpisodes)
  return {
    ...base,
    id: str(raw?.id) || base.id,
    title: str(raw?.title),
    posterUrl: str(raw?.posterUrl),
    startDate: str(raw?.startDate),
    endDate: str(raw?.endDate),
    platform: str(raw?.platform),
    websiteUrl: str(raw?.websiteUrl),
    region: ['日本', '中国', 'その他'].includes(raw?.region) ? raw.region : 'その他',
    totalEpisodes: Number.isInteger(total) && total > 0 ? total : undefined,
    status: (DRAMA_STATUSES.includes(raw?.status) ? raw.status : base.status) as DramaStatus,
    watchStart: str(raw?.watchStart),
    watchEnd: str(raw?.watchEnd),
    cast: arr(raw?.cast)
      .map((c) => ({ name: str(c?.name).trim(), role: str(c?.role).trim() }))
      .filter((c) => c.name),
    extraFields: arr(raw?.extraFields)
      .map((f, i) => ({
        id: str(f?.id) || "staff-" + i,
        label: str(f?.label).trim(),
        value: str(f?.value).trim(),
      }))
      .filter((f) => f.label && f.value),
    music: arr(raw?.music)
      .map((s) => ({
        songTitle: str(s?.songTitle),
        artistName: str(s?.artistName),
        artistId: str(s?.artistId) || undefined,
        coverUrl: str(s?.coverUrl),
        musicUrl: str(s?.musicUrl),
        type: ["主題歌", "挿入歌", "OP", "ED", "その他"].includes(s?.type)
          ? s.type
          : "主題歌",
      }))
      .filter((s) => s.songTitle.trim()),
    relations: arr(raw?.relations)
      .filter(
        (r) =>
          ["movie", "drama", "anime"].includes(r?.kind) &&
          typeof r?.id === "string",
      )
      .map((r) => ({ kind: r.kind, id: r.id })),
    memo: str(raw?.memo),
    createdAt: str(raw?.createdAt) || base.createdAt,
    updatedAt: str(raw?.updatedAt) || base.updatedAt,
  }
}
export const todayLocal = (now = new Date()) =>
  [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-")
export function broadcastStatus(d: Drama, now = new Date()) {
  const end = announcementEnd(d.endDate)
  if (end && end < now) return "放送終了"
  const start = exactDateKey(d.startDate)
  if (start && start <= todayLocal(now)) return "放送中"
  const elapsed = announcementEnd(d.startDate)
  if (elapsed && elapsed < now) return "放送中"
  return "放送予定"
}
const DRAMA_STATUS_PRIORITY: AnimeStatus[] = [
  "視聴中",
  "視聴予定",
  "放送中",
  "保留",
  "放送前",
  "視聴済み",
  "視聴中止",
  "見送り",
]
export function deriveDramaStatus(d: Drama, now = new Date()): string {
  const raw = (d.status || "放送前") as string
  if (raw === "放送前") {
    const start = exactDateKey(d.startDate)
    const today = todayLocal(now)
    if (start && start <= today) return "放送中"
  }
  return DRAMA_STATUS_PRIORITY.find((status) => status === raw) || "放送前"
}
export const dramaColor = (s: string) =>
  getAnimeStatusColor(s === "放送予定" ? "放送前" : s)
export function updateDramaStatus(
  d: Drama,
  status: DramaStatus | AnimeStatus,
): Partial<Drama> {
  const today = todayLocal()
  if (status === "視聴中")
    return { status, watchStart: d.watchStart || today, watchEnd: "" }
  if (status === "視聴済み") return { status, watchEnd: d.watchEnd || today }
  if (status === "視聴予定") return { status, watchStart: "", watchEnd: "" }
  return { status: status as DramaStatus }
}
export function dramaEvents(dramas: Drama[]) {
  return dramas.flatMap((d) => {
    const dates = [
      ["broadcast-start", "放送開始", d.startDate],
      ["broadcast-end", "放送終了", d.endDate],
      ["watch-start", "視聴開始", d.watchStart],
      ["watch-end", "視聴完了", d.watchEnd],
    ] as const
    return dates.flatMap(([key, label, raw]) => {
      const date = exactDateKey(raw)
      return date
        ? [
            {
              id: "drama-" + d.id + "-" + key,
              dramaId: d.id,
              date,
              title: d.title,
              label,
              status: d.status,
              posterUrl: d.posterUrl,
              platform: d.platform,
            },
          ]
        : []
    })
  })
}
export const dramaCalendarEvents = (
  dramas: Drama[],
  settings: { showAttended: boolean; showSkipped: boolean },
): CalendarEvent[] =>
  dramaEvents(dramas)
    .filter(
      (e) =>
        (settings.showAttended || e.status !== "視聴済み") &&
        (settings.showSkipped || e.status !== "見送り"),
    )
    .map((e) => ({
      dateKey: e.date,
      type: "ドラマ",
      dramaId: e.dramaId,
      title: e.title,
      eventLabel: e.label,
      status: e.status,
      artistId: "",
      tourId: "",
      concertId: "",
    }))
export const dramaStatusItems = (dramas: Drama[]): StatusItem[] =>
  dramas.map((d) => ({
    id: "drama-" + d.id,
    type: "drama",
    parentId: d.id,
    title: d.title,
    status: d.status,
    displayStatus: d.status,
    date: d.watchEnd || d.watchStart || d.startDate || "",
    actionType: "drama",
    raw: d,
  }))
// The ranking is at work level; completed seasons qualify a series even when
// another season is still scheduled or being watched.
export const getAnimeViewingUnits = (anime: Anime): (Anime | Season)[] =>
  anime.seasons?.length ? anime.seasons : [anime]
export const isWatchedAnime = (anime: Anime) =>
  getAnimeViewingUnits(anime).some((unit) => unit.status === "視聴済み")
export const isWatchedMovie = (movie: Movie) => movie.status === "鑑賞済み"
export const isWatchedDrama = (drama: Drama) => drama.status === "視聴済み"

export const emptyRankings = (): VideoRankings => ({
  movies: [],
  dramas: [],
  animes: [],
  overall: [],
})
function orderedIds(raw: unknown, ids: string[]) {
  const allowed = new Set(ids)
  return [
    ...new Set([
      ...(Array.isArray(raw)
        ? raw.filter((id) => typeof id === "string" && allowed.has(id))
        : []),
      ...ids,
    ]),
  ]
}
export function reconcileRankings(
  raw: Partial<VideoRankings> | undefined,
  movies: Movie[],
  dramas: Drama[],
  animes: Anime[] = [],
): VideoRankings {
  const m = movies.filter(isWatchedMovie).map((x) => x.id),
    d = dramas.filter(isWatchedDrama).map((x) => x.id),
    a = animes.filter(isWatchedAnime).map((x) => x.id)
  const all = [
    ...m.map((id) => ({ kind: "movie" as const, id })),
    ...d.map((id) => ({ kind: "drama" as const, id })),
  ]
  const map = new Map(all.map((x) => [x.kind + ":" + x.id, x]))
  const keys = orderedIds(
    Array.isArray(raw?.overall)
      ? raw!.overall.map((x) => x?.kind + ":" + x?.id)
      : [],
    [...map.keys()],
  )
  return {
    movies: orderedIds(raw?.movies, m),
    dramas: orderedIds(raw?.dramas, d),
    animes: orderedIds(raw?.animes, a),
    overall: keys.map((k) => map.get(k)!),
  }
}
export function moveRank(ids: string[], id: string, position: number) {
  const current = ids.indexOf(id)
  if (current < 0 || !Number.isFinite(position)) return ids
  const next = [...ids]
  next.splice(current, 1)
  next.splice(Math.max(0, Math.min(next.length, Math.trunc(position))), 0, id)
  return next
}
