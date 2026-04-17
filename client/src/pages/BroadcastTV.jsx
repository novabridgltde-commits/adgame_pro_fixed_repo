import React, { useState, useEffect, useRef } from "react";
import { trpc } from "../lib/trpc";

export default function BroadcastTV() {
  const params = new URLSearchParams(window.location.search);
  const cityId = Number(params.get("cityId")) || 1;
  const token = params.get("token") || import.meta.env.VITE_OBS_SECRET || "obs-default-secret";
  const { data: ads } = trpc.broadcast.getObsPlaylist.useQuery({ cityId, token });
  const [idx, setIdx] = useState(0);
  const current = ads?.[idx];

  if (!current) return <div className="bg-black h-screen" />;

  return (
    <div className="bg-black h-screen">
      <video src={current.mediaUrl} autoPlay muted className="w-full h-full object-cover" onEnded={() => setIdx(i => (i+1)%ads.length)} />
    </div>
  );
}
