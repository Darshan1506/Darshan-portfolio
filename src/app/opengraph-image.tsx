import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { site } from "@/content/site";
import { shareImage } from "@/lib/metadata";

// The share image for every page: the owner over the Sea Link at dusk.
// Rendered once at build time. The bridge comes from scripts/sea-link-stills.mjs.

export const alt = shareImage.alt;
export const size = { width: shareImage.width, height: shareImage.height };
export const contentType = shareImage.type;

// The dusk theme in globals.css.
const DUSK = { bg: "#fdeee0", ink: "#2e1a14", mute: "#7d5a49" };

const asset = (file: string) =>
  readFile(path.join(process.cwd(), "assets", "share", file));

export default async function Image() {
  const [regular, medium, bridge] = await Promise.all([
    asset("Geist-Regular.ttf"),
    asset("Geist-Medium.ttf"),
    asset("bridge.jpg"),
  ]);
  const bridgeSrc = `data:image/jpeg;base64,${bridge.toString("base64")}`;

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        background: DUSK.bg,
        fontFamily: "Geist",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          padding: "64px 80px 0",
        }}
      >
        <div style={{ fontSize: 56, fontWeight: 500, color: DUSK.ink }}>
          {site.owner.name}
        </div>
        <div style={{ fontSize: 34, color: DUSK.mute, marginTop: 6 }}>
          {site.owner.role}
        </div>
      </div>
      {/* biome-ignore lint/performance/noImgElement: ImageResponse renders plain img */}
      <img
        src={bridgeSrc}
        alt=""
        width={1200}
        height={396}
        style={{ position: "absolute", left: 0, bottom: 0 }}
      />
    </div>,
    {
      ...size,
      fonts: [
        { name: "Geist", data: regular, weight: 400, style: "normal" },
        { name: "Geist", data: medium, weight: 500, style: "normal" },
      ],
    },
  );
}
