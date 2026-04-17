/**
 * MiniPlayer — Lecteur publicitaire discret avec tracking TypeScript complet
 * BLOC 1 — Extension sans casser l'existant
 */
import React, { useState, useEffect, useRef, useCallback } from "react";
import { trpc } from "../lib/trpc";
import { Card, CardContent } from "./ui/card";
import { Coins, X, Volume2, VolumeX, Eye } from "lucide-react";
import { toast } from "sonner";

// ─── Types stricts (no any) ────────────────────────────────────────────────
interface MiniPlayerTrackingCallbacks {
  onStart:      () => void;
  on50Percent:  () => void;
  onComplete:   (pointsEarned: number) => void;
}

interface AdDeliveryWithAd {
  id: number;
  adId: number;
  cityId: number;
  impressions: number;
  weight: number;
  boost: number;
  disabled: boolean;
  ad: {
    id: number;
    title: string;
    mediaUrl: string;
    duration: number;
    totalPrice: number;
  };
}

function genWatchToken(): string {
  return `mini-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 8)}`;
}

// ─── Hook de tracking interne ──────────────────────────────────────────────
function useMiniPlayerTracking(
  requiredSec: number,
  callbacks: MiniPlayerTrackingCallbacks,
) {
  const elapsedRef     = useRef<number>(0);
  const timerRef       = useRef<ReturnType<typeof setInterval> | null>(null);
  const fired50Ref     = useRef<boolean>(false);
  const firedDoneRef   = useRef<boolean>(false);
  const pausedRef      = useRef<boolean>(false);

  const reset = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    elapsedRef.current   = 0;
    fired50Ref.current   = false;
    firedDoneRef.current = false;
  }, []);

  const start = useCallback(() => {
    if (timerRef.current) return;
    callbacks.onStart();
    timerRef.current = setInterval(() => {
      if (pausedRef.current) return;
      elapsedRef.current += 1;
      const pct = (elapsedRef.current / Math.max(1, requiredSec)) * 100;
      if (!fired50Ref.current && pct >= 50) {
        fired50Ref.current = true;
        callbacks.on50Percent();
      }
      if (!firedDoneRef.current && elapsedRef.current >= requiredSec) {
        firedDoneRef.current = true;
        if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
        const pts = requiredSec >= 30 ? 15 : 8;
        callbacks.onComplete(pts);
      }
    }, 1000);
  }, [requiredSec, callbacks]);

  const stop = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  }, []);

  useEffect(() => {
    const onVisibility = () => { pausedRef.current = document.hidden; };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  return { start, stop, reset, elapsedRef };
}

// ─── Composant principal ───────────────────────────────────────────────────
export function MiniPlayer() {
  const { data: playlists } = trpc.broadcast.getActivePlaylist.useQuery({ cityId: 1 });
  const recordWatch = trpc.wallet.recordAdWatch.useMutation({
    onSuccess: (data: { pointsEarned: number }) => {
      toast.success(`+${data.pointsEarned} AdCoins crédités !`, {
        icon: "🪙",
        duration: 2500,
      });
      setEarnedCoins((prev) => prev + data.pointsEarned);
    },
    onError: (e: { message?: string }) => {
      if (!e.message?.includes("déjà été crédité")) {
        console.warn("[MiniPlayer] recordAdWatch error:", e.message);
      }
    },
  });

  const [idx,          setIdx]          = useState<number>(0);
  const [muted,        setMuted]        = useState<boolean>(true);
  const [dismissed,    setDismissed]    = useState<boolean>(false);
  const [phase,        setPhase]        = useState<"idle" | "playing" | "done">("idle");
  const [elapsed,      setElapsed]      = useState<number>(0);
  const [earnedCoins,  setEarnedCoins]  = useState<number>(0);
  const [watchToken,   setWatchToken]   = useState<string>(() => genWatchToken());
  const videoRef = useRef<HTMLVideoElement>(null);

  // Correction : playlists est un AdDeliveryWithAd[]
  const currentDelivery = Array.isArray(playlists) ? playlists[idx] : undefined;
  const currentAd = currentDelivery?.ad;
  
  const requiredSec = currentAd?.duration ?? 15;
  const pct = Math.min(100, Math.round((elapsed / Math.max(1, requiredSec)) * 100));

  const callbacksRef = useRef<MiniPlayerTrackingCallbacks>({
    onStart:     () => {},
    on50Percent: () => {},
    onComplete:  () => {},
  });

  useEffect(() => {
    callbacksRef.current = {
      onStart: () => {
        setPhase("playing");
        console.info("[MiniPlayer] onStart — adId:", currentAd?.id);
      },
      on50Percent: () => {
        console.info("[MiniPlayer] on50Percent — adId:", currentAd?.id);
      },
      onComplete: (pts: number) => {
        setPhase("done");
        console.info("[MiniPlayer] onComplete — adId:", currentAd?.id, "pts:", pts);
        recordWatch.mutate({
          adId:        currentAd?.id,
          watchToken,
          watchedSec:  requiredSec,
          requiredSec,
        });
      },
    };
  }, [currentAd?.id, watchToken, requiredSec, recordWatch]);

  const stableCallbacks: MiniPlayerTrackingCallbacks = {
    onStart:     () => callbacksRef.current.onStart(),
    on50Percent: () => callbacksRef.current.on50Percent(),
    onComplete:  (pts: number) => callbacksRef.current.onComplete(pts),
  };

  const { start, stop, reset, elapsedRef } = useMiniPlayerTracking(requiredSec, stableCallbacks);

  useEffect(() => {
    const t = setInterval(() => { setElapsed(elapsedRef.current); }, 500);
    return () => clearInterval(t);
  }, [elapsedRef]);

  const goNext = useCallback(() => {
    stop();
    reset();
    setPhase("idle");
    setElapsed(0);
    setWatchToken(genWatchToken());
    const listLength = Array.isArray(playlists) ? playlists.length : 1;
    setIdx((i) => (i + 1) % Math.max(1, listLength));
  }, [stop, reset, playlists]);

  if (!currentAd || dismissed) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50" style={{ width: 260 }}>
      <Card className="bg-[#0a0a14]/95 border-white/10 rounded-2xl overflow-hidden shadow-2xl">
        <div className="relative">
          <video
            ref={videoRef}
            src={currentAd.mediaUrl}
            autoPlay
            muted={muted}
            playsInline
            className="w-full aspect-video object-cover"
            onPlay={() => { if (phase === "idle") start(); }}
            onEnded={goNext}
          />
          <div className="absolute bottom-0 left-0 h-1 transition-all duration-500 bg-gradient-to-r from-[#FF2D6B] to-[#FFE033]" style={{ width: `${pct}%` }} />
          <button onClick={() => setMuted(!muted)} className="absolute top-2 left-2 w-6 h-6 rounded-full bg-black/60 flex items-center justify-center">
            {muted ? <VolumeX className="h-3 w-3 text-white" /> : <Volume2 className="h-3 w-3 text-white" />}
          </button>
          <button onClick={() => setDismissed(true)} className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/60 flex items-center justify-center">
            <X className="h-3 w-3 text-white" />
          </button>
        </div>
        <CardContent className="p-2">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold text-white truncate flex-1 mr-2">{currentAd.title}</p>
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[10px] font-bold text-[#FFE033] flex items-center gap-0.5">
                <Coins className="h-3 w-3" />
                +{requiredSec >= 30 ? 15 : 8}
              </span>
            </div>
          </div>
          <div className="flex items-center justify-between mt-1">
            <span className="text-[9px] text-gray-400">{phase === "done" ? "✅ Complété" : `${elapsed}s / ${requiredSec}s`}</span>
            {earnedCoins > 0 && <span className="text-[9px] font-bold text-[#FFE033]">+{earnedCoins} 🪙</span>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default MiniPlayer;
