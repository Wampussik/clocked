import { ImageResponse } from "next/og";

import { getPublicLogs, getPublicProfile } from "@/lib/db/queries";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Clocked profile";

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", fontSize: 58, fontWeight: 800 }}>
        {value}
      </div>
      <div style={{ display: "flex", fontSize: 26, color: "#9c8ad6" }}>
        {label}
      </div>
    </div>
  );
}

export default async function Image({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const profile = await getPublicProfile(username);
  const logs = profile ? await getPublicLogs(profile.id) : [];
  const completed = logs.filter((l) => l.status === "completed").length;
  const ratings = logs.filter((l) => l.rating != null).map((l) => l.rating!);
  const avg =
    ratings.length > 0
      ? (ratings.reduce((a, b) => a + b, 0) / ratings.length / 2).toFixed(1)
      : "—";
  const handle = profile ? `@${profile.username}` : "@unknown";

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "100%",
          padding: 80,
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #1c1440 0%, #0f0a1f 100%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <div
            style={{
              display: "flex",
              width: 68,
              height: 68,
              borderRadius: 20,
              background: "#7c5cff",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg
              width="40"
              height="40"
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="8" />
              <path d="M12 7.5V12l3 2" />
            </svg>
          </div>
          <div style={{ display: "flex", fontSize: 40, fontWeight: 700 }}>
            Clocked
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", fontSize: 82, fontWeight: 800 }}>
            {handle}
          </div>
          <div style={{ display: "flex", fontSize: 30, color: "#b9a7ff" }}>
            Game backlog & reviews
          </div>
        </div>

        <div style={{ display: "flex", gap: 70 }}>
          <Stat value={logs.length} label="games" />
          <Stat value={completed} label="completed" />
          <Stat value={avg} label="avg rating" />
        </div>
      </div>
    ),
    size,
  );
}
