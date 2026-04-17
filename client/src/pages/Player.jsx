/**
 * BLOC 6 — Player Page (Lecteur Public)
 * 
 * Page publique pour l'intégration via iframe
 * - Récupère cityId et mode depuis les query params
 * - Affiche le lecteur en mode "embedded" (sans contrôles)
 * - Optimisé pour les écrans publicitaires
 */

import React, { useEffect } from "react";
import { PartnerPlayer } from "@/components/PartnerPlayer";

export function Player() {
  const params = new URLSearchParams(window.location.search);
  const cityId = parseInt(params.get("city") || "1", 10);
  const mode = params.get("mode") || "LOCAL";

  // Masquer les contrôles du navigateur en mode fullscreen
  useEffect(() => {
    document.body.style.margin = "0";
    document.body.style.padding = "0";
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      document.body.style.margin = "";
      document.body.style.padding = "";
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    };
  }, []);

  return (
    <div className="w-screen h-screen bg-black">
      <PartnerPlayer
        cityId={cityId}
        mode={mode}
        autoplay={true}
        isEmbedded={true}
      />
    </div>
  );
}
