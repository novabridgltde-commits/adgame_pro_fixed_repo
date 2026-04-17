import React, { useState, useEffect } from "react";
import { trpc } from "../lib/trpc";
import { Card, CardHeader, CardTitle, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Badge } from "../components/ui/badge";
import { Alert, AlertDescription } from "../components/ui/alert";
import { Zap, Timer, Users, MapPin, CheckCircle2, Loader2 } from "lucide-react";
import DashboardLayout from "../components/DashboardLayout";
import { toast } from "sonner";

export default function FlashDealLauncher() {
  const [radius, setRadius] = useState(5);
  const [activeDeal, setActiveDeal] = useState(null);
  const [timeLeft, setTimeLeft] = useState(null);
  const [form, setForm] = useState({
    title: "",
    promoCode: "",
    discount: 20,
    type: "percentage",
    durationMinutes: 60,
    maxWinners: 20,
  });

  const launchMutation = trpc.offers.launchFlashDeal.useMutation({
    onSuccess: (data) => {
      toast.success("⚡ Flash Deal lancé avec succès !");
      setActiveDeal(data);
      setForm({
        title: "",
        promoCode: "",
        discount: 20,
        type: "percentage",
        durationMinutes: 60,
        maxWinners: 20,
      });
    },
    onError: (err) => {
      toast.error(err.message || "Erreur lors du lancement");
    }
  });

  // Timer logic
  useEffect(() => {
    if (!activeDeal) return;

    const interval = setInterval(() => {
      const now = new Date();
      const expires = new Date(activeDeal.expiresAt);
      const diff = expires - now;

      if (diff <= 0) {
        setActiveDeal(null);
        setTimeLeft(null);
        clearInterval(interval);
      } else {
        const mins = Math.floor(diff / 60000);
        const secs = Math.floor((diff % 60000) / 1000);
        setTimeLeft(`${mins}:${secs.toString().padStart(2, '0')}`);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [activeDeal]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error("Remplissez le titre de l'offre");
    if (form.discount <= 0) return toast.error("La réduction doit être supérieure à 0");
    if (form.maxWinners <= 0) return toast.error("Le nombre de gagnants doit être supérieur à 0");
    
    const finalPromoCode = form.promoCode || `FLASH${Math.floor(1000 + Math.random() * 9000)}`;
    launchMutation.mutate({
      ...form,
      promoCode: finalPromoCode,
      radiusKm: radius,
      discount: Number(form.discount),
      maxWinners: Number(form.maxWinners),
      durationMinutes: Number(form.durationMinutes),
    });
  };

  return (
    <DashboardLayout title="⚡ Lancer un Flash Deal">
      <div className="max-w-4xl mx-auto space-y-6">
        {activeDeal && (
          <Card className="border-red-500 bg-red-50 dark:bg-red-900/20 animate-pulse">
            <CardContent className="pt-6">
              <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-red-500 rounded-full text-white">
                    <Zap className="w-6 h-6 fill-current" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-red-600 dark:text-red-400">Flash Deal Actif !</h3>
                    <p className="text-sm text-red-500">{activeDeal.title}</p>
                  </div>
                </div>
                <div className="text-center md:text-right">
                  <div className="text-4xl font-mono font-bold text-red-500">
                    {timeLeft || "00:00"}
                  </div>
                  <p className="text-xs uppercase tracking-widest text-red-400">Temps restant</p>
                </div>
                <div className="flex items-center gap-2 bg-white dark:bg-gray-800 px-4 py-2 rounded-lg border border-red-200">
                  <Users className="w-4 h-4 text-red-500" />
                  <span className="font-bold">{activeDeal.winnersCount} / {activeDeal.maxWinners}</span>
                  <span className="text-xs text-gray-500">gagnants</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-yellow-500" />
              Nouvelle Offre Flash
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label>Titre de l'offre</Label>
                  <Input 
                    value={form.title}
                    onChange={(e) => setForm({...form, title: e.target.value})}
                    placeholder="Ex: -50% sur tout le menu !" 
                  />
                </div>
                <div className="space-y-2">
                  <Label>Code Promo (Optionnel)</Label>
                  <Input 
                    value={form.promoCode}
                    onChange={(e) => setForm({...form, promoCode: e.target.value})}
                    placeholder="Laisse vide pour auto-générer" 
                  />
                </div>
                <div className="space-y-2">
                  <Label>Réduction</Label>
                  <div className="flex gap-2">
                    <Input 
                      type="number" 
                      value={form.discount}
                      onChange={(e) => setForm({...form, discount: e.target.value})}
                      className="flex-1" 
                    />
                    <select 
                      value={form.type}
                      onChange={(e) => setForm({...form, type: e.target.value})}
                      className="bg-background border rounded-md px-3"
                    >
                      <option value="percentage">%</option>
                      <option value="fixed_amount">DT</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Nombre max de gagnants</Label>
                  <Input 
                    type="number" 
                    value={form.maxWinners}
                    onChange={(e) => setForm({...form, maxWinners: e.target.value})}
                  />
                </div>
              </div>

              <div className="space-y-4">
                <Label>Durée de l'offre</Label>
                <div className="flex flex-wrap gap-2">
                  {[15, 30, 60, 120].map(m => (
                    <Button 
                      key={m} 
                      type="button" 
                      variant={form.durationMinutes === m ? "default" : "outline"}
                      onClick={() => setForm({...form, durationMinutes: m})}
                      className="flex-1"
                    >
                      <Timer className="w-4 h-4 mr-2" />
                      {m >= 60 ? `${m/60}h` : `${m}min`}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex justify-between">
                  <Label>Rayon de notification : {radius} km</Label>
                  <MapPin className="w-4 h-4 text-gray-400" />
                </div>
                <input 
                  type="range" 
                  min="1" 
                  max="10" 
                  value={radius}
                  onChange={(e) => setRadius(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <Button 
                type="submit" 
                className="w-full bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-700 hover:to-orange-600 text-white h-12 text-lg font-bold"
                disabled={launchMutation.isPending || !!activeDeal}
              >
                {launchMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Lancement...
                  </>
                ) : (
                  <>
                    <Zap className="w-5 h-5 mr-2 fill-current" />
                    Lancer le Flash Deal
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
