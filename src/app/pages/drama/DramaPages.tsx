import React, { useMemo, useRef, useState } from "react"
import { Tv, Plus, Trash2 } from "lucide-react"
import {
  Actor,
  Anime,
  Drama,
  DramaRelation,
  DramaStatus,
  Movie,
} from "@/domain/types"
import {
  broadcastStatus,
  DRAMA_STAFF,
  DRAMA_STATUSES,
  dramaColor,
  normalizeDrama,
  updateDramaStatus,
} from "@/domain/drama"
import {
  compareAnnouncementDates,
  formatAnnouncementDate,
  exactDateKey,
} from "@/domain/partialDate"
import { PosterCard } from "@/components/common/PosterCard"
import { GlassCard } from "@/components/common/GlassCard"
import { Icons, IconButton } from "@/components/common/IconButton"
import {
  MenuButton,
  SmallChip,
  sectionTitleStyle,
} from "@/components/BottomMenu"
import { DetailPageLayout } from "@/components/detail/DetailPageLayout"
import { DetailHeader } from "@/components/detail/DetailHeader"
import { DetailSection } from "@/components/detail/DetailSection"
import { AnnouncementDatePicker } from "@/components/common/AnnouncementDatePicker"
import { UnsavedChangesDialog } from "@/components/common/UnsavedChangesDialog"
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard"
import { MusicInfoEditor } from "@/components/music/MusicInfoEditor"
import { MusicInfoList } from "@/components/music/MusicInfoList"
import { RemoteImage } from "@/components/RemoteImage"
import { theme } from "@/components/common/theme"

export const dramaInput: React.CSSProperties = {
  width: "100%",
  minWidth: 0,
  boxSizing: "border-box",
  border: "1px solid rgba(15,23,42,.1)",
  borderRadius: 12,
  padding: "10px 12px",
  background: "rgba(255,255,255,.85)",
  color: theme.colors.text,
  fontSize: 14,
}
export const dramaButton: React.CSSProperties = {
  border: "1px solid rgba(83,190,232,.22)",
  borderRadius: 12,
  padding: "8px 12px",
  background: "rgba(255,255,255,.8)",
  color: theme.colors.primary,
  fontWeight: 800,
  cursor: "pointer",
}
export const DramaBadge = ({ status }: { status: string }) => (
  <span
    style={{
      display: "inline-block",
      fontSize: 11,
      fontWeight: 900,
      color: "#fff",
      background: dramaColor(status),
      borderRadius: 8,
      padding: "3px 8px",
      whiteSpace: "nowrap",
    }}
  >
    {status}
  </span>
)
const date = (v?: string) => formatAnnouncementDate(v, "未定")

type DramaSortKey = "date_desc" | "date_asc" | "title" | "status"
const dramaSortOptions: {
  key: DramaSortKey
  label: string
}[] = [
  { key: "date_desc", label: "放送開始日が新しい順" },
  { key: "date_asc", label: "放送開始日が古い順" },
  { key: "title", label: "タイトル順" },
  { key: "status", label: "ステータス順" },
]

export function DramaListPage({
  dramas,
  onOpen,
  onExport,
  onImport,
  isMenuOpenExternally,
  onMenuClose,
}: {
  dramas: Drama[]
  onOpen: (id: string) => void
  onExport: () => void
  onImport: (data: any) => void
  isMenuOpenExternally: boolean
  onMenuClose: () => void
}) {
  const [selectedStatuses, setSelectedStatuses] = useState<DramaStatus[]>([])
  const [sortKey, setSortKey] = useState<DramaSortKey>("date_desc")
  const fileInputRef = useRef<HTMLInputElement>(null)
  const visible = useMemo(
    () =>
      dramas
        .filter(
          (d) =>
            !selectedStatuses.length || selectedStatuses.includes(d.status),
        )
        .sort((a, b) => {
          if (sortKey === "title") return a.title.localeCompare(b.title, "ja")
          if (sortKey === "status") {
            const statusDiff =
              DRAMA_STATUSES.indexOf(a.status) -
              DRAMA_STATUSES.indexOf(b.status)
            if (statusDiff) return statusDiff
          }
          return compareAnnouncementDates(
            a.startDate,
            b.startDate,
            sortKey !== "date_asc",
          )
        }),
    [dramas, selectedStatuses, sortKey],
  )

  const toggleStatus = (status: DramaStatus) => {
    setSelectedStatuses((current) => {
      const next = current.includes(status)
        ? current.filter((s) => s !== status)
        : [...current, status]
      return next.length === DRAMA_STATUSES.length ? [] : next
    })
  }
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        onImport(JSON.parse(reader.result as string))
        onMenuClose()
      } catch (err) {
        console.error("Import failed:", err)
        window.alert("ファイルの読み込みに失敗しました。")
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = ""
      }
    }
    reader.readAsText(file)
  }

  return (
    <div style={{ paddingBottom: 100 }}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        style={{ display: "none" }}
        onChange={handleFileChange}
      />
      {isMenuOpenExternally && (
        <div
          style={{ position: "fixed", inset: 0, zIndex: 120 }}
          onClick={onMenuClose}
        >
          <div
            style={{
              position: "fixed",
              top: "calc(12px + env(safe-area-inset-top) + 78px)",
              left: 16,
              width: 300,
              maxWidth: "calc(100vw - 32px)",
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <GlassCard
              style={{
                maxHeight:
                  "calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 106px)",
                overflowY: "auto",
              }}
            >
              <div
                style={{ display: "flex", flexDirection: "column", gap: 16 }}
              >
                <section>
                  <h4 style={sectionTitleStyle}>並び替え</h4>
                  {dramaSortOptions.map(({ key, label }) => (
                    <MenuButton
                      key={key}
                      label={label}
                      active={sortKey === key}
                      onClick={() => setSortKey(key)}
                    />
                  ))}
                </section>
                <section
                  style={{
                    borderTop: "0.5px solid rgba(0,0,0,0.1)",
                    paddingTop: 16,
                  }}
                >
                  <h4 style={sectionTitleStyle}>ステータス絞り込み</h4>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <SmallChip
                      label="すべて"
                      active={!selectedStatuses.length}
                      onClick={() => setSelectedStatuses([])}
                    />
                    {DRAMA_STATUSES.map((status) => (
                      <SmallChip
                        key={status}
                        label={status}
                        active={selectedStatuses.includes(status)}
                        onClick={() => toggleStatus(status)}
                      />
                    ))}
                  </div>
                </section>
                <section
                  style={{
                    borderTop: "0.5px solid rgba(0,0,0,0.1)",
                    paddingTop: 16,
                  }}
                >
                  <h4 style={sectionTitleStyle}>データ</h4>
                  <MenuButton
                    label="データ書き出し"
                    onClick={() => {
                      onExport()
                      onMenuClose()
                    }}
                  />
                  <MenuButton
                    label="データ読み込み"
                    onClick={() => fileInputRef.current?.click()}
                  />
                </section>
              </div>
            </GlassCard>
          </div>
        </div>
      )}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2,minmax(0,1fr))",
          gap: 16,
        }}
      >
        {visible.map((d) => (
          <PosterCard
            key={d.id}
            imageUrl={d.posterUrl}
            title={d.title}
            subtitle={date(d.startDate)}
            meta={[
              d.platform,
              d.totalEpisodes ? "全" + d.totalEpisodes + "話" : "",
            ]
              .filter(Boolean)
              .join(" · ")}
            statusNode={<DramaBadge status={d.status} />}
            rightTopNode={<DramaBadge status={broadcastStatus(d)} />}
            onClick={() => onOpen(d.id)}
            fallback={
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "grid",
                  placeItems: "center",
                  opacity: 0.3,
                }}
              >
                <Tv size={44} />
              </div>
            }
          />
        ))}
      </div>
      {!visible.length && (
        <div
          style={{
            padding: "75px 0",
            textAlign: "center",
            color: theme.colors.textSecondary,
          }}
        >
          ドラマがありません
        </div>
      )}
    </div>
  )
}
type Props = {
  drama: Drama
  initialEdit: boolean
  isNew: boolean
  actors: Actor[]
  movies: Movie[]
  dramas: Drama[]
  animes: Anime[]
  onBack: () => void
  onSave: (d: Drama) => void
  onDelete: () => void
  onFollow: (name: string) => void
  onActor: (id: string) => void
  onWork: (kind: DramaRelation["kind"], id: string) => void
}
const field = (label: string, children: React.ReactNode) => (
  <label
    style={{
      display: "grid",
      gap: 5,
      fontWeight: 700,
      fontSize: 12,
      color: theme.colors.textSecondary,
    }}
  >
    {label}
    {children}
  </label>
)
export function DramaDetailPage({
  drama,
  initialEdit,
  isNew,
  actors,
  movies,
  dramas,
  animes,
  onBack,
  onSave,
  onDelete,
  onFollow,
  onActor,
  onWork,
}: Props) {
  const [editing, setEditing] = useState(initialEdit)
  const [form, setForm] = useState(drama)
  const [newDraft, setNewDraft] = useState(isNew)
  const set = (patch: Partial<Drama>) => setForm((p) => ({ ...p, ...patch }))
  const save = (back = false) => {
    if (!form.title.trim()) {
      window.alert("作品名を入力してください。")
      return false
    }
    if (
      (exactDateKey(form.startDate) &&
        exactDateKey(form.endDate) &&
        exactDateKey(form.startDate) > exactDateKey(form.endDate)) ||
      (exactDateKey(form.watchStart) &&
        exactDateKey(form.watchEnd) &&
        exactDateKey(form.watchStart) > exactDateKey(form.watchEnd))
    ) {
      window.alert("終了日は開始日以降にしてください。")
      return false
    }
    const value = normalizeDrama({
      ...form,
      title: form.title.trim(),
      updatedAt: new Date().toISOString(),
    })
    onSave(value)
    setForm(value)
    setEditing(false)
    setNewDraft(false)
    if (back) onBack()
    return true
  }
  const guard = useUnsavedChangesGuard({
    isDirty: editing && JSON.stringify(form) !== JSON.stringify(drama),
    isNewDraft: newDraft,
    onBack,
    onSaveAndBack: () => save(true),
  })
  const d = editing ? form : drama
  const text = (
    label: string,
    k: "posterUrl" | "platform" | "websiteUrl" | "memo",
  ) =>
    field(
      label,
      <input
        style={dramaInput}
        value={form[k] || ""}
        onChange={(e) => set({ [k]: e.target.value })}
      />,
    )
  const dateField = (
    label: string,
    k: "startDate" | "endDate" | "watchStart" | "watchEnd",
  ) =>
    field(
      label,
      <AnnouncementDatePicker
        value={form[k]}
        onChange={(v) => set({ [k]: v })}
        placeholder={label}
      />,
    )
  const options = useMemo(
    () => [
      ...movies.map((w) => ({ ...w, kind: "movie" as const })),
      ...dramas
        .filter((w) => w.id !== drama.id)
        .map((w) => ({ ...w, kind: "drama" as const })),
      ...animes.map((w) => ({ ...w, kind: "anime" as const })),
    ],
    [movies, dramas, animes, drama.id],
  )
  const related = options.filter(
    (w) =>
      d.relations.some((r) => r.kind === w.kind && r.id === w.id) ||
      (w.kind === "drama" &&
        w.relations.some((r) => r.kind === "drama" && r.id === d.id)),
  )
  const [relationChoice, setRelationChoice] = useState("")
  const row = (label: string, value?: React.ReactNode) =>
    value ? (
      <div
        style={{
          display: "flex",
          gap: 12,
          justifyContent: "space-between",
          fontSize: 14,
          overflowWrap: "anywhere",
        }}
      >
        <span
          style={{
            fontSize: 12,
            color: theme.colors.textSecondary,
            flexShrink: 0,
          }}
        >
          {label}
        </span>
        <span style={{ textAlign: "right", minWidth: 0 }}>{value}</span>
      </div>
    ) : null
  const applyStatus = (status: DramaStatus) => {
    const updated = {
      ...drama,
      ...updateDramaStatus(drama, status),
      updatedAt: new Date().toISOString(),
    }
    onSave(updated)
    setForm(updated)
  }
  return (
    <DetailPageLayout backgroundUrl={d.posterUrl}>
      <DetailHeader
        title={d.title}
        titlePlaceholder="ドラマ名"
        onTitleChange={(title) => set({ title })}
        isEditMode={editing}
        posterUrl={d.posterUrl}
        subtitle={<DramaBadge status={broadcastStatus(d)} />}
        tags={<DramaBadge status={d.status} />}
        onBack={guard.requestBack}
        actions={
          <>
            {editing ? (
              <IconButton
                icon={<Icons.Check />}
                onClick={() => save()}
                primary
                title="保存"
              />
            ) : (
              <IconButton
                icon={<Icons.Edit />}
                onClick={() => setEditing(true)}
                title="編集"
                style={{
                  background: "rgba(255,255,255,0.82)",
                  border: "none",
                  color: theme.colors.primary,
                }}
              />
            )}
            {!newDraft && (
              <IconButton
                icon={<Icons.Trash />}
                onClick={() => {
                  if (window.confirm("このドラマを削除しますか？")) onDelete()
                }}
                title="削除"
                style={{
                  background: "rgba(255,255,255,0.82)",
                  border: "none",
                  color: theme.colors.error,
                }}
              />
            )}
          </>
        }
      />
      <div style={{ display: "grid", gap: 12 }}>
        <DetailSection title="基本情報" defaultOpen>
          <div style={{ display: "grid", gap: 12 }}>
            {editing ? (
              <>
                {text("ポスター画像URL", "posterUrl")}
                {dateField("放送開始日", "startDate")}
                {dateField("放送終了日", "endDate")}
                {text("放送局・配信サービス", "platform")}
                {field(
                  "話数",
                  <input
                    type="number"
                    min="1"
                    style={dramaInput}
                    value={form.totalEpisodes ?? ""}
                    onChange={(e) =>
                      set({
                        totalEpisodes: e.target.value
                          ? Number(e.target.value)
                          : undefined,
                      })
                    }
                  />,
                )}
                {text("公式サイトURL", "websiteUrl")}
              </>
            ) : (
              <>
                {row("放送開始", date(d.startDate))}
                {row("放送終了", date(d.endDate))}
                {row("放送局・配信", d.platform)}
                {row(
                  "話数",
                  d.totalEpisodes ? "全" + d.totalEpisodes + "話" : undefined,
                )}
                {d.websiteUrl &&
                  row(
                    "公式サイト",
                    <a
                      href={
                        /^https?:\/\//i.test(d.websiteUrl)
                          ? d.websiteUrl
                          : "https://" + d.websiteUrl
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      サイトを開く
                    </a>,
                  )}
              </>
            )}
          </div>
        </DetailSection>
        {(editing || d.extraFields.length > 0) && (
          <DetailSection title="スタッフ" defaultOpen>
            <div style={{ display: "grid", gap: 8 }}>
              {editing ? (
                <>
                  {form.extraFields.map((f, i) => (
                    <div
                      key={f.id}
                      style={{
                        display: "grid",
                        gridTemplateColumns:
                          "minmax(0,1fr) minmax(0,1.6fr) auto",
                        gap: 6,
                      }}
                    >
                      <input
                        style={dramaInput}
                        aria-label="項目"
                        value={f.label}
                        onChange={(e) =>
                          set({
                            extraFields: form.extraFields.map((x, j) =>
                              i === j ? { ...x, label: e.target.value } : x,
                            ),
                          })
                        }
                      />
                      <input
                        style={dramaInput}
                        aria-label="内容"
                        value={f.value}
                        onChange={(e) =>
                          set({
                            extraFields: form.extraFields.map((x, j) =>
                              i === j ? { ...x, value: e.target.value } : x,
                            ),
                          })
                        }
                      />
                      <button
                        aria-label="削除"
                        style={dramaButton}
                        onClick={() =>
                          set({
                            extraFields: form.extraFields.filter(
                              (_, j) => j !== i,
                            ),
                          })
                        }
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  <select
                    style={dramaInput}
                    value=""
                    onChange={(e) => {
                      const label = e.target.value
                      if (label)
                        set({
                          extraFields: [
                            ...form.extraFields,
                            {
                              id: Date.now() + "-" + Math.random(),
                              label: label === "その他" ? "" : label,
                              value: "",
                            },
                          ],
                        })
                    }}
                  >
                    <option value="">＋ 項目を追加</option>
                    {[
                      ...DRAMA_STAFF.filter(
                        (l) => !form.extraFields.some((f) => f.label === l),
                      ),
                      "その他",
                    ].map((l) => (
                      <option key={l}>{l}</option>
                    ))}
                  </select>
                </>
              ) : (
                d.extraFields.map((f) => (
                  <React.Fragment key={f.id}>
                    {row(f.label, f.value)}
                  </React.Fragment>
                ))
              )}
            </div>
          </DetailSection>
        )}
        {(editing || d.cast.length > 0) && (
          <DetailSection title="出演者" defaultOpen>
            <div style={{ display: "grid", gap: 8 }}>
              {editing ? (
                <>
                  {form.cast.map((c, i) => (
                    <div
                      key={i}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr) auto",
                        gap: 6,
                      }}
                    >
                      <input
                        list="drama-actors"
                        style={dramaInput}
                        placeholder="出演者"
                        value={c.name}
                        onChange={(e) =>
                          set({
                            cast: form.cast.map((x, j) =>
                              i === j ? { ...x, name: e.target.value } : x,
                            ),
                          })
                        }
                      />
                      <input
                        style={dramaInput}
                        placeholder="役名"
                        value={c.role || ""}
                        onChange={(e) =>
                          set({
                            cast: form.cast.map((x, j) =>
                              i === j ? { ...x, role: e.target.value } : x,
                            ),
                          })
                        }
                      />
                      <button
                        style={dramaButton}
                        aria-label="削除"
                        onClick={() =>
                          set({ cast: form.cast.filter((_, j) => i !== j) })
                        }
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  <datalist id="drama-actors">
                    {actors.map((a) => (
                      <option key={a.id} value={a.name} />
                    ))}
                  </datalist>
                  <button
                    style={dramaButton}
                    onClick={() =>
                      set({ cast: [...form.cast, { name: "", role: "" }] })
                    }
                  >
                    <Plus size={15} /> 出演者を追加
                  </button>
                </>
              ) : (
                d.cast.map((c, i) => {
                  const actor = actors.find(
                    (a) =>
                      a.name.trim().toLowerCase() ===
                      c.name.trim().toLowerCase(),
                  )
                  return (
                    <div
                      key={i}
                      style={{
                        display: "flex",
                        gap: 8,
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                        {c.name}
                        {c.role && (
                          <small
                            style={{
                              display: "block",
                              color: theme.colors.textSecondary,
                            }}
                          >
                            {c.role}
                          </small>
                        )}
                      </span>
                      <button
                        style={dramaButton}
                        onClick={() =>
                          actor?.isFollowed
                            ? onActor(actor.id)
                            : onFollow(c.name)
                        }
                      >
                        {actor?.isFollowed ? "詳細" : "フォロー"}
                      </button>
                    </div>
                  )
                })
              )}
            </div>
          </DetailSection>
        )}
        {(editing || d.music.length > 0) && (
          <DetailSection title="主題歌・楽曲" defaultOpen>
            {editing ? (
              <MusicInfoEditor
                songs={form.music}
                kind="movie"
                onChange={(music) => set({ music })}
              />
            ) : (
              <MusicInfoList songs={d.music} showType />
            )}
          </DetailSection>
        )}
        <DetailSection title="視聴記録" defaultOpen>
          <div style={{ display: "grid", gap: 10 }}>
            {editing ? (
              <>
                {field(
                  "視聴状態",
                  <select
                    style={dramaInput}
                    value={form.status}
                    onChange={(e) =>
                      set(
                        updateDramaStatus(form, e.target.value as DramaStatus),
                      )
                    }
                  >
                    {DRAMA_STATUSES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>,
                )}
                {dateField("視聴開始日", "watchStart")}
                {dateField("視聴完了日", "watchEnd")}
              </>
            ) : (
              <>
                {row("視聴状態", <DramaBadge status={d.status} />)}
                {row("視聴開始日", d.watchStart && date(d.watchStart))}
                {row("視聴完了日", d.watchEnd && date(d.watchEnd))}
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {DRAMA_STATUSES.filter((s) => s !== d.status).map((s) => (
                    <button
                      key={s}
                      style={dramaButton}
                      onClick={() => applyStatus(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </DetailSection>
        {(editing || related.length > 0) && (
          <DetailSection title="関連作品" defaultOpen>
            <div style={{ display: "grid", gap: 8 }}>
              {related.map((w) => (
                <div
                  key={w.kind + ":" + w.id}
                  style={{ display: "flex", gap: 8, alignItems: "center" }}
                >
                  <button
                    style={{
                      ...dramaButton,
                      flex: 1,
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      textAlign: "left",
                      minWidth: 0,
                    }}
                    onClick={() => !editing && onWork(w.kind, w.id)}
                  >
                    <RemoteImage
                      imageUrl={w.posterUrl}
                      alt=""
                      style={{
                        width: 40,
                        height: 56,
                        objectFit: "cover",
                        borderRadius: 6,
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ overflowWrap: "anywhere" }}>{w.title}</span>
                  </button>
                  {editing &&
                    form.relations.some(
                      (r) => r.kind === w.kind && r.id === w.id,
                    ) && (
                      <button
                        style={dramaButton}
                        onClick={() =>
                          set({
                            relations: form.relations.filter(
                              (r) => !(r.kind === w.kind && r.id === w.id),
                            ),
                          })
                        }
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                </div>
              ))}
              {editing && (
                <div style={{ display: "flex", gap: 6 }}>
                  <select
                    style={dramaInput}
                    value={relationChoice}
                    onChange={(e) => setRelationChoice(e.target.value)}
                  >
                    <option value="">関連作品を選択</option>
                    {options
                      .filter(
                        (w) =>
                          !form.relations.some(
                            (r) => r.kind === w.kind && r.id === w.id,
                          ),
                      )
                      .map((w) => (
                        <option
                          key={w.kind + ":" + w.id}
                          value={w.kind + ":" + w.id}
                        >
                          {w.kind === "movie"
                            ? "映画"
                            : w.kind === "drama"
                              ? "ドラマ"
                              : "アニメ"}
                          ：{w.title}
                        </option>
                      ))}
                  </select>
                  <button
                    style={dramaButton}
                    onClick={() => {
                      const w = options.find(
                        (w) => w.kind + ":" + w.id === relationChoice,
                      )
                      if (w)
                        set({
                          relations: [
                            ...form.relations,
                            { kind: w.kind, id: w.id },
                          ],
                        })
                      setRelationChoice("")
                    }}
                  >
                    追加
                  </button>
                </div>
              )}
            </div>
          </DetailSection>
        )}
        {(editing || d.memo) && (
          <DetailSection title="メモ" defaultOpen>
            {editing ? (
              <textarea
                rows={4}
                style={dramaInput}
                value={form.memo || ""}
                onChange={(e) => set({ memo: e.target.value })}
              />
            ) : (
              <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                {d.memo}
              </div>
            )}
          </DetailSection>
        )}
      </div>
      <UnsavedChangesDialog
        open={guard.isDialogOpen}
        onSaveAndBack={guard.saveAndBack}
        onDiscardAndBack={guard.discardAndBack}
        onCancel={guard.cancelBack}
      />
    </DetailPageLayout>
  )
}
export function DramaStatusCard({
  drama,
  onOpen,
  onUpdate,
}: {
  drama: Drama
  onOpen: () => void
  onUpdate: (patch: Partial<Drama>) => void
}) {
  const actions =
    drama.status === "視聴予定"
      ? ["視聴中", "視聴済み", "見送り"]
      : drama.status === "視聴中"
        ? ["視聴済み", "見送り"]
        : drama.status === "見送り"
          ? ["視聴予定"]
          : []
  return (
    <GlassCard style={{ marginBottom: 12 }}>
      <button
        type="button"
        onClick={onOpen}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          width: "100%",
          textAlign: "left",
          background: "none",
          border: 0,
          cursor: "pointer",
        }}
      >
        <RemoteImage
          imageUrl={drama.posterUrl}
          alt=""
          style={{
            width: 58,
            height: 76,
            borderRadius: 12,
            objectFit: "cover",
            background: "#eee",
            flexShrink: 0,
          }}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 900, overflowWrap: "anywhere" }}>
            {drama.title}
          </div>
          <div
            style={{
              display: "flex",
              gap: 6,
              flexWrap: "wrap",
              margin: "6px 0",
            }}
          >
            <DramaBadge status={drama.status} />
            <DramaBadge status={broadcastStatus(drama)} />
          </div>
          <small>{date(drama.startDate)}</small>
        </div>
      </button>
      {actions.length > 0 && (
        <div
          style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}
        >
          {actions.map((s) => (
            <button
              key={s}
              style={dramaButton}
              onClick={() =>
                onUpdate(updateDramaStatus(drama, s as DramaStatus))
              }
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </GlassCard>
  )
}
