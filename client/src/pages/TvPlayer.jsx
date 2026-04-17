/**
 * TvPlayer — Lecteur broadcast sécurisé pour affichage plein écran
 * Accès via /tv/:cityId?key=SECRET_KEY&serial=XXX&name=YYY
 * v3 : serial transmis à tous les appels authentifiés
 */
import { useEffect, useState, useRef } from "react";
import { useRoute } from "wouter";
import { trpc } from "@/lib/trpc";

export default function TvPlayer() {
  const [, params] = useRoute("/tv/:cityId");
  const cityId = params?.cityId ? Number(params.cityId) : undefined;

  const searchParams = new URLSearchParams(window.location.search);
  const secretKey  = searchParams.get("key");

  // Serial stable : URL param ou généré une fois et stocké dans sessionStorage
  const serialRef = useRef(
    searchParams.get("serial") ||
    sessionStorage.getItem("box_serial") ||
    (() => {
      const s = `BOX-${cityId}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
      sessionStorage.setItem("box_serial", s);
      return s;
    })()
  );
  const serial = serialRef.current;

  const [playlist,      setPlaylist]      = useState([]);
  const [currentIndex,  setCurrentIndex]  = useState(0);
  const [isPlaying,     setIsPlaying]     = useState(true);
  const [boxInfo,       setBoxInfo]       = useState(null);
  const [assignedFlux,  setAssignedFlux]  = useState(null);
  const [fluxLabel,     setFluxLabel]     = useState(null);

  const videoRef      = useRef(null);
  const timeoutRef    = useRef(null);
  const playbackIdRef = useRef(null);
  const playbackStart = useRef(null);

  // ── Mutations ──────────────────────────────────────────────────────────

  const boxLogin = trpc.boxes.login.useMutation({
    onSuccess: (data) => {
      setBoxInfo(data);
      if (data.assignedFluxUrl) {
        setAssignedFlux(data.assignedFluxUrl);
        setFluxLabel(data.fluxLabel || null);
      }
    },
  });

  const boxHeartbeat = trpc.boxes.heartbeat.useMutation({
    onSuccess: (data) => {
      if (data.assignedFluxUrl && data.assignedFluxUrl !== assignedFlux) {
        if (playbackIdRef.current) {
          stopPlaybackMut.mutate({ playbackId: playbackIdRef.current, boxId: boxInfo?.boxId, serial });
          playbackIdRef.current = null;
        }
        setAssignedFlux(data.assignedFluxUrl);
        setFluxLabel(data.fluxLabel || null);
      }
    },
  });

  const startPlaybackMut = trpc.analytics.startPlayback.useMutation({
    onSuccess: (data) => {
      playbackIdRef.current = data.playbackId;
      playbackStart.current = new Date();
    },
  });

  const stopPlaybackMut = trpc.analytics.stopPlayback.useMutation();

  // ── Login initial ──────────────────────────────────────────────────────

  useEffect(() => {
    const name = searchParams.get("name") || `Box ${cityId}`;
    boxLogin.mutate({
      serial,
      name,
      ipAddress: "auto",
      model: navigator.userAgent.split(")")[0] + ")",
    });
  }, []);

  // ── Heartbeat 60s avec serial ──────────────────────────────────────────

  useEffect(() => {
    if (!boxInfo?.boxId) return;
    const iv = setInterval(() => {
      boxHeartbeat.mutate({
        boxId:       boxInfo.boxId,
        serial,                          // ← auth obligatoire
        currentFlux: assignedFlux || "Playlist locale",
        durationSec: 60,
      });
    }, 60000);
    return () => clearInterval(iv);
  }, [boxInfo, assignedFlux]);

  // ── Tracking playback avec serial ─────────────────────────────────────

  useEffect(() => {
    if (!boxInfo?.boxId || !assignedFlux) return;
    if (playbackIdRef.current) {
      stopPlaybackMut.mutate({
        playbackId: playbackIdRef.current,
        boxId: boxInfo.boxId,
        serial,
      });
      playbackIdRef.current = null;
    }
    startPlaybackMut.mutate({
      boxId:        boxInfo.boxId,
      serial,                            // ← auth obligatoire
      contentUrl:   assignedFlux,
      contentLabel: fluxLabel || undefined,
      cityId:       cityId    || undefined,
    });
  }, [assignedFlux]);

  // ── Cleanup fermeture ─────────────────────────────────────────────────

  useEffect(() => {
    return () => {
      if (playbackIdRef.current && boxInfo?.boxId) {
        stopPlaybackMut.mutate({
          playbackId: playbackIdRef.current,
          boxId: boxInfo.boxId,
          serial,
        });
      }
    };
  }, []);

  // ── Playlist fallback ─────────────────────────────────────────────────

  const { data: playlistData, isLoading } = trpc.broadcast.getObsPlaylist.useQuery(
    { cityId: cityId ?? 0 },
    { enabled: !!cityId && !!secretKey && !assignedFlux }
  );

  useEffect(() => {
    if (playlistData?.items) setPlaylist(playlistData.items);
  }, [playlistData]);

  useEffect(() => {
    if (!isPlaying || playlist.length === 0 || assignedFlux) return;
    const dur = (playlist[currentIndex]?.ad?.duration || 10) * 1000;
    timeoutRef.current = setTimeout(() => setCurrentIndex(p => (p + 1) % playlist.length), dur);
    return () => clearTimeout(timeoutRef.current);
  }, [currentIndex, isPlaying, playlist, assignedFlux]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (assignedFlux) {
      video.src = assignedFlux;
      if (isPlaying) video.play().catch(() => {});
      if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: "UPDATE_VIDEOS", urls: [assignedFlux] });
      }
    } else if (playlist.length > 0) {
      const url = playlist[currentIndex]?.ad?.mediaUrl;
      if (url) { video.src = url; if (isPlaying) video.play().catch(() => {}); }
    }
  }, [currentIndex, playlist, isPlaying, assignedFlux]);

  // ── Affichage ─────────────────────────────────────────────────────────

  if (!cityId || !secretKey) {
    return (
      <div className="w-full h-screen flex items-center justify-center bg-black text-white">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Accès refusé</h1>
          <p className="text-gray-400">URL invalide ou clé secrète manquante</p>
        </div>
      </div>
    );
  }

  if (isLoading && !assignedFlux) {
    return (
      <div className="w-full h-screen flex items-center justify-center bg-black text-white">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-white mx-auto mb-4" />
          <p>Connexion au serveur AdGame...</p>
        </div>
      </div>
    );
  }

  if (playlist.length === 0 && !assignedFlux) {
    return (
      <div className="w-full h-screen flex items-center justify-center bg-black text-white">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">En attente de flux</h1>
          <p className="text-gray-400">Aucun flux assigné · playlist vide</p>
          {boxInfo && <p className="text-xs text-green-400 font-mono mt-2">📺 {boxInfo.name}</p>}
        </div>
      </div>
    );
  }

  const isDirectFlux = !!assignedFlux;
  const currentItem  = playlist[currentIndex];
  const toggleFullScreen = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    else document.exitFullscreen();
  };

  return (
    <div className="w-full h-screen bg-black flex flex-col overflow-hidden">
      <div className="flex-1 flex items-center justify-center relative bg-gradient-to-br from-gray-900 to-black">
        {(isDirectFlux || currentItem?.ad?.mediaUrl) ? (
          <video ref={videoRef} className="w-full h-full object-contain"
            autoPlay muted loop={isDirectFlux}
            onEnded={() => { if (!isDirectFlux) setCurrentIndex(p => (p + 1) % playlist.length); }}
          />
        ) : (
          <div className="text-center text-gray-400"><p className="text-lg">Média non disponible</p></div>
        )}

        <div className="absolute top-4 left-4 bg-black/70 px-4 py-2 rounded-lg">
          <p className="text-white text-sm font-semibold">
            {isDirectFlux ? (fluxLabel || "Flux Direct") : (currentItem?.ad?.title || "Publicité")}
          </p>
          {!isDirectFlux && <p className="text-gray-300 text-xs">{currentIndex + 1} / {playlist.length}</p>}
          {boxInfo && <p className="text-[10px] text-green-400 font-mono mt-1">📺 {boxInfo.name}</p>}
        </div>

        <div className="absolute top-4 right-4 flex items-center gap-2">
          {playbackIdRef.current && (
            <div className="flex items-center gap-1 bg-blue-600/80 px-2 py-1 rounded-full">
              <span className="w-1.5 h-1.5 bg-white rounded-full" />
              <span className="text-white text-[9px] font-bold">REC</span>
            </div>
          )}
          <div className="flex items-center gap-2 bg-red-600 px-3 py-1 rounded-full">
            <span className="w-2 h-2 bg-white rounded-full animate-pulse" />
            <span className="text-white text-xs font-bold">LIVE</span>
          </div>
        </div>

        {!isDirectFlux && playlist.length > 1 && (
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-gray-700">
            <div className="h-full bg-red-600 transition-all duration-300"
              style={{ width: `${((currentIndex + 1) / playlist.length) * 100}%` }} />
          </div>
        )}
      </div>

      <div className="bg-gray-900 px-4 py-3 flex items-center justify-between">
        <span className="text-gray-300 text-xs font-mono">{new Date().toLocaleTimeString("fr-FR")}</span>
        <div className="flex gap-2">
          <button onClick={() => setIsPlaying(p => !p)} className="px-4 py-1 bg-gray-700 hover:bg-gray-600 text-white text-xs rounded">
            {isPlaying ? "Pause" : "Lecture"}
          </button>
          <button onClick={toggleFullScreen} className="px-4 py-1 bg-blue-700 hover:bg-blue-600 text-white text-xs rounded">
            Plein Écran
          </button>
        </div>
      </div>
    </div>
  );
}
