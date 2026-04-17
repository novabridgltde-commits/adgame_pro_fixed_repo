/**
 * PartnerGames — Hub de gestion des jeux partenaire
 * Affiche tous les types de jeux disponibles avec accès direct
 */
import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useLocation } from "wouter";
import {
  Gift, Shuffle, HelpCircle, Star, Brain, Vote, Camera, QrCode, MapPin,
  Plus, Users, TrendingUp, Eye, Loader2
} from "lucide-react";

const GAME_TYPES = [
  { type: "lucky_draw",     label: "Tirage au sort",   icon: Gift,      color: "bg-yellow-500", desc: "Inscriptions + tirage automatique", route: "/lucky-draw" },
  { type: "wheel",          label: "Roue de la chance", icon: Shuffle,   color: "bg-purple-500", desc: "Roue interactive avec lots", route: "/wheel" },
  { type: "quiz",           label: "Quiz",             icon: HelpCircle, color: "bg-blue-500",   desc: "Questions & réponses ludiques", route: "/quiz" },
  { type: "scratch",        label: "Carte à gratter",  icon: Star,       color: "bg-orange-500", desc: "Grattage virtuel", route: "/scratch" },
  { type: "memory",         label: "Jeu de mémoire",   icon: Brain,      color: "bg-green-500",  desc: "Trouvez les paires", route: "/memory" },
  { type: "vote",           label: "Sondage / Vote",   icon: Vote,       color: "bg-pink-500",   desc: "Engagez votre audience", route: "/vote" },
  { type: "photo_contest",  label: "Concours Photo",   icon: Camera,     color: "bg-red-500",    desc: "Photos + votes de la communauté", route: "/photo-contest" },
  { type: "qr_code",        label: "QR Code",          icon: QrCode,     color: "bg-indigo-500", desc: "Scan QR = participation", route: "/qr-scan" },
  { type: "treasure_hunt",  label: "Chasse au trésor", icon: MapPin,     color: "bg-teal-500",   desc: "Parcours géolocalisé", route: "/treasure" },
];

export default function PartnerGames() {
  const [, setLocation] = useLocation();
  const { data: myGames, isLoading } = trpc.games.getMine.useQuery({ limit: 50 });

  const countByType = {};
  (myGames?.items ?? []).forEach(g => {
    countByType[g.type] = (countByType[g.type] ?? 0) + 1;
  });

  return (
    <DashboardLayout title="Jeux & Concours">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              🎮 Mes Jeux & Concours
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Créez et gérez vos jeux pour engager vos clients
            </p>
          </div>
          <Button onClick={() => setLocation("/partner/games/create")} className="gap-2">
            <Plus className="h-4 w-4" /> Créer un jeu
          </Button>
        </div>

        {/* Stats globales */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: "Jeux actifs", value: (myGames?.items ?? []).filter(g => g.isActive).length, icon: "🎮" },
            { label: "Total participations", value: (myGames?.items ?? []).reduce((s, g) => s + (g.totalParticipations ?? 0), 0), icon: "👥" },
            { label: "Types disponibles", value: GAME_TYPES.length, icon: "🎯" },
            { label: "En attente", value: (myGames?.items ?? []).filter(g => g.status === "pending").length, icon: "⏳" },
          ].map(stat => (
            <Card key={stat.label}>
              <CardContent className="py-4 text-center">
                <div className="text-2xl mb-1">{stat.icon}</div>
                <div className="text-2xl font-bold">{isLoading ? "—" : stat.value}</div>
                <div className="text-xs text-muted-foreground">{stat.label}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Catalogue de jeux */}
        <div>
          <h2 className="text-lg font-semibold mb-3">Catalogue de jeux</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {GAME_TYPES.map(game => {
              const Icon = game.icon;
              const count = countByType[game.type] ?? 0;
              return (
                <Card key={game.type} className="hover:shadow-md transition-shadow cursor-pointer group"
                  onClick={() => setLocation(`/partner/games/wizard?type=${game.type}`)}>
                  <CardContent className="py-4">
                    <div className="flex items-start gap-3">
                      <div className={`${game.color} p-2.5 rounded-xl text-white shrink-0`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h3 className="font-semibold text-sm">{game.label}</h3>
                          {count > 0 && (
                            <Badge variant="secondary" className="text-xs">{count}</Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">{game.desc}</p>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="mt-2 h-7 text-xs gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={e => { e.stopPropagation(); setLocation(`/partner/games/wizard?type=${game.type}`); }}
                        >
                          <Plus className="h-3 w-3" /> Créer
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>

        {/* Mes jeux récents */}
        {(myGames?.items ?? []).length > 0 && (
          <div>
            <h2 className="text-lg font-semibold mb-3">Mes jeux récents</h2>
            <div className="space-y-2">
              {(myGames?.items ?? []).slice(0, 5).map(game => {
                const gt = GAME_TYPES.find(t => t.type === game.type);
                const Icon = gt?.icon ?? Gift;
                return (
                  <Card key={game.id} className="cursor-pointer hover:shadow-sm"
                    onClick={() => setLocation(`/partner/games/wizard?gameId=${game.id}`)}>
                    <CardContent className="py-3 flex items-center gap-3">
                      <div className={`${gt?.color ?? "bg-gray-400"} p-2 rounded-lg text-white`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="flex-1">
                        <p className="font-medium text-sm">{game.title}</p>
                        <p className="text-xs text-muted-foreground">{gt?.label} · {game.totalParticipations ?? 0} participants</p>
                      </div>
                      <Badge variant={game.status === "active" ? "default" : game.status === "pending" ? "secondary" : "outline"}>
                        {game.status === "active" ? "✅ Actif" : game.status === "pending" ? "⏳ En attente" : game.status}
                      </Badge>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
