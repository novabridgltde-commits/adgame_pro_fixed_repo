import React, { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { UserQuickNav } from "@/components/UserQuickNav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { useLocation } from "wouter";
import {
  Gamepad2, Tag, MapPin, Trophy, Clock, Loader2, QrCode,
  Star, ChevronRight, Zap, TrendingUp, Users, Flame, Coins, Ticket, History
} from "lucide-react";
import { AdVideoPlayer } from "@/components/AdVideoPlayer";
import { toast } from "sonner";

const STATUS_COLORS = {
  active:   "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  pending:  "bg-amber-500/20 text-amber-400 border-amber-500/30",
  ended:    "bg-[#5a5a7a]/20 text-[#6b6b8a] border-[#5a5a7a]/20",
  rejected: "bg-red-500/20 text-red-400 border-red-500/30",
};
const STATUS_LABELS = {
  active: "Actif", pending: "En attente", ended: "Terminé", rejected: "Refusé",
};
const GAME_TYPE_LABELS = {
  wheel: "Roue", quiz: "Quiz", scratch: "Scratch", lucky_draw: "Tirage",
  memory: "Memory", vote: "Vote", photo: "Photo", qr_code: "QR Code",
};
const GAME_TYPE_COLORS = {
  wheel: "text-[#FF2D6B]", quiz: "text-[#8B5CF6]", scratch: "text-[#00F5FF]",
  lucky_draw: "text-[#FFE033]", memory: "text-emerald-400", vote: "text-orange-400",
};

function FlashDealCard({ deal, onClaim, isClaiming }) {
  const [timeLeft, setTimeLeft] = useState("");

  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      const expires = new Date(deal.expiresAt);
      const diff = expires - now;
      if (diff <= 0) {
        setTimeLeft("Expiré");
        clearInterval(interval);
      } else {
        const mins = Math.floor(diff / 60000);
        const secs = Math.floor((diff % 60000) / 1000);
        setTimeLeft(`${mins}:${secs.toString().padStart(2, '0')}`);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [deal.expiresAt]);

  const progress = (deal.winnersCount / deal.maxWinners) * 100;
  const isUrgent = timeLeft.startsWith("0:") || timeLeft.startsWith("1:") || timeLeft.startsWith("2:") || timeLeft.startsWith("3:") || timeLeft.startsWith("4:");

  return (
    <Card className="overflow-hidden border-2 border-red-500/50 bg-gradient-to-br from-red-500/10 to-orange-500/10 backdrop-blur-md shadow-lg hover:shadow-red-500/20 transition-all animate-fade-up">
      <CardContent className="p-4 space-y-3">
        <div className="flex justify-between items-start">
          <div className="min-w-0">
            <h3 className="font-bold text-sm text-[#f2f2f7] truncate">{deal.partner.businessName}</h3>
            <p className="text-[10px] text-muted-foreground flex items-center gap-1 truncate">
              <MapPin className="w-3 h-3 text-red-500" /> {deal.partner.address}
            </p>
          </div>
          <div className={`px-2 py-0.5 rounded-lg font-mono font-bold text-[11px] ${isUrgent ? 'bg-red-600 text-white animate-pulse' : 'bg-red-500/20 text-red-400 border border-red-500/30'}`}>
            {timeLeft}
          </div>
        </div>

        <div className="text-center py-1">
          <div className="text-2xl font-black text-red-500">
            {deal.discount}{deal.type === "percentage" ? "%" : " DT"}
          </div>
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{deal.title}</p>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[10px] font-bold text-red-400">
            <span>Gagnants</span>
            <span>{deal.winnersCount} / {deal.maxWinners}</span>
          </div>
          <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
            <div 
              className="h-full bg-red-500 transition-all duration-500" 
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <Button 
          onClick={onClaim}
          disabled={isClaiming || deal.winnersCount >= deal.maxWinners}
          size="sm"
          className="w-full bg-red-600 hover:bg-red-700 text-white font-bold h-9 rounded-xl shadow-md transform active:scale-95 transition-transform"
        >
          <Zap className="w-3.5 h-3.5 mr-1.5 fill-current" />
          RÉCLAMER
        </Button>
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  const { data: games, isLoading: loadingGames } = trpc.games.listActive.useQuery({ limit: 4 });
  const { data: wallet } = trpc.wallet.getMyWallet.useQuery();
  const { data: offers } = trpc.offers.list.useQuery();
  const { data: partners } = trpc.partners.list.useQuery({ lat: 36.819, lng: 10.165 });
  
  const { data: flashDeals, refetch: refetchFlash } = trpc.offers.listActiveFlashDeals.useQuery(undefined, {
    refetchInterval: 30000,
  });

  const claimFlashMutation = trpc.offers.claimFlashDeal.useMutation({
    onSuccess: (data) => {
      toast.success(`⚡ Flash Deal réclamé ! Code: ${data.promoCode}`);
      refetchFlash();
    },
    onError: (err) => {
      toast.error(err.message || "Erreur lors de la réclamation");
    }
  });

  const activeGames = games?.items ?? [];
  const nearbyPartners = (Array.isArray(partners) ? partners : []).slice(0, 3);

  return (
    <DashboardLayout>
      <div className="space-y-5 max-w-2xl mx-auto animate-fade-up">
        <UserQuickNav />

        {/* ⚡ Flash Deals Section */}
        {flashDeals && flashDeals.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base flex items-center gap-2" style={{ fontFamily: "'Syne', sans-serif" }}>
                <Zap className="h-4 w-4 text-red-500 fill-current animate-pulse" />
                Flash Deals Actifs
              </h2>
              <Badge variant="destructive" className="text-[10px] h-5 animate-bounce">URGENT</Badge>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {flashDeals.map((deal) => (
                <FlashDealCard 
                  key={deal.id} 
                  deal={deal} 
                  onClaim={() => claimFlashMutation.mutate({ offerId: deal.id })}
                  isClaiming={claimFlashMutation.isLoading}
                />
              ))}
            </div>
          </section>
        )}

        {/* Hero greeting */}
        <div className="relative rounded-2xl overflow-hidden p-5"
          style={{ background: "linear-gradient(135deg, rgba(255,45,107,.15) 0%, rgba(139,92,246,.15) 100%)", border: "1px solid rgba(255,45,107,.2)" }}>
          <div className="absolute -top-8 -right-8 w-32 h-32 rounded-full opacity-30"
            style={{ background: "radial-gradient(circle, #FF2D6B 0%, transparent 70%)", filter: "blur(20px)", pointerEvents: "none" }} />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-black" style={{ fontFamily: "'Syne', sans-serif" }}>
                Salut, {user?.name?.split(" ")[0] || "Joueur"} 👋
              </h1>
              <p className="text-sm text-muted-foreground mt-0.5 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#FF2D6B]" />
                Tunis Centre · Bienvenue sur AdGame
              </p>
            </div>
            <button onClick={() => setLocation("/qr-scan")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass text-sm font-medium shrink-0 hover:bg-white/[.1] transition-all"
              style={{ border: "1px solid rgba(255,255,255,.1)" }}>
              <QrCode className="h-4 w-4 text-[#FF2D6B]" />
              <span className="text-[#f2f2f7]">Scanner</span>
            </button>
          </div>

          {/* Lecteur publicitaire */}
          <div className="mt-4">
            <AdVideoPlayer
              autoPlay
              className="w-full"
              onTrackingEvent={(evt) => {
                console.info("[AdGame]", evt);
              }}
            />
          </div>
        </div>

        {/* Wallet summary (Quick Stats) */}
        <div className="grid grid-cols-3 gap-3">
          <div className="glass rounded-2xl p-3 text-center border border-white/5">
             <p className="text-[10px] text-muted-foreground uppercase font-bold">AdCoins</p>
             <p className="text-lg font-black text-[#FF2D6B]">{wallet?.adCoins ?? 0}</p>
          </div>
          <div className="glass rounded-2xl p-3 text-center border border-white/5">
             <p className="text-[10px] text-muted-foreground uppercase font-bold">Gains</p>
             <p className="text-lg font-black text-[#8B5CF6]">{wallet?.totalEarned ?? 0}</p>
          </div>
          <div className="glass rounded-2xl p-3 text-center border border-white/5">
             <p className="text-[10px] text-muted-foreground uppercase font-bold">Série</p>
             <p className="text-lg font-black text-orange-400">{wallet?.streak ?? 0}j</p>
          </div>
        </div>

        {/* Jeux actifs */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-base flex items-center gap-2" style={{ fontFamily: "'Syne', sans-serif" }}>
              <Flame className="h-4 w-4 text-[#FF2D6B]" />
              Jeux du moment
            </h2>
            <button onClick={() => setLocation("/partners")} className="text-xs text-[#FF2D6B] flex items-center gap-0.5 hover:text-[#ff5c8a] transition-colors font-medium">
              Voir tout <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {loadingGames ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-[#FF2D6B]" />
            </div>
          ) : activeGames.length === 0 ? (
            <div className="glass rounded-2xl p-8 text-center" style={{ border: "1px solid rgba(255,255,255,.07)" }}>
              <Gamepad2 className="h-10 w-10 text-[#5a5a7a] mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">Aucun jeu disponible pour l'instant</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {activeGames.slice(0, 4).map((game, i) => (
                <div key={game.id}
                  className="glass rounded-2xl p-4 card-hover cursor-pointer transition-all"
                  style={{ border: "1px solid rgba(255,255,255,.07)" }}
                  onClick={() => setLocation(`/wheel/${game.id}`)}>
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: "rgba(255,45,107,.15)" }}>
                      <Gamepad2 className={`h-5 w-5 ${GAME_TYPE_COLORS[game.type] ?? "text-[#FF2D6B]"}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold text-sm text-[#f2f2f7] leading-tight truncate">{game.title}</h3>
                        <span className={`inline-block text-[10px] px-2 py-0.5 rounded-full border font-medium shrink-0 ${STATUS_COLORS[game.status] ?? STATUS_COLORS.pending}`}>
                          {STATUS_LABELS[game.status] ?? game.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 mt-1.5">
                        <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                          <Gamepad2 className="h-3 w-3" />
                          {GAME_TYPE_LABELS[game.type] ?? game.type}
                        </span>
                        <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          {game.totalParticipations ?? 0} joueurs
                        </span>
                        <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {game.endDate ? new Date(game.endDate).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" }) : "—"}
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#5a5a7a] shrink-0 mt-1" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Partenaires proches */}
        {nearbyPartners.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-base flex items-center gap-2" style={{ fontFamily: "'Syne', sans-serif" }}>
                <MapPin className="h-4 w-4 text-[#8B5CF6]" />
                Proches de vous
              </h2>
              <button onClick={() => setLocation("/partners")} className="text-xs text-[#FF2D6B] flex items-center gap-0.5 hover:text-[#ff5c8a] transition-colors font-medium">
                Carte <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-2.5">
              {nearbyPartners.map((p) => (
                <div key={p.id}
                  className="glass rounded-xl p-3.5 flex items-center gap-3 cursor-pointer hover:bg-white/[.05] transition-all card-hover"
                  style={{ border: "1px solid rgba(255,255,255,.07)" }}
                  onClick={() => setLocation(`/partner/${p.userId}`)}>
                  <div className="w-9 h-9 rounded-xl bg-[#8B5CF6]/20 flex items-center justify-center shrink-0">
                    <Star className="h-4 w-4 text-[#8B5CF6]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#f2f2f7] truncate">{p.user?.name ?? p.businessName}</p>
                    <p className="text-[11px] text-muted-foreground">{p.businessType ?? "Partenaire"}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <ChevronRight className="h-4 w-4 text-[#5a5a7a]" />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Quick actions */}
        <section>
          <h2 className="font-bold text-base mb-3" style={{ fontFamily: "'Syne', sans-serif" }}>Accès rapide</h2>
          <div className="grid grid-cols-2 gap-3">
            {[
              { icon: Gamepad2,   label: "Mes jeux",      path: "/partners",      color: "from-[#FF2D6B]/20 to-[#8B5CF6]/10", iconColor: "text-[#FF2D6B]" },
              { icon: Ticket,        label: "Promotions",    path: "/promotions", color: "from-[#8B5CF6]/20 to-[#00F5FF]/10",  iconColor: "text-[#8B5CF6]" },
              { icon: MapPin,     label: "Carte",         path: "/partners",   color: "from-emerald-500/20 to-teal-500/10", iconColor: "text-emerald-400" },
              { icon: History, label: "Historique",    path: "/history",    color: "from-amber-500/20 to-yellow-500/10", iconColor: "text-amber-400" },
            ].map(({ icon: Icon, label, path, color, iconColor }) => (
              <button key={path} onClick={() => setLocation(path)}
                className={`bg-gradient-to-br ${color} rounded-2xl p-4 text-left transition-all card-hover`}
                style={{ border: "1px solid rgba(255,255,255,.07)" }}>
                <Icon className={`h-6 w-6 ${iconColor} mb-2.5`} />
                <p className="text-sm font-semibold text-[#f2f2f7]" style={{ fontFamily: "'Syne', sans-serif" }}>{label}</p>
              </button>
            ))}
          </div>
        </section>

      </div>
    </DashboardLayout>
  );
}
