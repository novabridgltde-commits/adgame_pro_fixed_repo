/**
 * BLOC 6 — Partner Player (Lecteur Pub Autonome) — V21 patch
 *
 * Lecteur publicitaire autonome pour les partenaires
 * - Modes : LOCAL (city-specific) ou GLOBAL (all ads)
 * - Contrôle : ON/OFF toggle
 * - Intégration : Iframe-ready
 * - Tracking : start / mid / complete → POST /api/tracking/event
 * - Auto-refresh playlist toutes les 30s
 */

import React, { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Play, Pause, Volume2, VolumeX, Settings, Copy, Check } from "lucide-react";

interface PartnerPlayerProps {
  cityId?: number;
  mode?: "LOCAL" | "GLOBAL";
  autoplay?: boolean;
  isEmbedded?: boolean;
}

// Tracking léger vers /api/tracking/event
function trackEvent(
  adId: number,
  type: "start" | "mid" | "complete",
  cityId?: number
) {
  const sessionToken = `player-${adId}-${type}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}`;
  fetch("/api/tracking/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ adId, type, cityId, sessionToken }),
  }).catch((e) => console.warn("[PartnerPlayer] tracking error:", e));
}

export function PartnerPlayer({
  cityId = 1,
  mode = "LOCAL",
  autoplay = true,
  isEmbedded = false,
}: PartnerPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(autoplay);
  const [currentAdIndex, setCurrentAdIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [currentMode, setCurrentMode] = useState<"LOCAL" | "GLOBAL">(mode);

  // Récupérer la playlist selon le mode
  const { data: localPlaylist, refetch: refetchLocal } =
    trpc.broadcast.buildSmartPlaylist.useQuery(
      { cityId, maxSize: 50 },
      { enabled: isPlaying && currentMode === "LOCAL" }
    );

  const { data: globalPlaylist, refetch: refetchGlobal } =
    trpc.broadcast.buildSmartPlaylist.useQuery(
      { cityId: 1, maxSize: 50 },
      { enabled: isPlaying && currentMode === "GLOBAL" }
    );

  const playlist = currentMode === "LOCAL" ? localPlaylist : globalPlaylist;
  const currentAd = playlist?.[currentAdIndex];

  // Auto-refresh playlist toutes les 30 secondes
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      if (currentMode === "LOCAL") refetchLocal();
      else refetchGlobal();
    }, 30000);
    return () => clearInterval(interval);
  }, [isPlaying, currentMode, refetchLocal, refetchGlobal]);

  // Gestion de la rotation automatique
  useEffect(() => {
    if (!isPlaying || !currentAd) return;
    const duration = (currentAd.ad?.duration || 15) * 1000;
    const timer = setTimeout(() => {
      setCurrentAdIndex((prev) => (prev + 1) % (playlist?.length || 1));
    }, duration);
    return () => clearTimeout(timer);
  }, [isPlaying, currentAdIndex, currentAd, playlist?.length]);

  // Tracking : start, mid, complete sur chaque pub
  const trackingTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    trackingTimersRef.current.forEach(clearTimeout);
    trackingTimersRef.current = [];

    if (!currentAd || !isPlaying) return;

    const adId = (currentAd.ad?.id ?? (currentAd as { id?: number }).id) as number;
    if (!adId) return;

    const duration = (currentAd.ad?.duration || 15) * 1000;

    trackEvent(adId, "start", cityId);

    const midTimer = setTimeout(() => {
      trackEvent(adId, "mid", cityId);
    }, duration / 2);

    const endTimer = setTimeout(() => {
      trackEvent(adId, "complete", cityId);
    }, duration);

    trackingTimersRef.current = [midTimer, endTimer];

    return () => {
      trackingTimersRef.current.forEach(clearTimeout);
      trackingTimersRef.current = [];
    };
  }, [currentAd, isPlaying, cityId]);

  // Générer le code iframe
  const iframeCode = `<iframe src="${window.location.origin}/player?city=${cityId}&mode=${currentMode}" width="100%" height="600" frameborder="0" allow="autoplay"></iframe>`;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(iframeCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div
      className={`flex flex-col gap-4 ${
        isEmbedded ? "w-full h-screen" : "w-full max-w-2xl"
      }`}
    >
      {/* Lecteur Principal */}
      <div className="relative bg-black rounded-lg overflow-hidden aspect-video flex items-center justify-center">
        {currentAd ? (
          <video
            key={currentAd.id}
            src={currentAd.ad?.mediaUrl}
            autoPlay={isPlaying}
            muted={isMuted}
            className="w-full h-full object-cover"
            onEnded={() =>
              setCurrentAdIndex(
                (prev) => (prev + 1) % (playlist?.length || 1)
              )
            }
          />
        ) : (
          <div className="text-white text-center">
            <p className="text-lg font-semibold">Aucune publicité disponible</p>
            <p className="text-sm text-gray-400">Mode: {currentMode}</p>
          </div>
        )}

        {/* Contrôles Overlay */}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black to-transparent p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className="bg-white/20 hover:bg-white/30 text-white p-2 rounded-full transition"
            >
              {isPlaying ? <Pause size={20} /> : <Play size={20} />}
            </button>
            <button
              onClick={() => setIsMuted(!isMuted)}
              className="bg-white/20 hover:bg-white/30 text-white p-2 rounded-full transition"
            >
              {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
            </button>
          </div>

          {!isEmbedded && (
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="bg-white/20 hover:bg-white/30 text-white p-2 rounded-full transition"
            >
              <Settings size={20} />
            </button>
          )}
        </div>

        {/* Indicateur Playlist */}
        {playlist && (
          <div className="absolute top-4 right-4 bg-black/50 text-white px-3 py-1 rounded-full text-sm">
            {currentAdIndex + 1} / {playlist.length}
          </div>
        )}
      </div>

      {/* Panneau Contrôles (Hors Embed) */}
      {!isEmbedded && (
        <div className="bg-gray-50 rounded-lg p-4 space-y-4">
          {/* Mode Sélection */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Mode de Diffusion
            </label>
            <div className="flex gap-2">
              {(["LOCAL", "GLOBAL"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setCurrentMode(m)}
                  className={`px-4 py-2 rounded-lg font-medium transition ${
                    currentMode === m
                      ? "bg-blue-600 text-white"
                      : "bg-white border border-gray-300 text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  {m === "LOCAL" ? `📍 Local (Ville ${cityId})` : "🌍 Global"}
                </button>
              ))}
            </div>
          </div>

          {/* Générateur Iframe */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Code d'Intégration
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={iframeCode}
                readOnly
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg bg-white text-sm font-mono text-gray-600"
              />
              <button
                onClick={handleCopyCode}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition flex items-center gap-2"
              >
                {copiedCode ? <Check size={18} /> : <Copy size={18} />}
                {copiedCode ? "Copié" : "Copier"}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Collez ce code sur votre site pour intégrer le lecteur publicitaire.
            </p>
          </div>

          {/* Infos Pub Actuelle */}
          {currentAd && (
            <div className="bg-white border border-gray-300 rounded-lg p-3">
              <p className="text-sm font-semibold text-gray-700">
                Publicité Actuelle
              </p>
              <p className="text-xs text-gray-600">{currentAd.ad?.title}</p>
              <p className="text-xs text-gray-500">
                Durée: {currentAd.ad?.duration}s
              </p>
            </div>
          )}
        </div>
      )}

      {/* Panneau Minimal pour Embed */}
      {isEmbedded && (
        <div className="absolute top-4 left-4 bg-black/50 text-white px-3 py-1 rounded-lg text-xs">
          {currentMode === "LOCAL" ? `📍 Ville ${cityId}` : "🌍 Global"}
        </div>
      )}
    </div>
  );
}

export default PartnerPlayer;
