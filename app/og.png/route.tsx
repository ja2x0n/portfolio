import { ImageResponse } from "next/og";

export const dynamic = "force-static";

/**
 * 공유 카드 이미지. 빌드 때 만들어진다. 파일 규칙(opengraph-image)은 export 에서
 * 확장자 없는 파일이 되어 Pages 가 image/png 로 주지 않으므로 og.png 로 만든다.
 * ImageResponse 에는 사이트 폰트가 없으므로 글자는 라틴 문자만 쓴다.
 */
export function GET() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#000000",
        color: "#f2f3f5",
        padding: 80,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div
          style={{
            width: 14,
            height: 14,
            borderRadius: 99,
            background: "#0a84ff",
          }}
        />
        <div style={{ fontSize: 26, letterSpacing: 6, color: "#94979e" }}>
          SOFTWARE ENGINEER
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div
          style={{
            fontSize: 132,
            fontWeight: 700,
            letterSpacing: -4,
            lineHeight: 1,
          }}
        >
          Heo Jae Won
        </div>
        <div style={{ fontSize: 34, color: "#94979e" }}>
          Building web and desktop apps, then fixing them after release.
        </div>
      </div>

      <div style={{ display: "flex", fontSize: 26, color: "#94979e" }}>
        ja2x0n.github.io/portfolio
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
