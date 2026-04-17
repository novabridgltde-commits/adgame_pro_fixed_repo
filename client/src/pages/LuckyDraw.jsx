import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { trpc } from "@/lib/trpc";
import { getGameQrUrl } from "@/lib/qrcode";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import { useRoute, useLocation } from "wouter";
import { Gamepad2, Trophy, Clock, Users, CheckCircle2, Loader2, QrCode, Crown } from "lucide-react";

export default function LuckyDraw() {
  const [, params] = useRoute("/lucky-draw/:gameId");
  const gameId = params?.gameId ? Number(params.gameId) : undefined;
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const [form, setForm] = useState({ name: user?.name ?? "", email: user?.email ?? "", phone: "", acceptOffers: true, acceptTerms: false });
  const [submitted, setSubmitted] = useState(false);
  const [participationNum, setParticipationNum] = useState("");

  const utils = trpc.useUtils();

  const { data: game, isLoading: loadingGame } = trpc.games.getById.useQuery({ id: gameId }, { enabled: !!gameId });
  const { data: luckyDrawResult, isLoading: loadingResult } = trpc.games.getLuckyDrawResult.useQuery({ gameId: gameId }, { enabled: !!gameId && game?.type === "lucky_draw" });

  const participateMutation = trpc.games.participate.useMutation({
    onSuccess: (data) => {
      setParticipationNum(data?.participationNumber ?? "ADG-????");
      setSubmitted(true);
      utils.games.getById.invalidate({ id: gameId });
    },
    onError: (e) => toast.error(e.message ?? "Erreur lors de la participation"),
  });

  const triggerLuckyDrawMutation = trpc.games.triggerLuckyDraw.useMutation({
    onSuccess: () => {
      toast.success("Tirage au sort effectué !");
      utils.games.getLuckyDrawResult.invalidate({ gameId });
      utils.games.getById.invalidate({ id: gameId });
    },
    onError: (e) => toast.error(e.message ?? "Erreur lors du tirage au sort"),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return toast.error("Remplissez les champs obligatoires");
    if (!form.acceptTerms) return toast.error("Acceptez les conditions du jeu");
    if (!game) return toast.error("Aucun jeu sélectionné");
    participateMutation.mutate({ gameId: game.id, name: form.name, email: form.email, phone: form.phone || undefined });
  };

  const handleTriggerDraw = () => {
    if (!gameId) return toast.error("ID du jeu manquant.");
    if (!confirm("Êtes-vous sûr de vouloir déclencher le tirage au sort ? Cette action est irréversible.")) return;
    triggerLuckyDrawMutation.mutate({ gameId });
  };

  const daysLeft = game?.endDate
    ? Math.max(0, Math.ceil((new Date(game.endDate).getTime() - Date.now()) / 86400000))
    : null;

  if (loadingGame || loadingResult) {
    return (
      <DashboardLayout>
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-gray-400 dark:text-gray-500" />
        </div>
      </DashboardLayout>
    );
  }

  if (!game) {
    return (
      <DashboardLayout>
        <div className="max-w-2xl mx-auto text-center py-12">
          <Gamepad2 className="h-12 w-12 mx-auto mb-3 text-gray-200" />
          <p className="text-gray-400 dark:text-gray-500">Jeu introuvable ou inactif.</p>
        </div>
      </DashboardLayout>
    );
  }

  const isPartnerOrAdmin = user?.role === "partner" || user?.role === "admin";
  const isDrawTriggered = !!luckyDrawResult;

  if (submitted) {
    return (
      <DashboardLayout>
        <div className="max-w-sm mx-auto text-center space-y-5 pt-6 animate-scale-in">
          <div className="text-6xl animate-bounce">🎰</div>
          <div className="glass-pink rounded-3xl p-7 space-y-5">
            <div className="w-16 h-16 rounded-2xl btn-grad flex items-center justify-center mx-auto glow-pink">
              <CheckCircle2 className="h-8 w-8 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-black grad-pink-violet" style={{fontFamily:"'Syne',sans-serif"}}>
                Inscrit au tirage !
              </h2>
              <p className="text-sm text-muted-foreground mt-1">Bonne chance 🍀</p>
            </div>

            <div className="glass rounded-2xl p-4 text-left space-y-3 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground text-xs">N° ticket</span>
                <span className="font-mono font-black text-[#FF2D6B] text-glow-pink">#{participationNum}</span>
              </div>
              <div className="h-px bg-white/[.06]" />
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground text-xs">Jeu</span>
                <span className="font-semibold text-[#f0f0f8] text-xs truncate ml-4 max-w-[160px]">{game.title}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground text-xs">Tirage</span>
                <span className="font-semibold text-[#00F5FF] text-xs">
                  {game.endDate ? new Date(game.endDate).toLocaleDateString("fr-FR") : "À venir"}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-muted-foreground">Les gagnants reçoivent un email 📩</p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setLocation("/history")}>
              Mes participations
            </Button>
            <Button className="flex-1" onClick={() => { setSubmitted(false); }}>
              Autre tirage
            </Button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto space-y-5">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Gamepad2 className="h-6 w-6 text-yellow-600" /> Tirages au sort
        </h1>

        <Card>
          <div className="bg-gradient-to-r from-yellow-600 to-orange-600 rounded-t-xl p-5 text-white">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Badge className="bg-white/20 text-white border-white/30 text-xs mb-2">
                  🎰 TIRAGE AU SORT
                </Badge>
                <h2 className="text-xl font-bold">{game.title}</h2>
                <p className="text-yellow-100 text-sm mt-1">{game.description}</p>
              </div>
              <div className="shrink-0 cursor-pointer" title="QR Code du jeu">
                <img
                  src={getGameQrUrl(game.id)}
                  alt="QR Code"
                  className="w-14 h-14 rounded-lg bg-white p-1"
                  loading="lazy"
                />
              </div>
            </div>
            <div className="flex items-center gap-4 mt-3 text-sm text-yellow-100">
              <span className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5" />
                {Number(game.totalParticipations ?? 0).toLocaleString()} participants
              </span>
              {daysLeft !== null && (
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {daysLeft === 0 ? "Dernier jour !" : `${daysLeft} jour(s) restants`}
                </span>
              )}
            </div>
            <div className="mt-3 bg-white/20 rounded-full h-1.5">
              <div className="bg-white h-1.5 rounded-full transition-all"
                style={{ width: `${Math.min(100, ((game.totalParticipations ?? 0) / (game.maxParticipations ?? 1)) * 100)}%` }} />
            </div>
          </div>

          <CardContent className="pt-4 space-y-4">
            {isDrawTriggered ? (
              <div className="space-y-4">
                <h3 className="text-lg font-bold flex items-center gap-2 text-green-500">
                  <Crown className="h-5 w-5" /> Gagnant(s) du tirage au sort
                </h3>
                {(luckyDrawResult?.winnersJson || []).map((winner, index) => (
                  <div key={index} className="flex items-center gap-3 p-3 rounded-lg bg-green-500/10 border border-green-500/20">
                    <div className="h-9 w-9 rounded-full bg-green-500 flex items-center justify-center text-white font-bold">
                      {winner.name?.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-medium">{winner.name}</p>
                      <p className="text-sm text-muted-foreground">{winner.email}</p>
                    </div>
                  </div>
                ))}
                {(!luckyDrawResult?.winnersJson || luckyDrawResult?.winnersJson.length === 0) && (
                  <p className="text-muted-foreground">Aucun gagnant pour ce tirage.</p>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3 pt-3 border-t">
                <p className="text-sm font-semibold">Vos informations</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Nom complet *</Label>
                    <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Ahmed Ben Salem" className="mt-1 h-9" />
                  </div>
                  <div>
                    <Label className="text-xs">Email *</Label>
                    <Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="votre@email.com" className="mt-1 h-9" />
                  </div>
                </div>
                <div>
                  <Label className="text-xs">Téléphone (optionnel)</Label>
                  <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="+216 99 000 000" className="mt-1 h-9" />
                </div>
                <div className="space-y-2 pt-1">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <Checkbox checked={form.acceptOffers} onCheckedChange={v => setForm(f => ({ ...f, acceptOffers: !!v }))} className="mt-0.5" />
                    <span className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">J'accepte de recevoir des offres des commerces partenaires AdGame</span>
                  </label>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <Checkbox checked={form.acceptTerms} onCheckedChange={v => setForm(f => ({ ...f, acceptTerms: !!v }))} className="mt-0.5" />
                    <span className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">J'ai lu et j'accepte les <span className="text-blue-600 underline">conditions du jeu</span> *</span>
                  </label>
                </div>
                <Button
                  type="submit"
                  className="w-full bg-yellow-600 hover:bg-yellow-700 h-10 font-semibold gap-2"
                  disabled={participateMutation.isPending}
                >
                  {participateMutation.isPending
                    ? <><Loader2 className="h-4 w-4 animate-spin" /> Enregistrement...</>
                    : <><Gamepad2 className="h-4 w-4" /> Participer au tirage</>}
                </Button>
              </form>
            )}

            {isPartnerOrAdmin && !isDrawTriggered && game.status !== "ended" && (
              <div className="pt-4 border-t mt-4">
                <Button
                  onClick={handleTriggerDraw}
                  disabled={triggerLuckyDrawMutation.isPending}
                  className="w-full bg-red-600 hover:bg-red-700 h-10 font-semibold gap-2"
                >
                  {triggerLuckyDrawMutation.isPending
                    ? <><Loader2 className="h-4 w-4 animate-spin" /> Déclenchement...</>
                    : <><Trophy className="h-4 w-4" /> Déclencher le tirage au sort</>}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
