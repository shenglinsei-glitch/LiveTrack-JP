import React, { useEffect, useState, useRef } from "react"
import {
  ArrowUp,
  ArrowDown,
  GripVertical,
  Trophy,
  ChevronRight,
  Film,
  Tv,
} from "lucide-react"
import { Movie, Drama, Anime, WorkRegion, WORK_REGIONS } from "@/domain/types"
import {
  moveRank, getAnimeViewingUnits, isWatchedAnime, isWatchedMovie, isWatchedDrama,
} from "@/domain/drama"
import { GlassCard } from "@/components/common/GlassCard"
import { DetailPageLayout } from "@/components/detail/DetailPageLayout"
import { EditorBackButton } from "@/components/common/EditorBackButton"
import { RemoteImage } from "@/components/RemoteImage"
import { compactButton } from "../anime-detail/AnimeEditSections"
import { theme } from "@/components/common/theme"
export type RankingKind = "movies" | "dramas" | "animes"
const rankingLabels: Record<RankingKind, string> = {
  movies: "映画",
  dramas: "ドラマ",
  animes: "アニメ",
}
const RankingIcon = ({ kind }: { kind: RankingKind }) =>
  kind === "movies" ? <Film size={19} /> : <Tv size={19} />

type CountRow = { name: string; count: number }
const countWorks = (groups: (string | undefined)[][]): CountRow[] => {
  const counts = new Map<string, CountRow>()
  for (const group of groups) {
    const unique = new Map<string, string>()
    for (const value of group) {
      const name = value?.trim()
      if (name) unique.set(name.toLowerCase(), name)
    }
    for (const [key, name] of unique) {
      const old = counts.get(key)
      counts.set(key, { name: old?.name || name, count: (old?.count || 0) + 1 })
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ja"))
    .slice(0, 5)
}

type SummaryStat = { label: string; count: number; total: number; unit: string }
type SummarySeries = { label: string; color: string; dates: (string | undefined)[] }
type SummaryGroup = { label: string; rows: CountRow[] }
type SummaryRanking = {
  kind: RankingKind
  count: number
  regionCounts?: Partial<Record<WorkRegion, number>>
}

export function VideoSummary({
  movies, dramas, onRank,
}: {
  movies: Movie[]
  dramas: Drama[]
  onRank: (kind: RankingKind, region?: WorkRegion) => void
}) {
  const watchedMovies = movies.filter(isWatchedMovie)
  const watchedDramas = dramas.filter(isWatchedDrama)
  const regionCounts = (items: Array<Movie | Drama>) =>
    Object.fromEntries(
      WORK_REGIONS.map((region) => [
        region,
        items.filter((item) => (item.region || "その他") === region).length,
      ]),
    ) as Partial<Record<WorkRegion, number>>
  return (
    <ViewingSummary
      title="鑑賞・視聴統計"
      stats={[
        { label: "映画", count: watchedMovies.length, total: movies.length, unit: "作品" },
        { label: "ドラマ", count: watchedDramas.length, total: dramas.length, unit: "作品" },
      ]}
      yearTitle="年別の鑑賞・視聴数"
      series={[
        { label: "映画", color: theme.colors.error, dates: watchedMovies.map(m => m.watchDate) },
        { label: "ドラマ", color: theme.colors.primary, dates: watchedDramas.map(d => d.watchEnd) },
      ]}
      groups={[
        { label: "出演者", rows: countWorks([
          ...watchedMovies.map(m => m.actors || []),
          ...watchedDramas.map(d => d.cast.map(c => c.name)),
        ]) },
        { label: "主題歌・楽曲アーティスト", rows: countWorks([
          ...watchedMovies.map(m => (m.music || []).map(s => s.artistName)),
          ...watchedDramas.map(d => d.music.map(s => s.artistName)),
        ]) },
      ]}
      rankings={[
        { kind: "movies", count: watchedMovies.length, regionCounts: regionCounts(watchedMovies) },
        { kind: "dramas", count: watchedDramas.length, regionCounts: regionCounts(watchedDramas) },
      ]}
      onRank={onRank}
    />
  )
}

export function AnimeSummary({
  animes, onRank,
}: {
  animes: Anime[]
  onRank: (kind: RankingKind, region?: WorkRegion) => void
}) {
  const watchedAnimes = animes.filter(isWatchedAnime)
  const units = animes.flatMap(getAnimeViewingUnits)
  const watchedUnits = units.filter(unit => unit.status === "視聴済み")
  const watchedByWork = watchedAnimes.map(anime => ({
    anime,
    units: getAnimeViewingUnits(anime).filter(unit => unit.status === "視聴済み"),
  }))
  return (
    <ViewingSummary
      title="視聴統計"
      stats={[
        { label: "アニメ", count: watchedAnimes.length, total: animes.length, unit: "作品" },
        { label: "シーズン・単独作品", count: watchedUnits.length, total: units.length, unit: "件" },
      ]}
      yearTitle="放送開始年別の視聴済み数"
      series={[
        { label: "アニメ", color: theme.colors.primary, dates: watchedUnits.map(unit => unit.startDate) },
      ]}
      groups={[
        { label: "制作会社", rows: countWorks(watchedByWork.map(({ anime, units }) =>
          units.map(unit => unit.studio || anime.studio))) },
        { label: "監督", rows: countWorks(watchedByWork.map(({ anime, units }) =>
          units.map(unit => unit.director || anime.director))) },
        { label: "主題歌・楽曲アーティスト", rows: countWorks(watchedByWork.map(({ units }) =>
          units.flatMap(unit => [...(unit.openingSongs || []), ...(unit.endingSongs || [])].map(song => song.artistName)))) },
      ]}
      rankings={[{ kind: "animes", count: watchedAnimes.length }]}
      onRank={onRank}
    />
  )
}

function ViewingSummary({
  title, stats, yearTitle, series, groups, rankings, onRank,
}: {
  title: string
  stats: SummaryStat[]
  yearTitle: string
  series: SummarySeries[]
  groups: SummaryGroup[]
  rankings: SummaryRanking[]
  onRank: (kind: RankingKind, region?: WorkRegion) => void
}) {
  const byYear = new Map<string, number[]>()
  series.forEach((item, index) => {
    for (const date of item.dates) {
      const year = date?.match(/^\d{4}/)?.[0] || "年不明"
      const row = byYear.get(year) || series.map(() => 0)
      row[index]++
      byYear.set(year, row)
    }
  })
  const years = [...byYear.entries()].sort(([a], [b]) =>
    a === "年不明" ? 1 : b === "年不明" ? -1 : b.localeCompare(a)
  )
  const max = Math.max(1, ...years.flatMap(([, counts]) => counts))
  return (
    <div style={{ display: "grid", gap: 16, paddingBottom: 100 }}>
      <GlassCard>
        <h3 style={{ fontSize: 16, fontWeight: 900, marginBottom: 14 }}>{title}</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
          {stats.map(({ label, count, total, unit }) => (
            <div key={label} style={{ background: "rgba(83,190,232,.09)", borderRadius: 16, padding: 14 }}>
              <div style={{ fontSize: 12, color: theme.colors.textSecondary }}>{label}</div>
              <div style={{ fontSize: 26, fontWeight: 900 }}>
                {count}<small style={{ fontSize: 12 }}> / {total} {unit}</small>
              </div>
            </div>
          ))}
        </div>
        {years.length > 0 && (
          <div style={{ marginTop: 18 }}>
            <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}>{yearTitle}</div>
            {series.length > 1 && (
              <div style={{ fontSize: 11, color: theme.colors.textSecondary, marginBottom: 8, display: "flex", flexWrap: "wrap", gap: 8 }}>
                {series.map(item => <span key={item.label} style={{ color: item.color }}>● {item.label}</span>)}
              </div>
            )}
            {years.map(([year, counts]) => (
              <div key={year} style={{ display: "grid", gridTemplateColumns: "55px minmax(0, 1fr)", gap: 8, alignItems: "center", marginBottom: 9 }}>
                <span style={{ fontSize: 12 }}>{year}</span>
                <div style={{ display: "grid", gap: 4 }}>
                  {series.map((item, index) => (
                    <div key={item.label} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ height: 8, width: counts[index] / max * 85 + "%", background: item.color, borderRadius: 8 }} />
                      <small>{counts[index]}</small>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
      {groups.some(group => group.rows.length > 0) && (
        <GlassCard>
          <h3 style={{ fontSize: 16, fontWeight: 900, marginBottom: 10 }}>視聴済み作品の集計</h3>
          {groups.filter(group => group.rows.length > 0).map(({ label, rows }) => (
            <div key={label} style={{ marginBottom: 12 }}>
              <h4 style={{ fontSize: 13, color: theme.colors.textSecondary, fontWeight: 800, margin: "8px 0" }}>{label}</h4>
              {rows.map(row => (
                <div key={row.name} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13, padding: "5px 0" }}>
                  <span style={{ overflowWrap: "anywhere" }}>{row.name}</span>
                  <span style={{ flexShrink: 0 }}>{row.count}作品</span>
                </div>
              ))}
            </div>
          ))}
        </GlassCard>
      )}
      <GlassCard>
        <h3 style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 16, fontWeight: 900, marginBottom: 12 }}>
          <Trophy color={theme.colors.primary} size={19} />
          お気に入りランキング
        </h3>
        {rankings.map(({ kind, count, regionCounts }) => (
          <div
            key={kind}
            style={{
              ...compactButton,
              width: "100%",
              display: "grid",
              gap: 10,
              marginTop: 8,
              padding: 14,
              color: theme.colors.text,
            }}
          >
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <RankingIcon kind={kind} />
              <span style={{ flex: 1 }}>{rankingLabels[kind]}ランキング</span>
              <span style={{ fontSize: 12, color: theme.colors.textSecondary }}>{count}作品</span>
            </div>
            {regionCounts ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6 }}>
                {WORK_REGIONS.map((region) => (
                  <button
                    key={region}
                    type="button"
                    style={{ ...compactButton, padding: "7px 4px", fontSize: 11, minWidth: 0 }}
                    onClick={() => onRank(kind, region)}
                  >
                    {region}<span style={{ display: "block", fontSize: 10, opacity: 0.72 }}>{regionCounts[region] || 0}作品</span>
                  </button>
                ))}
              </div>
            ) : (
              <button
                type="button"
                style={{ ...compactButton, width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", color: theme.colors.text }}
                onClick={() => onRank(kind)}
              >
                <span>{rankingLabels[kind]}ランキングを開く</span>
                <ChevronRight size={18} />
              </button>
            )}
          </div>
        ))}
      </GlassCard>
    </div>
  )
}
type Work = { id: string; title: string; posterUrl?: string }
export function VideoRankingPage({
  kind,
  region,
  items,
  ids,
  onRank,
  onBack,
  onOpen,
}: {
  kind: RankingKind
  region?: WorkRegion
  items: Work[]
  ids: string[]
  onRank: (next: string[]) => void
  onBack: () => void
  onOpen: (id: string) => void
}) {
  const byId = new Map(items.map((w) => [w.id, w]))
  const order = ids.filter((id) => byId.has(id))
  const [moving, setMoving] = useState<string | null>(null)
  const [target, setTarget] = useState<string | null>(null)
  const drag = useRef<{
    id: string
    target: string
    pointer: number
    startY: number
    changed: boolean
  } | null>(null)
  const rows = useRef(new Map<string, HTMLDivElement>())
  const [jump, setJump] = useState<{ id: string; value: string } | null>(null)
  const orderRef = useRef(order)
  const onRankRef = useRef(onRank)
  orderRef.current = order
  onRankRef.current = onRank
  const move = (id: string, pos: number) => onRank(moveRank(order, id, pos))
  const finish = (commit: boolean) => {
    const state = drag.current
    drag.current = null
    const currentOrder = orderRef.current
    if (commit && state?.changed && state.target !== state.id) {
      const position = currentOrder.indexOf(state.target)
      if (position >= 0)
        onRankRef.current(moveRank(currentOrder, state.id, position))
    }
    setMoving(null)
    setTarget(null)
  }
  const updateDrag = (clientY: number) => {
    const state = drag.current
    if (!state) return
    if (Math.abs(clientY - state.startY) < 5 && !state.changed) return
    state.changed = true
    const edge = 60
    if (clientY < edge) window.scrollBy(0, -16)
    else if (clientY > window.innerHeight - edge) window.scrollBy(0, 16)
    for (const [other, el] of rows.current) {
      const r = el.getBoundingClientRect()
      if (clientY >= r.top && clientY <= r.bottom && other !== state.target) {
        state.target = other
        setTarget(other)
        break
      }
    }
  }
  // Keep tracking at the window level. Pointer events can stop bubbling from
  // lower rows on iOS after the page scrolls, which previously made a fixed
  // rank appear to be the last draggable row.
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const state = drag.current
      if (!state || state.pointer !== e.pointerId) return
      e.preventDefault()
      updateDrag(e.clientY)
    }
    const onPointerUp = (e: PointerEvent) => {
      if (drag.current?.pointer === e.pointerId) finish(true)
    }
    const onPointerCancel = (e: PointerEvent) => {
      if (drag.current?.pointer === e.pointerId) finish(false)
    }
    window.addEventListener("pointermove", onPointerMove, { passive: false })
    window.addEventListener("pointerup", onPointerUp)
    window.addEventListener("pointercancel", onPointerCancel)
    return () => {
      window.removeEventListener("pointermove", onPointerMove)
      window.removeEventListener("pointerup", onPointerUp)
      window.removeEventListener("pointercancel", onPointerCancel)
    }
  }, [])
  return (
    <DetailPageLayout bottomPadding={35}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          marginBottom: 20,
        }}
      >
        <EditorBackButton onClick={onBack} />
        <h2 style={{ fontSize: 19, fontWeight: 900, flex: 1 }}>
          {rankingLabels[kind]}ランキング{region ? `（${region}）` : ""}
        </h2>
        <span style={{ fontSize: 12, color: theme.colors.textSecondary }}>
          {order.length}作品
        </span>
      </div>
      <div
        style={{
          display: "grid",
          gap: 9,
          userSelect: "none",
          WebkitUserSelect: "none",
          WebkitTouchCallout: "none",
        }}
      >
        {order.map((id, index) => {
          const w = byId.get(id)!
          return (
            <div
              key={id}
              ref={(el) => {
                if (el) rows.current.set(id, el)
                else rows.current.delete(id)
              }}
              style={{
                display: "grid",
                gridTemplateColumns: "36px minmax(0,1fr)",
                alignItems: "center",
                gap: 7,
                opacity: moving === id ? 0.65 : 1,
                outline:
                  target === id && moving !== id
                    ? "2px solid " + theme.colors.primary
                    : undefined,
                outlineOffset: 2,
                borderRadius: 18,
              }}
            >
              <button
                style={{
                  border: 0,
                  background: "none",
                  fontWeight: 900,
                  fontSize: 17,
                  color: theme.colors.text,
                  cursor: "pointer",
                  padding: 0,
                }}
                title="順位を指定"
                onClick={() => setJump({ id, value: String(index + 1) })}
              >
                {index + 1}
              </button>
              <GlassCard
                padding="8px"
                style={{
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                  minWidth: 0,
                  borderRadius: 18,
                }}
              >
                <button
                  onClick={() => onOpen(id)}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    border: 0,
                    background: "transparent",
                    textAlign: "left",
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  <RemoteImage
                    imageUrl={w.posterUrl}
                    alt=""
                    style={{
                      width: 40,
                      height: 57,
                      objectFit: "cover",
                      borderRadius: 8,
                      background: "#e5e7eb",
                      flexShrink: 0,
                    }}
                    fallback={
                      <div
                        style={{
                          width: 40,
                          height: 57,
                          display: "grid",
                          placeItems: "center",
                          borderRadius: 8,
                          background: "#e5e7eb",
                          flexShrink: 0,
                        }}
                      >
                        <RankingIcon kind={kind} />
                      </div>
                    }
                  />
                  <span
                    style={{
                      overflowWrap: "anywhere",
                      fontWeight: 800,
                      fontSize: 14,
                    }}
                  >
                    {w.title}
                  </span>
                </button>
                <div style={{ display: "grid", gap: 2 }}>
                  <button
                    aria-label={w.title + "を上へ"}
                    disabled={index === 0}
                    style={{
                      ...compactButton,
                      padding: 3,
                      opacity: index === 0 ? 0.25 : 1,
                    }}
                    onClick={() => move(id, index - 1)}
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    aria-label={w.title + "を下へ"}
                    disabled={index === order.length - 1}
                    style={{
                      ...compactButton,
                      padding: 3,
                      opacity: index === order.length - 1 ? 0.25 : 1,
                    }}
                    onClick={() => move(id, index + 1)}
                  >
                    <ArrowDown size={15} />
                  </button>
                </div>
                <button
                  type="button"
                  aria-label={w.title + "をドラッグして並び替え"}
                  style={{
                    ...compactButton,
                    padding: "9px 4px",
                    touchAction: "none",
                    userSelect: "none",
                    WebkitUserSelect: "none",
                    WebkitTouchCallout: "none",
                    cursor: "grab",
                  }}
                  onPointerDown={(e) => {
                    // Prevent iOS Safari's long-press text selection from
                    // taking over before the custom drag interaction starts.
                    e.preventDefault()
                    drag.current = {
                      id,
                      target: id,
                      pointer: e.pointerId,
                      startY: e.clientY,
                      changed: false,
                    }
                    setMoving(id)
                    setTarget(id)
                  }}
                  onTouchStart={(e) => {
                    // Keep iOS Safari from switching a long press to text
                    // selection when the lower rows are scrolled into view.
                    e.preventDefault()
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  <GripVertical size={20} />
                </button>
              </GlassCard>
            </div>
          )
        })}
      </div>
      {!order.length && (
        <div
          style={{
            textAlign: "center",
            padding: "60px 0",
            color: theme.colors.textSecondary,
          }}
        >
          {kind === "movies" ? "鑑賞済み" : "視聴済み"}の作品がここに追加されます。
        </div>
      )}
      {jump && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 500,
            display: "grid",
            placeItems: "center",
            background: "rgba(0,0,0,.35)",
            padding: 20,
          }}
        >
          <GlassCard
            style={{ width: "min(340px,100%)", display: "grid", gap: 12 }}
          >
            <strong>移動先の順位（1〜{order.length}）</strong>
            <input
              type="number"
              min={1}
              max={order.length}
              value={jump.value}
              onChange={(e) => setJump({ ...jump, value: e.target.value })}
              style={{
                width: "100%",
                padding: 10,
                borderRadius: 10,
                border: "1px solid #ddd",
              }}
            />
            <div
              style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}
            >
              <button style={compactButton} onClick={() => setJump(null)}>
                キャンセル
              </button>
              <button
                style={compactButton}
                disabled={
                  !/^\d+$/.test(jump.value) ||
                  +jump.value < 1 ||
                  +jump.value > order.length
                }
                onClick={() => {
                  move(jump.id, +jump.value - 1)
                  setJump(null)
                }}
              >
                移動
              </button>
            </div>
          </GlassCard>
        </div>
      )}
    </DetailPageLayout>
  )
}
