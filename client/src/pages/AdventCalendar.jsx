/**
 * AdventCalendar — Calendrier de l'avent / cases quotidiennes
 */
import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useRoute } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { Gift, Lock, CheckCircle2, Calendar, Loader2, Star } from "lucide-react";

const today = new Date().getDate();
const DAYS = Array.from({ length: 25 }, (_, i) => ({
  day: i + 1,
  unlocked: i + 1 <= today,
  prize: ["10 AdCoins 🪙", "Réduction 15% 🎁", "Café offert ☕", "5 AdCoins 🪙", "Surprise 🎊"][i % 5],
}));

export default function AdventCalendar() {
  const [, params] = useRoute("/advent/:gameId");
  const gameId = params?.gameId ? Number(params.gameId) : undefined;
  const { user } = useAuth();
  const [opened, setOpened] = useState(new Set());

  const participateMutation = trpc.games.participate.useMutation({
    onSuccess: (_, vars) => {
      setOpened(s => new Set([...s, vars.gameId]));
      toast.success("Case ouverte ! Récompense créditée 🎁");
    },
    onError: (e) => toast.error(e.message ?? "Erreur"),
  });

  const openDay = (day) => {
    if (!gameId) return;
    participateMutation.mutate({ gameId });
  };

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto space-y-5">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Calendar className="h-6 w-6 text-red-500" /> Calendrier de l'avent
        </h1>
        <p className="text-sm text-muted-foreground">Ouvrez une case chaque jour pour gagner des récompenses !</p>

        <div className="grid grid-cols-5 gap-2">
          {DAYS.map(({ day, unlocked, prize }) => {
            const isOpened = opened.has(day);
            return (
              <button
                key={day}
                disabled={!unlocked}
                onClick={() => openDay(day)}
                className={`relative aspect-square rounded-xl border-2 flex flex-col items-center justify-center text-center p-1 transition-all ${
                  isOpened
                    ? "bg-green-100 border-green-400 dark:bg-green-900/30"
                    : unlocked
                    ? "bg-red-50 border-red-300 hover:bg-red-100 dark:bg-red-900/20 cursor-pointer hover:scale-105"
                    : "bg-gray-100 border-gray-200 dark:bg-gray-800 opacity-50 cursor-not-allowed"
                }`}
              >
                {isOpened ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-green-500 mb-0.5" />
                    <span className="text-[10px] leading-tight">{prize}</span>
                  </>
                ) : unlocked ? (
                  <>
                    <Gift className="h-5 w-5 text-red-500 mb-0.5" />
                    <span className="text-sm font-bold">{day}</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4 text-gray-400 mb-0.5" />
                    <span className="text-sm font-bold text-gray-400">{day}</span>
                  </>
                )}
                {day === today && !isOpened && (
                  <Star className="absolute -top-1.5 -right-1.5 h-4 w-4 text-yellow-500 fill-yellow-500" />
                )}
              </button>
            );
          })}
        </div>

        <Card className="bg-red-50 border-red-200 dark:bg-red-950/20">
          <CardContent className="py-3 text-sm text-center text-red-700 dark:text-red-300">
            🎄 Revenez chaque jour pour ouvrir une nouvelle case et gagner des récompenses !
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
