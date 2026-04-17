import React from "react";
import DashboardLayout from "../components/DashboardLayout";
import { trpc } from "../lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import {
  Users, PlayCircle, Gamepad2, Calendar, TrendingUp,
  QrCode, Plus, Video, Tag, AlertCircle, ChevronRight,
  Tv, Share2, Trophy, Megaphone, Zap, Gift, BarChart3,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from "recharts";

export default function PartnerDashboard() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  const { data: stats, isLoading } = trpc.stats.getPartnerDashboard.useQuery();
  const { data: myGames }  = trpc.games.listByPartner.useQuery({ limit: 5 });
  const { data: myAds }    = trpc.ads.getMine.useQuery({});
  const { data: myOffers } = trpc.offers.listMine.useQuery();

  const games   = myGames?.items ?? [];
  const ads     = Array.isArray(myAds?.items) ? myAds.items : [];
  const offers  = Array.isArray(myOffers) ? myOffers : [];

  const activeGames         = games.filter(g => g.status === "active");
  const pendingGames        = games.filter(g => g.status === "pending");
  const approvedAds         = ads.filter(a => a.status === "approved");
  const pendingAds          = ads.filter(a => a.status === "pending");
  const activeOffers        = offers.filter(o => o.isActive);
  const totalParticipations = games.reduce((acc, g) => acc + (g.totalParticipations ?? 0), 0);

  const statusCfg = {
    active:    { label: "Actif",      color: "bg-green-100 text-green-700" },
    pending:   { label: "En attente", color: "bg-yellow-100 text-yellow-700" },
    draft:     { label: "Brouillon",  color: "bg-gray-100 text-gray-700" },
    completed: { label: "Terminé",    color: "bg-red-100 text-red-700" },
    approved:  { label: "Approuvé",   color: "bg-green-100 text-green-700" },
    rejected:  { label: "Rejeté",     color: "bg-red-100 text-red-700" },
  };

  if (isLoading) {
    return (
      <DashboardLayout title="Tableau de bord">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Tableau de bord">
      <div className="space-y-6">

        {/* ── Hero ─────────────────────────────────────────────── */}
        <div
          className="relative rounded-2xl overflow-hidden p-5"
          style={{
            background: "linear-gradient(135deg, rgba(34,197,94,.15) 0%, rgba(139,92,246,.12) 100%)",
            border: "1px solid rgba(34,197,94,.25)",
          }}
        >
          <div
            className="absolute -top-6 -right-6 w-32 h-32 rounded-full opacity-20 pointer-events-none"
            style={{ background: "radial-gradient(circle, #8B5CF6 0%, transparent 70%)", filter: "blur(20px)" }}
          />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-black" style={{ fontFamily: "'Syne', sans-serif" }}>
                Bonjour, {user?.name?.split(" ")[0]} 👋
              </h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                Gérez vos écrans, campagnes et jeux depuis un seul espace
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold"
                onClick={() => setLocation("/partner/games/wizard")}
              >
                <Gamepad2 className="h-4 w-4" /> Jeu
              </button>
              <button
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-sm font-semibold"
                onClick={() => setLocation("/partner/ads")}
              >
                <Plus className="h-4 w-4" /> Pub
              </button>
              <button
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold shadow-lg shadow-orange-500/20 animate-pulse"
                onClick={() => setLocation("/partner/flash-deal")}
              >
                <Zap className="h-4 w-4 fill-current" /> Flash
              </button>
              <button
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                onClick={() => setLocation("/partner/analytics")}
              >
                <BarChart3 className="h-4 w-4" /> Analytics
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mt-4">
            {[
              { label: "Diffusions TV",  value: stats?.broadcasts?.total ?? 0,        color: "text-blue-400" },
              { label: "Participations", value: totalParticipations.toLocaleString(),  color: "text-yellow-400" },
              { label: "Pubs validées",  value: approvedAds.length,                   color: "text-pink-400" },
              { label: "Offres actives", value: activeOffers.length,                  color: "text-violet-400" },
            ].map(s => (
              <div
                key={s.label}
                className="rounded-xl py-3 text-center"
                style={{ background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.08)" }}
              >
                <p className={`text-2xl font-black ${s.color}`} style={{ fontFamily: "'Syne', sans-serif" }}>{s.value}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── Alertes ───────────────────────────────────────────── */}
        {(pendingGames.length > 0 || pendingAds.length > 0) && (
          <div className="space-y-2">
            {pendingGames.length > 0 && (
              <div className="bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-800 rounded-xl p-3 flex items-center gap-3">
                <AlertCircle className="h-5 w-5 text-yellow-600 shrink-0" />
                <p className="text-sm text-yellow-800 dark:text-yellow-300">
                  {pendingGames.length} jeu{pendingGames.length > 1 ? "x" : ""} en attente de validation admin.
                </p>
              </div>
            )}
            {pendingAds.length > 0 && (
              <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-xl p-3 flex items-center gap-3">
                <Tv className="h-5 w-5 text-blue-600 shrink-0" />
                <p className="text-sm text-blue-800 dark:text-blue-300">
                  {pendingAds.length} publicité{pendingAds.length > 1 ? "s" : ""} en attente d'approbation.
                </p>
              </div>
            )}
          </div>
        )}

        {/* ── Gestionnaire de lieu ──────────────────────────────── */}
        <div>
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
            <Tv className="h-3.5 w-3.5" /> Gestionnaire de lieu
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { title: "Impressions",    value: stats?.impressions?.total ?? 0,  sub: `+${stats?.impressions?.today ?? 0} aujourd'hui`, icon: Users,    color: "text-blue-500",   href: "/partner/stats-city" },
              { title: "Diffusions TV",  value: stats?.broadcasts?.total ?? 0,   sub: `${stats?.broadcasts?.week ?? 0} cette semaine`,  icon: PlayCircle,color: "text-purple-500", href: "/broadcast" },
              { title: "Scans QR",       value: stats?.qrScans ?? 0,             sub: "Scans validés au total",                          icon: QrCode,   color: "text-green-500",  href: "/partner/rewards" },
              { title: "Réservations",   value: (stats?.reservations?.pending ?? 0) + (stats?.reservations?.confirmed ?? 0), sub: `${stats?.reservations?.pending ?? 0} en attente`, icon: Calendar, color: "text-orange-500", href: "/partner/reservations" },
            ].map((kpi, i) => (
              <Card key={i} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setLocation(kpi.href)}>
                <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                  <CardTitle className="text-sm font-medium">{kpi.title}</CardTitle>
                  <kpi.icon className={`h-4 w-4 ${kpi.color}`} />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{kpi.value}</div>
                  <p className="text-xs text-muted-foreground mt-1">{kpi.sub}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* ── Créateur de contenu ───────────────────────────────── */}
        <div>
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
            <Megaphone className="h-3.5 w-3.5" /> Créateur de contenu
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { title: "Jeux actifs",    value: activeGames.length,                   sub: `${pendingGames.length} en attente`,  icon: Gamepad2,     color: "text-violet-500", href: "/partner/games" },
              { title: "Participations", value: totalParticipations.toLocaleString(), sub: "Total tous jeux",                    icon: TrendingUp,   color: "text-yellow-500", href: "/partner/games" },
              { title: "Pubs TV",        value: approvedAds.length,                   sub: `${pendingAds.length} en attente`,    icon: Video,        color: "text-pink-500",   href: "/partner/ads" },
              { title: "Offres actives", value: activeOffers.length,                  sub: "Promotions en cours",                icon: Tag,          color: "text-emerald-500",href: "/partner/rewards" },
              { title: "Parrainages",    value: stats?.referralCount ?? 0,            sub: "Nouveaux clients via parrainage",    icon: Gift,         color: "text-blue-500",   href: "/partner/profile" },
            ].map((kpi, i) => (
              <Card key={i} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setLocation(kpi.href)}>
                <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                  <CardTitle className="text-sm font-medium">{kpi.title}</CardTitle>
                  <kpi.icon className={`h-4 w-4 ${kpi.color}`} />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{kpi.value}</div>
                  <p className="text-xs text-muted-foreground mt-1">{kpi.sub}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* ── Charts + Actions rapides ──────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
          <Card className="lg:col-span-4">
            <CardHeader>
              <CardTitle>Performance des Publicités</CardTitle>
              <CardDescription>Impressions sur les 7 derniers jours</CardDescription>
            </CardHeader>
            <CardContent className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats?.topAds ?? []}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="title" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip />
                  <Bar dataKey="impressions" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <div className="lg:col-span-3 space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-sm">Réservations</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-2 rounded-full bg-orange-500" />
                    <span className="text-sm">En attente</span>
                  </div>
                  <span className="font-bold">{stats?.reservations?.pending ?? 0}</span>
                </div>
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-2 rounded-full bg-green-500" />
                    <span className="text-sm">Confirmées</span>
                  </div>
                  <span className="font-bold">{stats?.reservations?.confirmed ?? 0}</span>
                </div>
                <div className="pt-2 border-t">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Total ce mois</span>
                    <span>{stats?.reservations?.thisMonth ?? 0}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-sm">Actions rapides</CardTitle></CardHeader>
              <CardContent className="space-y-1">
                {[
                  { label: "Créer un jeu",       icon: Gamepad2, href: "/partner/games/wizard", color: "text-violet-500" },
                  { label: "Studio Pub",          icon: Video,    href: "/partner/ads",           color: "text-pink-500" },
                  { label: "Gérer les playlists", icon: Tv,       href: "/broadcast",             color: "text-blue-500" },
                  { label: "Social IA",           icon: Share2,   href: "/partner/social",        color: "text-green-500" },
                  { label: "Mes récompenses",     icon: Trophy,   href: "/partner/rewards",       color: "text-yellow-500" },
                ].map(a => (
                  <button
                    key={a.href}
                    onClick={() => setLocation(a.href)}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted transition-colors text-left"
                  >
                    <a.icon className={`h-4 w-4 ${a.color} shrink-0`} />
                    <span className="text-sm">{a.label}</span>
                    <ChevronRight className="h-3 w-3 text-muted-foreground ml-auto" />
                  </button>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* ── Top Publicités ────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <CardTitle>Top Publicités</CardTitle>
            <CardDescription>Vos campagnes les plus performantes</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="relative w-full overflow-auto">
              <table className="w-full caption-bottom text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Campagne</th>
                    <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">Impressions</th>
                    <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">Complétion</th>
                    <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">Statut</th>
                  </tr>
                </thead>
                <tbody className="[&_tr:last-child]:border-0">
                  {stats?.topAds?.map(ad => (
                    <tr key={ad.id} className="border-b hover:bg-muted/50">
                      <td className="p-4 align-middle font-medium">{ad.title}</td>
                      <td className="p-4 align-middle text-right">{ad.impressions}</td>
                      <td className="p-4 align-middle text-right">{ad.completionRate}%</td>
                      <td className="p-4 align-middle text-right">
                        <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-green-100 text-green-800">
                          Actif
                        </span>
                      </td>
                    </tr>
                  ))}
                  {(!stats?.topAds || stats.topAds.length === 0) && (
                    <tr>
                      <td colSpan={4} className="p-4 text-center text-muted-foreground">Aucune donnée disponible</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* ── Jeux récents ──────────────────────────────────────── */}
        {games.length > 0 && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Jeux récents</CardTitle>
                <CardDescription>Vos 5 derniers jeux créés</CardDescription>
              </div>
              <button
                onClick={() => setLocation("/partner/games")}
                className="text-xs text-primary hover:underline flex items-center gap-1"
              >
                Voir tout <ChevronRight className="h-3 w-3" />
              </button>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {games.slice(0, 5).map(g => (
                  <div key={g.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors">
                    <div className="h-8 w-8 rounded-lg bg-violet-100 dark:bg-violet-900 flex items-center justify-center shrink-0">
                      <Gamepad2 className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{g.title}</p>
                      <p className="text-xs text-muted-foreground">{g.totalParticipations ?? 0} participations</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusCfg[g.status]?.color ?? "bg-gray-100 text-gray-700"}`}>
                      {statusCfg[g.status]?.label ?? g.status}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

      </div>
    </DashboardLayout>
  );
}
