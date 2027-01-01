import React, { useMemo, useRef, useState } from "react"
import { Plus, Trash2 } from "lucide-react"
import {
  Actor,
  Anime,
  Drama,
  DramaRelation,
  DramaStatus,
  Movie,
  WorkRegion,
  WORK_REGIONS,
} from "@/domain/types"
import {
  deriveDramaStatus,
  DRAMA_STAFF,
  DRAMA_STATUSES,
  normalizeDrama,
  updateDramaStatus,
} from "@/domain/drama"
import {
  compareAnnouncementDates,
  formatAnnouncementDate,
  exactDateKey,
} from "@/domain/partialDate"
import { MovieCard } from "@/components/MovieCard"
import { MovieListLayout } from "../MoviesPage"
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
import {
  compactButton,
  AnimeStatusField,
} from "../anime-detail/AnimeEditSections"
import { nativeDateInputStyle } from "../anime-detail/AnimeSharedStyles"
import { getAnimeStatusColor } from "@/utils/animeStatusHelpers"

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
export const dramaButton: React.CSSProperties = compactButton
export const DramaBadge = ({ status }: { status: string }) => (
  <span
    style={{
      display: "inline-block",
      fontSize: 11,
      fontWeight: 900,
      color: "#fff",
      background: getAnimeStatusColor(status),
      borderRadius: 8,
      padding: "3px 8px",
      whiteSpace: "nowrap",
    }}
  >
    {status}
  </span>
)
const date = (v?: string) => formatAnnouncementDate(v, "未定")

type DramaSortKey = "status_time" | "date_desc" | "date_asc" | "title" | "status"
const dramaSortOptions: {
  key: DramaSortKey
  label: string
}[] = [
  { key: "status_time", label: "ステータス + 日付が近い順" },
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
  selectedStatuses,
  onSelectedStatusesChange,
}: {
  dramas: Drama[]
  onOpen: (id: string) => void
  onExport: () => void
  onImport: (data: any) => void
  isMenuOpenExternally: boolean
  onMenuClose: () => void
  selectedStatuses?: DramaStatus[]
  onSelectedStatusesChange?: (statuses: DramaStatus[] | undefined) => void
}) {
  const [internalSelectedStatuses, setInternalSelectedStatuses] = useState<DramaStatus[]>([])
  const currentSelectedStatuses = onSelectedStatusesChange ? (selectedStatuses || []) : internalSelectedStatuses
  const setSelectedStatuses = (next: DramaStatus[]) => {
    if (onSelectedStatusesChange) onSelectedStatusesChange(next.length ? next : undefined)
    else setInternalSelectedStatuses(next)
  }
  const [sortKey, setSortKey] = useState<DramaSortKey>("status_time")
  const fileInputRef = useRef<HTMLInputElement>(null)
  const visible = useMemo(
    () =>
      dramas
        .filter(
          (d) =>
            !currentSelectedStatuses.length || currentSelectedStatuses.includes(d.status),
        )
        .sort((a, b) => {
          if (sortKey === "title") return a.title.localeCompare(b.title, "ja")
          if (sortKey === "status") {
            const statusDiff =
              DRAMA_STATUSES.indexOf(a.status) -
              DRAMA_STATUSES.indexOf(b.status)
            if (statusDiff) return statusDiff
          }
          if (sortKey === "status_time") {
            const statusOrder = (d: Drama) =>
              DRAMA_STATUSES.indexOf(deriveDramaStatus(d))
            const statusDiff = statusOrder(a) - statusOrder(b)
            if (statusDiff) return statusDiff
          }
          const status = deriveDramaStatus(a)
          const descending = !["視聴予定"].includes(status)
          return compareAnnouncementDates(
            sortKey === "status_time"
              ? a.watchEnd || a.watchStart || a.startDate
              : a.startDate,
            sortKey === "status_time"
              ? b.watchEnd || b.watchStart || b.startDate
              : b.startDate,
            sortKey === "date_desc" || (sortKey === "status_time" && descending),
          )
        }),
    [dramas, currentSelectedStatuses, sortKey],
  )

  const toggleStatus = (status: DramaStatus) => {
    const next = currentSelectedStatuses.includes(status)
      ? currentSelectedStatuses.filter((s) => s !== status)
      : [...currentSelectedStatuses, status]
    setSelectedStatuses(next.length === DRAMA_STATUSES.length ? [] : next)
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

  const menuLayer = (
    <>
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
                      active={!currentSelectedStatuses.length}
                      onClick={() => setSelectedStatuses([])}
                    />
                    {DRAMA_STATUSES.map((status) => (
                      <SmallChip
                        key={status}
                        label={status}
                        active={currentSelectedStatuses.includes(status)}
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
    </>
  )

  return (
    <MovieListLayout
      menu={menuLayer}
      hideHeader
      empty={!visible.length}
      emptyLabel="ドラマ情報がありません。"
    >
      {visible.map((d) => (
        <MovieCard key={d.id} drama={d} onClick={() => onOpen(d.id)} compact dramaListDateOnly />
      ))}
    </MovieListLayout>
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
        style={nativeDateInputStyle}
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
        tags={<DramaBadge status={deriveDramaStatus(d)} />}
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
                {field(
                  "ステータス",
                  <AnimeStatusField
                    value={form.status as any}
                    onChange={(status) => set(updateDramaStatus(form, status))}
                  />,
                )}
                {dateField("放送開始日", "startDate")}
                {dateField("放送終了日", "endDate")}
                {text("放送局・配信サービス", "platform")}
                {field(
                  "制作国・地区",
                  <select
                    style={dramaInput}
                    value={form.region || "その他"}
                    onChange={(e) => set({ region: e.target.value as WorkRegion })}
                  >
                    {WORK_REGIONS.map((region) => (
                      <option key={region} value={region}>{region}</option>
                    ))}
                  </select>,
                )}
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
                {row("制作国・地区", d.region || "その他")}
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
                        style={compactButton}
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
                        style={compactButton}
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
                    style={compactButton}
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
                        style={compactButton}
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
                <select
                  style={dramaInput}
                  value=""
                  onChange={(e) => {
                    const w = options.find(
                      (w) => w.kind + ":" + w.id === e.target.value,
                    )
                    if (!w) return
                    setForm((current) =>
                      current.relations.some(
                        (r) => r.kind === w.kind && r.id === w.id,
                      )
                        ? current
                        : {
                            ...current,
                            relations: [
                              ...current.relations,
                              { kind: w.kind, id: w.id },
                            ],
                          },
                    )
                  }}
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
            <DramaBadge status={deriveDramaStatus(drama)} />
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
              style={compactButton}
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
