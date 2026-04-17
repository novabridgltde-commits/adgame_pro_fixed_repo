import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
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
import { Gamepad2, Trophy, Clock, Users, CheckCircle2, Loader2 } from "lucide-react";

export default function ScratchCard() {
  const [, params] = useRoute("/scratch/:gameId");
  const gameId = params?.gameId ? Number(params.gameId) : undefined;
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const [form, setForm] = useState({ name: user?.name ?? "", email: user?.email ?? "", phone: "", acceptOffers: true, acceptTerms: false });
  const [submitted, setSubmitted] = useState(false);
  const [participationNum, setParticipationNum] = useState("");
  const [scratchRevealed, setScratchRevealed] = useState(false);

  const { data: games, isLoading: loadingGames } = trpc.games.listActive.useQuery({ limit: 10 });
  const { data: game } = trpc.games.getById.useQuery({ id: gameId }, { enabled: !!gameId });
  const gamesList = games?.items ?? [];
  const displayGame = game ?? gamesList.find(g => g.type === "scratch");

  const participateMutation = trpc.games.participate.useMutation({
    onSuccess: (data) => {
      setParticipationNum(data?.participationNumber ?? "ADG-????");
      setSubmitted(true);
    },
    onError: (e) => toast.error(e.message ?? "Erreur lors de la participation"),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return toast.error("Remplissez les champs obligatoires");
    if (!form.acceptTerms) return toast.error("Acceptez les conditions du jeu");
    if (!displayGame) return toast.error("Aucun jeu sélectionné");
    participateMutation.mutate({ gameId: displayGame.id, name: form.name, email: form.email, phone: form.phone || undefined });
  };

  const daysLeft = displayGame?.endDate
    ? Math.max(0, Math.ceil((new Date(displayGame.endDate).getTime() - Date.now()) / 86400000))
    : null;

  if (submitted) {
    return (
      <DashboardLayout>
        <div className="max-w-sm mx-auto text-center space-y-5 pt-6 animate-scale-in">
          <div className="text-6xl animate-bounce">🎟️</div>
          <div className="glass-pink rounded-3xl p-7 space-y-5">
            <div className="w-16 h-16 rounded-2xl btn-grad flex items-center justify-center mx-auto glow-pink">
              <CheckCircle2 className="h-8 w-8 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-black grad-pink-violet" style={{fontFamily:"'Syne',sans-serif"}}>
                Carte générée !
              </h2>
              <p className="text-sm text-muted-foreground mt-1">Grattez pour découvrir votre lot 🎁</p>
            </div>

            <div className="glass rounded-2xl p-4 text-left space-y-3 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground text-xs">N° carte</span>
                <span className="font-mono font-black text-[#FF2D6B] text-glow-pink">#{participationNum}</span>
              </div>
              <div className="h-px bg-white/[.06]" />
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground text-xs">Jeu</span>
                <span className="font-semibold text-[#f0f0f8] text-xs truncate ml-4 max-w-[160px]">{displayGame?.title}</span>
              </div>
            </div>

            <p className="text-[11px] text-muted-foreground">Vérifiez votre email pour les détails 📧</p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setLocation("/history")}>
              Mes participations
            </Button>
            <Button className="flex-1" onClick={() => { setSubmitted(false); setScratchRevealed(false); }}>
              Autre jeu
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
          <Gamepad2 className="h-6 w-6 text-purple-600" /> Cartes à gratter
        </h1>

        {loadingGames && (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-gray-400 dark:text-gray-500" />
          </div>
        )}

        {!loadingGames && !displayGame && (
          <Card>
            <CardContent className="py-12 text-center">
              <Gamepad2 className="h-12 w-12 mx-auto mb-3 text-gray-200" />
              <p className="text-gray-400 dark:text-gray-500">Aucune carte à gratter disponible pour le moment</p>
            </CardContent>
          </Card>
        )}

        {displayGame && (
          <Card>
            <div className="bg-gradient-to-r from-purple-600 to-pink-600 rounded-t-xl p-5 text-white">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Badge className="bg-white/20 text-white border-white/30 text-xs mb-2">
                    🎟️ CARTE À GRATTER
                  </Badge>
                  <h2 className="text-xl font-bold">{displayGame.title}</h2>
                  <p className="text-purple-100 text-sm mt-1">{displayGame.description}</p>
                </div>
                <div className="shrink-0 cursor-pointer" title="QR Code du jeu">
                  <img
                    src={getGameQrUrl(displayGame.id)}
                    alt="QR Code"
                    className="w-14 h-14 rounded-lg bg-white p-1"
                    loading="lazy"
                  />
                </div>
              </div>
              <div className="flex items-center gap-4 mt-3 text-sm text-purple-100">
                <span className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {Number(displayGame.totalParticipations ?? 0).toLocaleString()} participants
                </span>
                {daysLeft !== null && (
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {daysLeft === 0 ? "Dernier jour !" : `${daysLeft} jour(s) restants`}
                  </span>
                )}
              </div>
            </div>

            <CardContent className="pt-4 space-y-4">
              <div>
                <p className="text-sm font-semibold mb-2 flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-purple-500" /> Lots à gagner
                </p>
                <div className="flex flex-wrap gap-2">
                  {displayGame.lots?.map((lot, i) => (
                    <Badge key={i} className="bg-purple-50 text-purple-800 border border-purple-200 font-medium">
                      {lot.quantity}× {lot.name}
                    </Badge>
                  ))}
                </div>
              </div>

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
                  className="w-full bg-purple-600 hover:bg-purple-700 h-10 font-semibold gap-2"
                  disabled={participateMutation.isPending}
                >
                  {participateMutation.isPending
                    ? <><Loader2 className="h-4 w-4 animate-spin" /> Enregistrement...</>
                    : <><Gamepad2 className="h-4 w-4" /> Générer ma carte</>}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
