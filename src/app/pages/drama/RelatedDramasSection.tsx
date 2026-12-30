import React from "react"
import { DetailSection } from "@/components/detail/DetailSection"
import { RemoteImage } from "@/components/RemoteImage"
import { useMusic } from "@/components/music/MusicContext"
import { DramaBadge, dramaButton } from "./DramaPages"
export function RelatedDramasSection({
  kind,
  id,
}: {
  kind: "movie" | "anime"
  id: string
}) {
  const { dramas, openWork } = useMusic()
  const items = dramas.filter((d) =>
    d.relations.some((r) => r.kind === kind && r.id === id),
  )
  if (!items.length) return null
  return (
    <DetailSection
      title="関連ドラマ"
      countLabel={items.length + "作品"}
      defaultOpen
    >
      <div style={{ display: "grid", gap: 8, minWidth: 0 }}>
        {items.map((d) => (
          <button
            key={d.id}
            style={{
              ...dramaButton,
              width: "100%",
              display: "flex",
              alignItems: "center",
              gap: 10,
              textAlign: "left",
              minWidth: 0,
            }}
            onClick={() => openWork("ドラマ", d.id)}
          >
            <RemoteImage
              imageUrl={d.posterUrl}
              alt=""
              style={{
                width: 48,
                height: 68,
                objectFit: "cover",
                borderRadius: 9,
                flexShrink: 0,
              }}
              fallback={
                <div
                  style={{
                    width: 48,
                    height: 68,
                    background: "#eee",
                    display: "grid",
                    placeItems: "center",
                    borderRadius: 9,
                    flexShrink: 0,
                  }}
                >
                  📺
                </div>
              }
            />
            <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
              {d.title}
              <span style={{ display: "block", marginTop: 5 }}>
                <DramaBadge status={d.status} />
              </span>
            </span>
            <span>›</span>
          </button>
        ))}
      </div>
    </DetailSection>
  )
}
