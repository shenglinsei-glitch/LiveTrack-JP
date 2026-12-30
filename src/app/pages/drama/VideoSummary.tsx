import React, { useState, useRef, useMemo } from "react"
import {
  ArrowUp,
  ArrowDown,
  GripVertical,
  Trophy,
  ChevronRight,
  Film,
  Tv,
} from "lucide-react"
import { Movie, Drama } from "@/domain/types"
import { moveRank } from "@/domain/drama"
import { GlassCard } from "@/components/common/GlassCard"
import { DetailPageLayout } from "@/components/detail/DetailPageLayout"
import { EditorBackButton } from "@/components/common/EditorBackButton"
import { RemoteImage } from "@/components/RemoteImage"
import { dramaButton } from "./DramaPages"
import { theme } from "@/components/common/theme"
export type RankingKind = "movies" | "dramas"
export function VideoSummary({
  movies,
  dramas,
  onRank,
}: {
  movies: Movie[]
  dramas: Drama[]
  onRank: (kind: RankingKind) => void
}) {
  const watchedMovies = movies.filter((m) => m.status === "鑑賞済み")
  const watchedDramas = dramas.filter((d) => d.status === "視聴済み")
  const years = useMemo(() => {
    const map = new Map<string, { movies: number; dramas: number }>()
    for (const [kind, items] of [
      ["movies", watchedMovies.map((m) => m.watchDate)],
      ["dramas", watchedDramas.map((d) => d.watchEnd)],
    ] as const)
      for (const date of items) {
        const year = date?.match(/^\d{4}/)?.[0] || "年不明"
        const row = map.get(year) || { movies: 0, dramas: 0 }
        row[kind]++
        map.set(year, row)
      }
    return [...map.entries()].sort(([a], [b]) =>
      a === "年不明" ? 1 : b === "年不明" ? -1 : b.localeCompare(a),
    )
  }, [movies, dramas])
  const countPeople = (groups: string[][]) => {
    const counts = new Map<string, { name: string; count: number }>()
    for (const group of groups)
      for (const name of new Set(group.map((n) => n.trim()).filter(Boolean))) {
        const key = name.toLowerCase(),
          old = counts.get(key)
        counts.set(key, {
          name: old?.name || name,
          count: (old?.count || 0) + 1,
        })
      }
    return [...counts.values()]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ja"))
      .slice(0, 5)
  }
  const castCounts = countPeople([
    ...movies.map((m) => m.actors || []),
    ...dramas.map((d) => d.cast.map((c) => c.name)),
  ])
  const musicCounts = countPeople([
    ...movies.map((m) => (m.music || []).map((s) => s.artistName)),
    ...dramas.map((d) => d.music.map((s) => s.artistName)),
  ])
  const max = Math.max(1, ...years.map(([, r]) => Math.max(r.movies, r.dramas)))
  return (
    <div style={{ display: "grid", gap: 16, paddingBottom: 100 }}>
      <GlassCard>
        <h3 style={{ fontSize: 16, fontWeight: 900, marginBottom: 14 }}>
          鑑賞・視聴統計
        </h3>
        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
        >
          {([
            ["映画", watchedMovies.length, movies.length],
            ["ドラマ", watchedDramas.length, dramas.length],
          ] as const).map(([label, n, total]) => (
            <div
              key={label}
              style={{
                background: "rgba(83,190,232,.09)",
                borderRadius: 16,
                padding: 14,
              }}
            >
              <div style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                {label}
              </div>
              <div style={{ fontSize: 26, fontWeight: 900 }}>
                {n}
                <small style={{ fontSize: 12 }}> / {total} 作品</small>
              </div>
            </div>
          ))}
        </div>
        {years.length > 0 && (
          <div style={{ marginTop: 18 }}>
            <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}>
              年別の鑑賞・視聴数
            </div>
            <div
              style={{
                fontSize: 11,
                color: theme.colors.textSecondary,
                marginBottom: 8,
              }}
            >
              <span style={{ color: theme.colors.error }}>● 映画</span>　
              <span style={{ color: theme.colors.primary }}>● ドラマ</span>
            </div>
            {years.map(([year, r]) => (
              <div
                key={year}
                style={{
                  display: "grid",
                  gridTemplateColumns: "55px 1fr",
                  gap: 8,
                  alignItems: "center",
                  marginBottom: 9,
                }}
              >
                <span style={{ fontSize: 12 }}>{year}</span>
                <div style={{ display: "grid", gap: 4 }}>
                  {([
                    ["movies", theme.colors.error],
                    ["dramas", theme.colors.primary],
                  ] as const).map(([k, c]) => (
                    <div
                      key={k}
                      style={{ display: "flex", alignItems: "center", gap: 6 }}
                    >
                      <div
                        style={{
                          height: 8,
                          width: (r[k] / max) * 85 + "%",
                          background: c,
                          borderRadius: 8,
                        }}
                      />
                      <small>{r[k]}</small>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
      {(castCounts.length > 0 || musicCounts.length > 0) && (
        <GlassCard>
          <h3 style={{ fontSize: 16, fontWeight: 900, marginBottom: 10 }}>
            登録作品の集計
          </h3>
          {([
            ["出演者", castCounts],
            ["主題歌・楽曲アーティスト", musicCounts],
          ] as const).map(
            ([label, rows]) =>
              rows.length > 0 && (
                <div key={label} style={{ marginBottom: 12 }}>
                  <h4
                    style={{
                      fontSize: 13,
                      color: theme.colors.textSecondary,
                      fontWeight: 800,
                      margin: "8px 0",
                    }}
                  >
                    {label}
                  </h4>
                  {rows.map((r) => (
                    <div
                      key={r.name}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 8,
                        fontSize: 13,
                        padding: "5px 0",
                      }}
                    >
                      <span style={{ overflowWrap: "anywhere" }}>{r.name}</span>
                      <span style={{ flexShrink: 0 }}>{r.count}作品</span>
                    </div>
                  ))}
                </div>
              ),
          )}
        </GlassCard>
      )}
      <GlassCard>
        <h3
          style={{
            display: "flex",
            gap: 8,
            alignItems: "center",
            fontSize: 16,
            fontWeight: 900,
            marginBottom: 12,
          }}
        >
          <Trophy color={theme.colors.primary} size={19} />
          お気に入りランキング
        </h3>
        {(["movies", "dramas"] as const).map((k) => (
          <button
            key={k}
            style={{
              ...dramaButton,
              width: "100%",
              display: "flex",
              gap: 12,
              alignItems: "center",
              justifyContent: "space-between",
              marginTop: 8,
              textAlign: "left",
              padding: 14,
              color: theme.colors.text,
            }}
            onClick={() => onRank(k)}
          >
            {k === "movies" ? <Film size={19} /> : <Tv size={19} />}
            <span style={{ flex: 1 }}>
              {k === "movies" ? "映画" : "ドラマ"}ランキング
            </span>
            <span style={{ fontSize: 12, color: theme.colors.textSecondary }}>
              {k === "movies" ? movies.length : dramas.length}作品
            </span>
            <ChevronRight size={18} />
          </button>
        ))}
      </GlassCard>
    </div>
  )
}
type Work = { id: string; title: string; posterUrl?: string }
export function VideoRankingPage({
  kind,
  items,
  ids,
  onRank,
  onBack,
  onOpen,
}: {
  kind: RankingKind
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
  const move = (id: string, pos: number) => onRank(moveRank(order, id, pos))
  const finish = (commit: boolean) => {
    const state = drag.current
    drag.current = null
    if (commit && state?.changed && state.target !== state.id)
      move(state.id, order.indexOf(state.target))
    setMoving(null)
    setTarget(null)
  }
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
          {kind === "movies" ? "映画" : "ドラマ"}ランキング
        </h2>
        <span style={{ fontSize: 12, color: theme.colors.textSecondary }}>
          {order.length}作品
        </span>
      </div>
      <div style={{ display: "grid", gap: 9 }}>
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
                        {kind === "movies" ? (
                          <Film size={19} />
                        ) : (
                          <Tv size={19} />
                        )}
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
                      ...dramaButton,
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
                      ...dramaButton,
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
                    ...dramaButton,
                    padding: "9px 4px",
                    touchAction: "none",
                    cursor: "grab",
                  }}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId)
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
                  onPointerMove={(e) => {
                    const state = drag.current
                    if (!state || state.pointer !== e.pointerId) return
                    if (
                      Math.abs(e.clientY - state.startY) < 5 &&
                      !state.changed
                    )
                      return
                    state.changed = true
                    const edge = 60
                    if (e.clientY < edge) window.scrollBy(0, -16)
                    else if (e.clientY > window.innerHeight - edge)
                      window.scrollBy(0, 16)
                    for (const [other, el] of rows.current) {
                      const r = el.getBoundingClientRect()
                      if (
                        e.clientY >= r.top &&
                        e.clientY <= r.bottom &&
                        other !== state.target
                      ) {
                        state.target = other
                        setTarget(other)
                        break
                      }
                    }
                  }}
                  onPointerUp={() => finish(true)}
                  onPointerCancel={() => finish(false)}
                  onLostPointerCapture={() => finish(false)}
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
          作品を登録するとここに追加されます。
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
              <button style={dramaButton} onClick={() => setJump(null)}>
                キャンセル
              </button>
              <button
                style={dramaButton}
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
