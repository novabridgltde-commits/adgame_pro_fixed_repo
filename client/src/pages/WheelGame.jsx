import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Gamepad2, Trophy, Clock, Users, CheckCircle2, Loader2, QrCode, MapPin, Share2 } from "lucide-react";
import ShareModal from "@/components/ShareModal";

export default function WheelGame() {
  const [, params] = useRoute("/wheel/:gameId");
  const gameId = (params?.gameId || '0') ? Number(params.gameId) : undefined;
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const [form, setForm] = useState({ name: user?.name ?? "", email: user?.email ?? "", phone: "", acceptOffers: true, acceptTerms: false });
  const [submitted, setSubmitted] = useState(false);
  const [participationNum, setParticipationNum] = useState("");
  const [showShareModal, setShowShareModal] = useState(false);
  const [referralCode, setReferralCode] = useState("");
  const [gainedAmount, setGainedAmount] = useState(0);

  const { data: games, isLoading: loadingGames } = trpc.games.listActive.useQuery({ limit: 10 });
  const { data: game } = trpc.games.getById.useQuery({ id: gameId }, { enabled: !!gameId });
  const { data: wallet } = trpc.wallet.getMyWallet.useQuery();
  const { data: refStats } = trpc.referral.getStats.useQuery(undefined, { enabled: submitted });
  
  const gamesList = games?.items ?? [];
  const displayGame = game ?? gamesList[0];

  const participateMutation = trpc.games.participate.useMutation({
    onSuccess: (data) => {
      setParticipationNum(data?.participationNumber ?? "ADG-????");
      setGainedAmount(data?.pointsEarned ?? 0);
      setSubmitted(true);
      // On récupérera le code via refStats ou on peut l'avoir dans le user
      if (user?.referralCode) setReferralCode(user.referralCode);
    },
    onError: (e) => toast.error(e.message ?? "Erreur lors de la participation"),
  });

  useEffect(() => {
    if (refStats?.referralCode) {
      setReferralCode(refStats.referralCode);
    }
  }, [refStats]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return toast.error("Remplissez les champs obligatoires");
    if (!form.acceptTerms) return toast.error("Acceptez les conditions du jeu");
    if (!displayGame) return toast.error("Aucun jeu sélectionné");
    if (!displayGame?.id) return toast.error("Jeu non valide");
    participateMutation.mutate({ gameId: displayGame.id, name: form.name, email: form.email, phone: form.phone || undefined });
  };

  const daysLeft = displayGame?.endDate
    ? Math.max(0, Math.ceil((new Date(displayGame.endDate).getTime() - Date.now()) / 86400000))
    : null;

  if (submitted) {
    return (
      <DashboardLayout>
        <div className="max-w-sm mx-auto text-center space-y-5 pt-6 animate-scale-in">
          <div className="text-6xl animate-bounce">🎉</div>
          <div className="glass-pink rounded-3xl p-7 space-y-5">
            <div className="w-16 h-16 rounded-2xl btn-grad flex items-center justify-center mx-auto glow-pink">
              <CheckCircle2 className="w-8 h-8 text-white" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-bold tracking-tight">C'est validé !</h2>
              <p className="text-sm text-[#6b6b8a]">Votre participation a été enregistrée avec succès.</p>
            </div>
            <div className="bg-black/20 rounded-2xl p-4 border border-white/5">
              <p className="text-[10px] uppercase tracking-widest text-[#6b6b8a] mb-1">Votre numéro</p>
              <p className="text-2xl font-mono font-bold text-[#FF2D6B]">{participationNum}</p>
            </div>
            
            <div className="space-y-2">
              <Button 
                onClick={() => setShowShareModal(true)} 
                className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-lg shadow-blue-500/20"
              >
                <Share2 className="w-4 h-4 mr-2" />
                Partager et gagner +
              </Button>
              <Button onClick={() => setLocation("/history")} variant="ghost" className="w-full text-[#6b6b8a]">
                Voir mes participations
              </Button>
            </div>
          </div>
        </div>

        <ShareModal 
          isOpen={showShareModal} 
          onClose={() => setShowShareModal(false)}
          gameTitle={displayGame?.title || "un jeu AdGame"}
          gainAmount={gainedAmount}
          referralCode={referralCode}
        />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row gap-6">
          <div className="flex-1 space-y-6">
            <Card className="glass-card border-white/5 overflow-hidden">
              <div className="h-48 bg-gradient-to-br from-[#FF2D6B]/20 to-purple-600/20 relative flex items-center justify-center">
                <Gamepad2 className="w-20 h-20 text-[#FF2D6B] opacity-20 absolute" />
                <div className="text-center space-y-2 relative z-10 px-6">
                  <Badge className="bg-[#FF2D6B] text-white hover:bg-[#FF2D6B] mb-2">JEU ACTIF</Badge>
                  <h1 className="text-2xl font-bold tracking-tight">{displayGame?.title ?? "Chargement..."}</h1>
                </div>
              </div>
              <CardContent className="p-6 space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-white/5 rounded-2xl p-4 border border-white/5 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#FF2D6B]/10 flex items-center justify-center shrink-0">
                      <Trophy className="w-5 h-5 text-[#FF2D6B]" />
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-widest text-[#6b6b8a]">Lot</p>
                      <p className="text-sm font-bold">À découvrir</p>
                    </div>
                  </div>
                  <div className="bg-white/5 rounded-2xl p-4 border border-white/5 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0">
                      <Clock className="w-5 h-5 text-blue-500" />
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-widest text-[#6b6b8a]">Temps restant</p>
                      <p className="text-sm font-bold">{daysLeft ?? "?"} jours</p>
                    </div>
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs text-[#6b6b8a]">Nom complet *</Label>
                      <Input 
                        value={form.name} 
                        onChange={e => setForm({...form, name: e.target.value})}
                        className="bg-white/5 border-white/10 h-11 rounded-xl focus:ring-[#FF2D6B]"
                        placeholder="Ahmed Ben Salem"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs text-[#6b6b8a]">Email *</Label>
                      <Input 
                        type="email"
                        value={form.email} 
                        onChange={e => setForm({...form, email: e.target.value})}
                        className="bg-white/5 border-white/10 h-11 rounded-xl focus:ring-[#FF2D6B]"
                        placeholder="votre@email.com"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs text-[#6b6b8a]">Téléphone (optionnel)</Label>
                    <Input 
                      value={form.phone} 
                      onChange={e => setForm({...form, phone: e.target.value})}
                      className="bg-white/5 border-white/10 h-11 rounded-xl focus:ring-[#FF2D6B]"
                      placeholder="+216 99 000 000"
                    />
                  </div>

                  <div className="pt-2 space-y-3">
                    <div className="flex items-start gap-3">
                      <Checkbox 
                        id="terms" 
                        checked={form.acceptTerms}
                        onCheckedChange={checked => setForm({...form, acceptTerms: !!checked})}
                        className="mt-1 border-white/20 data-[state=checked]:bg-[#FF2D6B]" 
                      />
                      <Label htmlFor="terms" className="text-xs text-[#6b6b8a] leading-relaxed cursor-pointer">
                        J'ai lu et j'accepte les <span className="text-[#FF2D6B] underline">conditions du jeu</span> *
                      </Label>
                    </div>
                  </div>

                  <Button 
                    type="submit" 
                    disabled={participateMutation.isPending}
                    className="w-full h-12 btn-grad text-white font-bold rounded-xl glow-pink mt-4"
                  >
                    {participateMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : "Participer maintenant"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
