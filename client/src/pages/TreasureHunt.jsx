/**
 * TreasureHunt — Chasse au trésor géolocalisée
 */
import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useRoute, useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { MapPin, Trophy, Loader2, CheckCircle2, Navigation } from "lucide-react";

const CHECKPOINTS = [
  { id: 1, hint: "🏛️ Rendez-vous devant la grande fontaine de la place centrale", lat: 36.819, lng: 10.165 },
  { id: 2, hint: "🌳 Cherchez sous le grand arbre à l'entrée du parc", lat: 36.820, lng: 10.166 },
  { id: 3, hint: "☕ Le trésor est caché près de la terrasse du café partenaire", lat: 36.821, lng: 10.167 },
];

export default function TreasureHunt() {
  const [, params] = useRoute("/treasure/:gameId");
  const gameId = params?.gameId ? Number(params.gameId) : undefined;
  const { user } = useAuth();
  const [currentStep, setCurrentStep] = useState(0);
  const [found, setFound] = useState(false);
  const [form, setForm] = useState({ name: user?.name ?? "", email: user?.email ?? "", acceptTerms: false });

  const participateMutation = trpc.games.participate.useMutation({
    onSuccess: () => { setFound(true); toast.success("Bravo ! Vous avez trouvé le trésor ! 🏆"); },
    onError: (e) => toast.error(e.message ?? "Erreur"),
  });

  const handleNext = () => {
    if (currentStep < CHECKPOINTS.length - 1) {
      setCurrentStep(s => s + 1);
      toast.success(`Checkpoint ${currentStep + 1} validé ! 🎯`);
    } else {
      if (!gameId) return toast.error("Jeu introuvable");
      participateMutation.mutate({ gameId, name: form.name, email: form.email });
    }
  };

  if (found) return (
    <DashboardLayout>
      <div className="max-w-md mx-auto text-center space-y-5 pt-10">
        <div className="text-6xl">🏆</div>
        <h2 className="text-2xl font-black text-yellow-600">Trésor trouvé !</h2>
        <p className="text-muted-foreground">Félicitations ! Vous avez complété la chasse au trésor.</p>
        <Card className="bg-yellow-50 border-yellow-200">
          <CardContent className="py-4">
            <p className="font-semibold">Votre récompense a été créditée sur votre compte AdCoins 🪙</p>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );

  return (
    <DashboardLayout>
      <div className="max-w-lg mx-auto space-y-5">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <MapPin className="h-6 w-6 text-teal-600" /> Chasse au trésor
        </h1>

        {/* Progress */}
        <div className="flex items-center gap-2">
          {CHECKPOINTS.map((_, i) => (
            <div key={i} className={`flex-1 h-2 rounded-full transition-colors ${i <= currentStep ? "bg-teal-500" : "bg-gray-200"}`} />
          ))}
          <span className="text-sm font-medium text-muted-foreground ml-1">{currentStep + 1}/{CHECKPOINTS.length}</span>
        </div>

        {/* Current checkpoint */}
        <Card className="border-teal-200 bg-teal-50 dark:bg-teal-950/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Navigation className="h-5 w-5 text-teal-600" />
              Indice #{currentStep + 1}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-lg font-medium">{CHECKPOINTS[currentStep].hint}</p>
          </CardContent>
        </Card>

        {/* Inscription (dernier step) */}
        {currentStep === CHECKPOINTS.length - 1 && (
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Confirmez votre participation</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label className="text-xs">Nom complet *</Label>
                <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="mt-1 h-9" />
              </div>
              <div>
                <Label className="text-xs">Email *</Label>
                <Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} className="mt-1 h-9" />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox checked={form.acceptTerms} onCheckedChange={v => setForm(f => ({ ...f, acceptTerms: !!v }))} />
                <span className="text-xs text-muted-foreground">J'accepte les conditions du jeu</span>
              </label>
            </CardContent>
          </Card>
        )}

        <Button
          className="w-full gap-2 bg-teal-600 hover:bg-teal-700"
          disabled={participateMutation.isPending || (currentStep === CHECKPOINTS.length - 1 && (!form.name || !form.email || !form.acceptTerms))}
          onClick={handleNext}
        >
          {participateMutation.isPending
            ? <><Loader2 className="h-4 w-4 animate-spin" /> Validation...</>
            : currentStep < CHECKPOINTS.length - 1
            ? <><CheckCircle2 className="h-4 w-4" /> J'ai trouvé ! Indice suivant</>
            : <><Trophy className="h-4 w-4" /> Valider et réclamer mon lot</>
          }
        </Button>
      </div>
    </DashboardLayout>
  );
}
