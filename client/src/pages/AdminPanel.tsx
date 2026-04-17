import React, { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useLocation } from "wouter";
import {
  Shield, Users, Gamepad2, Tv, CheckCircle2, XCircle, Radio, AlertCircle,
  Loader2, BarChart2, Plus, Trash2, Send, Wifi, WifiOff,
  Lock, Unlock, CreditCard, MessageSquare, Monitor, Play, Pause, Volume2, Activity
} from "lucide-react";
import AdminPlaylistManager from "@/components/AdminPlaylistManager";
import AdminAlertsPanel from "@/components/AdminAlertsPanel";
import AdminMatrixViewer from "@/components/AdminMatrixViewer";
import AnalyticsDashboard from "@/components/AnalyticsDashboard";

/* ── Helper: YouTube URL Parser ────────────────────────────────────────── */
const getYouTubeEmbedUrl = (url: string) => {
  if (!url) return null;
  let videoId = "";
  if (url.includes("youtu.be/")) {
    videoId = url.split("youtu.be/")[1].split("?")[0].split("&")[0];
  } else if (url.includes("youtube.com/watch?v=")) {
    videoId = url.split("v=")[1].split("&")[0].split("?")[0];
  } else if (url.includes("youtube.com/embed/")) {
    videoId = url.split("embed/")[1].split("?")[0].split("&")[0];
  }
  return videoId ? `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1` : null;
};

/* ── Mini lecteur diffuseur ─────────────────────────────────────────────── */
function BroadcastPlayer({ fluxes }: { fluxes: any[] }) {
  const [selectedFluxId, setSelectedFluxId] = useState<string>("none");
  const [playing, setPlaying] = useState(false);
  const selectedFlux = fluxes.find(f => String(f.id) === selectedFluxId);
  const youtubeUrl = selectedFlux ? getYouTubeEmbedUrl(selectedFlux.streamUrl) : null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Play className="h-4 w-4 text-purple-600" />
          Lecteur diffuseur en direct
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label>Flux à prévisualiser</Label>
          <Select value={selectedFluxId} onValueChange={v => { setSelectedFluxId(v); setPlaying(false); }}>
            <SelectTrigger className="mt-1">
              <SelectValue placeholder="Sélectionner un flux…" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">— Choisir un flux —</SelectItem>
              {fluxes.map(f => (
                <SelectItem key={f.id} value={String(f.id)}>
                  {f.name} {f.isActive ? "🟢" : "⚫"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selectedFlux ? (
          <div className="rounded-xl border border-purple-200 bg-purple-50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-sm">{selectedFlux.name}</p>
                <p className="text-xs text-gray-500">
                  {selectedFlux.adIds?.length ?? 0} pub(s) · {selectedFlux.gameIds?.length ?? 0} jeu(x) · {selectedFlux.boxCount ?? 0} box(es)
                </p>
              </div>
              <Badge className={selectedFlux.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}>
                {selectedFlux.isActive ? "Actif" : "Inactif"}
              </Badge>
            </div>

            {selectedFlux.streamUrl ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2 bg-gray-900 text-green-400 rounded-lg px-3 py-2 font-mono text-xs">
                  <Radio className="h-3 w-3 shrink-0" />
                  <span className="truncate flex-1">{selectedFlux.streamUrl}</span>
                </div>
                <div className="rounded-lg overflow-hidden bg-black aspect-video relative">
                  {youtubeUrl ? (
                    <iframe
                      className="w-full h-full border-0"
                      src={youtubeUrl}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <>
                      <video
                        key={selectedFlux.streamUrl}
                        className="w-full h-full object-contain"
                        src={selectedFlux.streamUrl}
                        autoPlay={playing}
                        controls
                        playsInline
                        onPlay={() => setPlaying(true)}
                        onPause={() => setPlaying(false)}
                      />
                      {!playing && (
                        <div
                          className="absolute inset-0 flex items-center justify-center cursor-pointer bg-black/40"
                          onClick={() => setPlaying(true)}
                        >
                          <div className="w-14 h-14 rounded-full bg-purple-600/80 flex items-center justify-center">
                            <Play className="h-6 w-6 text-white ml-1" />
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
                {!youtubeUrl && (
                  <div className="flex gap-2">
                    <Button size="sm" className="gap-2" onClick={() => setPlaying(p => !p)}>
                      {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      {playing ? "Pause" : "Lire"}
                    </Button>
                    <Button size="sm" variant="outline" className="gap-2" onClick={() => { navigator.clipboard.writeText(selectedFlux.streamUrl); toast.success("URL copiée !"); }}>
                      <Volume2 className="h-3.5 w-3.5" />Copier URL
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-6 text-gray-400 text-sm">
                <Radio className="h-8 w-8 mx-auto mb-2 opacity-40" />
                <p>Ce flux n'a pas d'URL de stream configurée.</p>
                <p className="text-xs mt-1">Configurez une URL HLS dans l'onglet <strong>Flux diffusion</strong>.</p>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-8 text-gray-400 text-sm">
            <Monitor className="h-10 w-10 mx-auto mb-2 opacity-30" />
            <p>Sélectionnez un flux pour prévisualiser la diffusion.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ── Main AdminPanel ────────────────────────────────────────────────────── */
export default function AdminPanel() {
  const [, setLocation] = useLocation();
  const [tab, setTab] = useState("dashboard");
  const [broadcastMsg, setBroadcastMsg] = useState("");
  const [broadcastTarget, setBroadcastTarget] = useState("all");
  const [newBox, setNewBox] = useState({ name: "", ipAddress: "", cityId: 1, notes: "" });
  const [newFlux, setNewFlux] = useState({ name: "", description: "", cityIds: [1], streamUrl: "" });
  const [boxMsg, setBoxMsg] = useState<Record<number, string>>({});

  const { data: s } = trpc.admin.getStats.useQuery(undefined, { refetchInterval: 30000 });
  const { data: activity } = trpc.admin.getRecentActivity.useQuery();
  const { data: pendingAds, refetch: refetchAds } = trpc.admin.listPendingAds.useQuery();
  const { data: pendingGames, refetch: refetchGames } = trpc.admin.listPendingGames.useQuery();
  const { data: pendingPartners, refetch: refetchAdv } = trpc.admin.listPendingPartners.useQuery();
  const { data: allUsers, refetch: refetchUsers } = trpc.admin.listUsers.useQuery({});
  const { data: boxes, refetch: refetchBoxes } = trpc.admin.listBoxes.useQuery();
  const { data: boxesByCity, refetch: refetchByCity } = trpc.admin.getBoxesByCity.useQuery();
  const { data: fluxes, refetch: refetchFluxes } = trpc.admin.listFluxes.useQuery();
  const [selectedBoxIds, setSelectedBoxIds] = useState<number[]>([]);
  const [assigningFlux, setAssigningFlux] = useState({ url: "", scheduled: "", label: "" });
  const [boxTypeFilter, setBoxTypeFilter] = useState<string>("all");
  const [selectedCityFilter, setSelectedCityFilter] = useState<number | null>(null);

  const assignFlux = trpc.admin.assignFluxToBoxes.useMutation({ 
    onSuccess: (d) => { 
      toast.success(`${d.updatedCount} box(es) mises à jour !`); 
      setSelectedBoxIds([]); 
      setAssigningFlux({ url: "", scheduled: "", label: "" });
      refetchBoxes(); 
      refetchByCity();
    } 
  });
  const updateBoxType = trpc.admin.updateBoxType.useMutation({
    onSuccess: () => { refetchBoxes(); refetchByCity(); }
  });
  const { data: subs, refetch: refetchSubs } = trpc.admin.listSubscriptions.useQuery();
  const { data: cities } = trpc.cities.list.useQuery();

  const approveAd   = trpc.admin.approveAd.useMutation({ onSuccess: () => { toast.success("Pub approuvée"); refetchAds(); } });
  const rejectAd    = trpc.admin.rejectAd.useMutation({ onSuccess: () => { toast.success("Pub rejetée"); refetchAds(); } });
  const approveGame = trpc.admin.approveGame.useMutation({ onSuccess: () => { toast.success("Jeu approuvé"); refetchGames(); } });
  const rejectGame  = trpc.admin.rejectGame.useMutation({ onSuccess: () => { toast.success("Jeu rejeté"); refetchGames(); } });
  const validateAdv = trpc.admin.validatePartner.useMutation({ onSuccess: () => { toast.success("Décision enregistrée"); refetchAdv(); refetchUsers(); } });
  const blockUser   = trpc.admin.blockUser.useMutation({ onSuccess: () => { toast.success("Statut mis à jour"); refetchUsers(); } });
  const deleteUser  = trpc.admin.deleteUser.useMutation({ onSuccess: () => { toast.success("Compte supprimé"); refetchUsers(); } });
  const blockBox    = trpc.admin.blockBox.useMutation({ onSuccess: () => { toast.success("Box mise à jour"); refetchBoxes(); } });
  const addBox      = trpc.admin.addBox.useMutation({ onSuccess: () => { toast.success("Box ajoutée !"); refetchBoxes(); setNewBox({ name: "", ipAddress: "", cityId: 1, notes: "" }); } });
  const updateBox   = trpc.admin.updateBox.useMutation({ onSuccess: () => { toast.success("Box mise à jour"); refetchBoxes(); } });
  const sendBoxMsg  = trpc.admin.sendMessageToBox.useMutation({ onSuccess: () => { toast.success("Message envoyé à la box"); } });
  const createFlux  = trpc.admin.createFlux.useMutation({ onSuccess: () => { toast.success("Flux créé !"); refetchFluxes(); setNewFlux({ name: "", description: "", cityIds: [1], streamUrl: "" }); } });
  const updateFlux  = trpc.admin.updateFlux.useMutation({ onSuccess: () => { toast.success("Flux mis à jour"); refetchFluxes(); } });
  const deleteFlux  = trpc.admin.deleteFlux.useMutation({ onSuccess: () => { toast.success("Flux supprimé"); refetchFluxes(); } });
  const broadcast   = trpc.admin.sendBroadcastMessage.useMutation({ onSuccess: (d: any) => { toast.success(`Message envoyé à ${d.sent} utilisateur(s)`); setBroadcastMsg(""); } });
  const updateSub   = trpc.admin.updateSubscriptionStatus.useMutation({ onSuccess: () => { toast.success("Abonnement mis à jour"); refetchSubs(); } });

  const totalPending = (s?.pendingAds ?? 0) + (s?.pendingGames ?? 0) + (s?.pendingPartners ?? 0);
  const fluxList = fluxes ?? [];

  return (
    <DashboardLayout title="Administration">
      <div className="space-y-4 dark:text-gray-100">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-red-50 rounded-xl"><Shield className="h-6 w-6 text-red-600" /></div>
          <div>
            <h1 className="text-2xl font-bold">Administration AdGame</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">Contrôle total de la plateforme · Accès sécurisé</p>
          </div>
          {totalPending > 0 && <Badge className="bg-red-500 text-white ml-auto">{totalPending} en attente</Badge>}
        </div>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="flex-wrap h-auto gap-1">
            <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
            <TabsTrigger value="validations" className="relative">
              Validations
              {totalPending > 0 && <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[9px] rounded-full flex items-center justify-center font-bold">{totalPending}</span>}
            </TabsTrigger>
            <TabsTrigger value="users">Utilisateurs</TabsTrigger>
            <TabsTrigger value="boxes">Boxes</TabsTrigger>
            <TabsTrigger value="analytics">📊 Analytics</TabsTrigger>
            <TabsTrigger value="fluxes">Flux diffusion</TabsTrigger>
            <TabsTrigger value="playlists">Playlists TV</TabsTrigger>
            <TabsTrigger value="lecteur">Lecteur TV</TabsTrigger>
            <TabsTrigger value="messages">Messages</TabsTrigger>
            <TabsTrigger value="alertes">🔔 Alertes</TabsTrigger>
            <TabsTrigger value="matrice">📊 Matrice</TabsTrigger>
            <TabsTrigger value="box-stats">📈 Stats Boxes</TabsTrigger>
          </TabsList>

          <TabsContent value="playlists" className="mt-4 space-y-4">
            <AdminPlaylistManager />
          </TabsContent>

          <TabsContent value="lecteur" className="mt-4">
            <BroadcastPlayer fluxes={fluxList} />
          </TabsContent>

          <TabsContent value="dashboard" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: "Partenaires",  value: s?.partners ?? 0,         icon: Users,    color: "text-purple-600", bg: "bg-purple-50" },
                { label: "Pubs actives", value: s?.activeAds ?? 0,        icon: Tv,       color: "text-pink-600",   bg: "bg-pink-50" },
                { label: "Jeux actifs",  value: s?.activeGames ?? 0,      icon: Gamepad2, color: "text-blue-600",   bg: "bg-blue-50" },
                { label: "CA mensuel",   value: `${(s?.monthlyRevenue ?? 0).toLocaleString()} DT`, icon: CreditCard, color: "text-emerald-600", bg: "bg-emerald-50" },
              ].map(st => (
                <Card key={st.label}>
                  <CardContent className="pt-4 pb-3">
                    <div className={`inline-flex p-2 rounded-lg mb-2 ${st.bg}`}><st.icon className={`h-4 w-4 ${st.color}`} /></div>
                    <p className="text-2xl font-black">{st.value}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{st.label}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <Card className="border-green-100"><CardContent className="py-3 text-center"><p className="text-2xl font-black text-green-700">{s?.onlineBoxes ?? 0}</p><p className="text-xs text-green-600">Boxes en ligne</p></CardContent></Card>
              <Card className="border-red-100"><CardContent className="py-3 text-center"><p className="text-2xl font-black text-red-700">{(s?.totalBoxes ?? 0) - (s?.onlineBoxes ?? 0)}</p><p className="text-xs text-red-600">Boxes hors ligne</p></CardContent></Card>
              <Card className="border-yellow-100"><CardContent className="py-3 text-center"><p className="text-2xl font-black text-yellow-700">{totalPending}</p><p className="text-xs text-yellow-600">En attente</p></CardContent></Card>
            </div>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><BarChart2 className="h-4 w-4" />Activité récente</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {(activity ?? []).map((a: any, i: number) => (
                  <div key={i} className="flex items-center gap-3 py-1.5 border-b last:border-0">
                    <div className={`w-2 h-2 rounded-full shrink-0 ${a.type === "game" ? "bg-blue-500" : a.type === "ad" ? "bg-purple-500" : a.type === "user" ? "bg-green-500" : "bg-orange-500"}`} />
                    <span className="text-sm flex-1">{a.message}</span>
                    <span className="text-xs text-gray-400 shrink-0">{new Date(a.time).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="validations" className="space-y-4 mt-4">
            <Card>
              <CardHeader className="pb-2 flex-row items-center gap-2">
                <CardTitle className="text-base flex items-center gap-2"><Users className="h-4 w-4 text-green-600" />Comptes partenaires à valider</CardTitle>
                {(pendingPartners ?? []).length > 0 && <Badge className="bg-red-500 text-white text-xs">{(pendingPartners ?? []).length}</Badge>}
              </CardHeader>
              <CardContent className="space-y-2">
                {!(pendingPartners ?? []).length && <p className="text-sm text-gray-400 py-4 text-center">Aucun compte en attente</p>}
                {(pendingPartners ?? []).map((adv: any) => (
                  <div key={adv.userId} className="p-3 bg-blue-50 border border-blue-200 rounded-xl space-y-2">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div>
                        <p className="font-semibold text-sm">{adv.businessName}</p>
                        <p className="text-xs text-gray-500">{adv.businessType} · {adv.city} · {adv.user?.email}</p>
                        <p className="text-xs text-gray-400 mt-0.5">📞 {adv.phone}</p>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <Button size="sm" variant="outline" className="h-7 text-xs text-red-600 border-red-300" onClick={() => validateAdv.mutate({ userId: adv.userId, approve: false, reason: "Informations insuffisantes" })}>
                          <XCircle className="h-3 w-3 mr-1" />Rejeter
                        </Button>
                        <Button size="sm" className="h-7 text-xs bg-green-600 hover:bg-green-700" onClick={() => validateAdv.mutate({ userId: adv.userId, approve: true })}>
                          <CheckCircle2 className="h-3 w-3 mr-1" />Valider
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2 flex-row items-center gap-2">
                <CardTitle className="text-base flex items-center gap-2"><Gamepad2 className="h-4 w-4 text-blue-600" />Jeux à valider</CardTitle>
                {(pendingGames ?? []).length > 0 && <Badge className="bg-red-500 text-white text-xs">{(pendingGames ?? []).length}</Badge>}
              </CardHeader>
              <CardContent className="space-y-2">
                {!(pendingGames ?? []).length && <p className="text-sm text-gray-400 py-4 text-center flex items-center justify-center gap-2"><CheckCircle2 className="h-4 w-4 text-green-500" />Aucun jeu en attente</p>}
                {(pendingGames ?? []).map((game: any) => (
                  <div key={game.id} className="flex items-start gap-3 p-3 bg-yellow-50 border border-yellow-200 rounded-xl">
                    <AlertCircle className="h-4 w-4 text-yellow-600 mt-0.5 shrink-0" />
                    <div className="flex-1">
                      <p className="font-semibold text-sm">{game.title}</p>
                      <p className="text-xs text-gray-500">{game.partner?.name} · {game.lots?.length} lot(s) · {game.type}</p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <Button size="sm" variant="outline" className="h-7 text-xs text-red-600 border-red-300" onClick={() => rejectGame.mutate({ id: game.id })}>Rejeter</Button>
                      <Button size="sm" className="h-7 text-xs bg-green-600 hover:bg-green-700" onClick={() => approveGame.mutate({ id: game.id })}>Valider</Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="users" className="mt-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><Users className="h-4 w-4 text-purple-600" />Gestion des utilisateurs</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-gray-500 border-b">
                      <th className="text-left pb-2">Nom</th>
                      <th className="text-left pb-2">Email</th>
                      <th className="text-left pb-2">Rôle</th>
                      <th className="text-left pb-2">Statut</th>
                      <th className="text-left pb-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {(allUsers?.items ?? []).map((u: any) => (
                      <tr key={u.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40">
                        <td className="py-2 font-medium">{u.name}</td>
                        <td className="py-2 text-gray-500">{u.email}</td>
                        <td className="py-2"><Badge variant="outline" className="text-[10px] uppercase">{u.role}</Badge></td>
                        <td className="py-2">
                          <Badge className={`text-xs ${u.isBlocked ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}>
                            {u.isBlocked ? "Bloqué" : "Actif"}
                          </Badge>
                        </td>
                        <td className="py-2">
                          <div className="flex gap-1">
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => blockUser.mutate({ userId: u.id, blocked: !u.isBlocked })}>
                              {u.isBlocked ? <Unlock className="h-3.5 w-3.5 text-green-600" /> : <Lock className="h-3.5 w-3.5 text-red-600" />}
                            </Button>
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-red-500" onClick={() => { if (confirm("Supprimer cet utilisateur ?")) deleteUser.mutate({ userId: u.id }); }}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="boxes" className="space-y-4 mt-4">

            {/* ── Filtres : Ville + Type ── */}
            <Card>
              <CardContent className="pt-4 space-y-3">
                <h3 className="font-bold text-sm flex items-center gap-2"><Wifi className="h-4 w-4 text-blue-600" />Filtrer les boxes</h3>
                <div className="flex flex-wrap gap-3">
                  <div className="flex-1 min-w-[160px]">
                    <Label className="text-xs mb-1 block">Ville</Label>
                    <Select
                      value={selectedCityFilter ? String(selectedCityFilter) : "all"}
                      onValueChange={v => { setSelectedCityFilter(v === "all" ? null : Number(v)); setSelectedBoxIds([]); }}
                    >
                      <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Toutes les villes" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Toutes les villes</SelectItem>
                        {(cities ?? []).map((c: any) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex-1 min-w-[160px]">
                    <Label className="text-xs mb-1 block">Type d'établissement</Label>
                    <Select value={boxTypeFilter} onValueChange={v => { setBoxTypeFilter(v); setSelectedBoxIds([]); }}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Tous les types</SelectItem>
                        <SelectItem value="general">📺 Général</SelectItem>
                        <SelectItem value="pediatre">👶 Pédiatre</SelectItem>
                        <SelectItem value="medecin">🩺 Médecin</SelectItem>
                        <SelectItem value="pharmacie">💊 Pharmacie</SelectItem>
                        <SelectItem value="coiffeur">✂️ Coiffeur</SelectItem>
                        <SelectItem value="restaurant">🍽️ Restaurant</SelectItem>
                        <SelectItem value="cafe">☕ Café</SelectItem>
                        <SelectItem value="gym">💪 Salle sport</SelectItem>
                        <SelectItem value="auto">🔧 Automobile</SelectItem>
                        <SelectItem value="autre">🏪 Autre</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* ── Barre d'actions sélection ── */}
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300">
                {selectedBoxIds.length > 0
                  ? <span className="text-blue-600">{selectedBoxIds.length} box(es) sélectionnée(s)</span>
                  : "Boxes"}
              </h3>
              <div className="flex gap-2">
                {selectedBoxIds.length > 0 && (
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button size="sm" className="gap-2 bg-purple-600 hover:bg-purple-700 animate-in fade-in zoom-in duration-200">
                        <Radio className="h-4 w-4" /> Assigner Flux ({selectedBoxIds.length})
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader><DialogTitle>📡 Assigner un flux à {selectedBoxIds.length} box(es)</DialogTitle></DialogHeader>
                      <div className="space-y-4 py-3">
                        <div>
                          <Label>URL du flux <span className="text-red-500">*</span></Label>
                          <Input
                            placeholder="https://… (HLS, YouTube, MP4…)"
                            className="font-mono text-xs mt-1"
                            value={assigningFlux.url}
                            onChange={e => setAssigningFlux({...assigningFlux, url: e.target.value})}
                          />
                        </div>
                        <div>
                          <Label>Libellé (optionnel)</Label>
                          <Input
                            placeholder="ex: Contenu pédiatre Sousse"
                            className="mt-1"
                            value={assigningFlux.label}
                            onChange={e => setAssigningFlux({...assigningFlux, label: e.target.value})}
                          />
                        </div>
                        <div>
                          <Label>⏰ Programmation (vide = immédiat)</Label>
                          <Input
                            type="datetime-local"
                            className="mt-1"
                            value={assigningFlux.scheduled}
                            onChange={e => setAssigningFlux({...assigningFlux, scheduled: e.target.value})}
                          />
                          <p className="text-[10px] text-gray-400 mt-1">Laissez vide pour diffusion immédiate.</p>
                        </div>
                        {/* Récap boxes */}
                        <div className="bg-gray-50 rounded-lg p-3 max-h-32 overflow-y-auto space-y-1">
                          <p className="text-xs font-semibold text-gray-600 mb-1">Boxes ciblées :</p>
                          {(boxesByCity ?? []).flatMap((c: any) => c.boxes).filter((b: any) => selectedBoxIds.includes(b.id)).map((b: any) => (
                            <div key={b.id} className="flex items-center gap-2 text-xs text-gray-600">
                              <span className="font-mono text-gray-400 w-28 shrink-0">{b.ipAddress || "—"}</span>
                              <span className="font-medium truncate">{b.name}</span>
                              {b.boxType && <span className="text-gray-400 text-[10px]">{b.boxType}</span>}
                            </div>
                          ))}
                        </div>
                        <Button
                          className="w-full bg-purple-600 hover:bg-purple-700"
                          onClick={() => assignFlux.mutate({
                            boxIds: selectedBoxIds,
                            fluxUrl: assigningFlux.url,
                            fluxLabel: assigningFlux.label || undefined,
                            scheduledAt: assigningFlux.scheduled || undefined,
                          })}
                          disabled={!assigningFlux.url || assignFlux.isPending}
                        >
                          {assigningFlux.scheduled
                            ? `⏰ Programmer — ${new Date(assigningFlux.scheduled).toLocaleString("fr-FR")}`
                            : `📡 Envoyer maintenant`}
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                )}
                <Dialog>
                  <DialogTrigger asChild>
                    <Button size="sm" variant="outline" className="gap-2"><Plus className="h-4 w-4" /> Ajouter</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader><DialogTitle>Nouvelle Box</DialogTitle></DialogHeader>
                    <div className="space-y-3 py-3">
                      <div><Label>Nom / Identifiant</Label><Input value={newBox.name} onChange={e => setNewBox({...newBox, name: e.target.value})} /></div>
                      <div><Label>Adresse IP</Label><Input value={newBox.ipAddress} onChange={e => setNewBox({...newBox, ipAddress: e.target.value})} /></div>
                      <div>
                        <Label>Ville</Label>
                        <Select value={String(newBox.cityId)} onValueChange={v => setNewBox({...newBox, cityId: Number(v)})}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>{(cities ?? []).map((c: any) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <Button className="w-full" onClick={() => addBox.mutate(newBox)} disabled={!newBox.name || addBox.isPending}>Ajouter</Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </div>

            {/* ── Liste groupée par ville ── */}
            <div className="space-y-6">
              {(boxesByCity ?? [])
                .filter((c: any) => {
                  if (selectedCityFilter && c.id !== selectedCityFilter) return false;
                  const filtered = c.boxes.filter((b: any) =>
                    boxTypeFilter === "all" || (b.boxType ?? "general") === boxTypeFilter
                  );
                  return filtered.length > 0;
                })
                .map((city: any) => {
                  const filteredBoxes = city.boxes.filter((b: any) =>
                    boxTypeFilter === "all" || (b.boxType ?? "general") === boxTypeFilter
                  );
                  const cityBoxIds = filteredBoxes.map((b: any) => b.id);
                  const allSelected = cityBoxIds.length > 0 && cityBoxIds.every((id: number) => selectedBoxIds.includes(id));

                  return (
                    <div key={city.id} className="space-y-3">
                      <div className="flex items-center gap-2 border-b pb-1.5">
                        <h4 className="font-bold text-gray-700 dark:text-gray-300">📍 {city.name}</h4>
                        <Badge variant="outline" className="text-[10px]">{filteredBoxes.length} box(es)</Badge>
                        <Button
                          variant="ghost" size="sm"
                          className="text-[10px] h-6 ml-auto text-blue-600 hover:text-blue-700"
                          onClick={() => {
                            if (allSelected) setSelectedBoxIds(selectedBoxIds.filter(id => !cityBoxIds.includes(id)));
                            else setSelectedBoxIds([...new Set([...selectedBoxIds, ...cityBoxIds])]);
                          }}
                        >
                          {allSelected ? "Décocher tout" : "Cocher tout"}
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {filteredBoxes.map((box: any) => (
                          <Card
                            key={box.id}
                            className={`transition-colors cursor-pointer ${selectedBoxIds.includes(box.id) ? "border-blue-500 bg-blue-50/30 dark:bg-blue-900/10" : ""}`}
                            onClick={() => {
                              if (selectedBoxIds.includes(box.id)) setSelectedBoxIds(selectedBoxIds.filter(id => id !== box.id));
                              else setSelectedBoxIds([...selectedBoxIds, box.id]);
                            }}
                          >
                            <CardContent className="p-3">
                              <div className="flex items-start gap-2">
                                {/* Checkbox */}
                                <div
                                  className={`w-4 h-4 mt-0.5 rounded border-2 shrink-0 flex items-center justify-center ${selectedBoxIds.includes(box.id) ? "bg-blue-600 border-blue-600" : "border-gray-300"}`}
                                  onClick={e => e.stopPropagation()}
                                >
                                  {selectedBoxIds.includes(box.id) && <CheckCircle2 className="h-3 w-3 text-white" />}
                                </div>

                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-1">
                                    <p className="font-bold text-sm truncate">{box.name}</p>
                                    <div className={`w-2 h-2 rounded-full shrink-0 ${box.isOnline ? "bg-green-500 animate-pulse" : "bg-gray-300"}`} />
                                  </div>
                                  <p className="text-[10px] text-gray-500 font-mono truncate">{box.ipAddress || "Pas d'IP"}</p>

                                  {/* Sélecteur type inline */}
                                  <select
                                    value={box.boxType ?? "general"}
                                    onClick={e => e.stopPropagation()}
                                    onChange={e => updateBoxType.mutate({ id: box.id, boxType: e.target.value })}
                                    className="mt-1.5 w-full text-[10px] border rounded px-1.5 py-0.5 bg-white dark:bg-gray-800"
                                  >
                                    <option value="general">📺 Général</option>
                                    <option value="pediatre">👶 Pédiatre</option>
                                    <option value="medecin">🩺 Médecin</option>
                                    <option value="pharmacie">💊 Pharmacie</option>
                                    <option value="coiffeur">✂️ Coiffeur</option>
                                    <option value="restaurant">🍽️ Restaurant</option>
                                    <option value="cafe">☕ Café</option>
                                    <option value="gym">💪 Salle sport</option>
                                    <option value="auto">🔧 Automobile</option>
                                    <option value="autre">🏪 Autre</option>
                                  </select>

                                  {/* Flux actif */}
                                  {box.assignedFluxUrl && (
                                    <div className="mt-2 p-1.5 bg-gray-900 rounded border border-gray-700">
                                      <p className="text-[9px] text-gray-400 uppercase font-bold flex items-center gap-1">
                                        <Radio className="h-2.5 w-2.5 text-purple-400" />
                                        {box.fluxLabel || "Flux assigné"}
                                      </p>
                                      <p className="text-[10px] text-purple-300 truncate mt-0.5">{box.assignedFluxUrl}</p>
                                      {box.scheduledFluxAt && (
                                        <p className="text-[8px] text-orange-400 mt-0.5">
                                          📅 {new Date(box.scheduledFluxAt).toLocaleString("fr-FR")}
                                        </p>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="mt-2 pt-2 border-t flex justify-between items-center text-[9px] text-gray-400">
                                <span>Signal: {box.lastSeen ? new Date(box.lastSeen).toLocaleTimeString() : "Jamais"}</span>
                                <Badge variant="secondary" className="text-[8px] h-4 px-1">{box.status}</Badge>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </div>
                  );
                })}
            </div>
          </TabsContent>

          <TabsContent value="analytics" className="mt-4">
            <AnalyticsDashboard />
          </TabsContent>

          <TabsContent value="fluxes" className="space-y-4 mt-4">
            <Card>
              <CardHeader className="pb-2 flex-row items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2"><Radio className="h-4 w-4 text-purple-600" />Flux de diffusion</CardTitle>
                <Dialog>
                  <DialogTrigger asChild>
                    <Button size="sm" className="gap-2 bg-purple-600 hover:bg-purple-700"><Plus className="h-4 w-4" /> Créer un flux</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader><DialogTitle>Nouveau Flux</DialogTitle></DialogHeader>
                    <div className="space-y-3 py-3">
                      <div><Label>Nom du flux</Label><Input value={newFlux.name} onChange={e => setNewFlux({...newFlux, name: e.target.value})} /></div>
                      <div><Label>Description</Label><Input value={newFlux.description} onChange={e => setNewFlux({...newFlux, description: e.target.value})} /></div>
                      <div><Label>URL HLS (.m3u8) ou YouTube</Label><Input value={newFlux.streamUrl} onChange={e => setNewFlux({...newFlux, streamUrl: e.target.value})} /></div>
                      <Button className="w-full bg-purple-600" onClick={() => createFlux.mutate(newFlux)} disabled={!newFlux.name}>Créer</Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent className="space-y-3">
                {(fluxes ?? []).map((flux: any) => (
                  <div key={flux.id} className={`p-4 rounded-xl border ${flux.isActive ? "border-purple-200 bg-purple-50" : "border-gray-200 bg-gray-50"}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold">{flux.name}</p>
                          <Badge className={flux.isActive ? "bg-purple-100 text-purple-700" : "bg-gray-100 text-gray-500"}>{flux.isActive ? "Actif" : "Inactif"}</Badge>
                        </div>
                        {flux.description && <p className="text-xs text-gray-500 mt-0.5">{flux.description}</p>}
                        <div className="flex flex-wrap gap-1 mt-2">
                          {flux.fluxCities?.map((c: any) => <Badge key={c?.id} variant="outline" className="text-xs">{c?.name}</Badge>)}
                        </div>
                        <div className="flex gap-3 mt-2 text-xs text-gray-500">
                          <span>{flux.adIds?.length ?? 0} pub(s)</span>
                          <span>{flux.gameIds?.length ?? 0} jeu(x)</span>
                          <span>{flux.boxCount ?? 0} box(es)</span>
                        </div>
                        {flux.streamUrl && (
                          <div className="mt-2 flex items-center gap-2 bg-gray-900 text-green-400 rounded-lg px-3 py-1.5 font-mono text-xs">
                            <Radio className="h-3 w-3 shrink-0" />
                            <span className="truncate">{flux.streamUrl}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => updateFlux.mutate({ id: flux.id, isActive: !flux.isActive })}>
                          {flux.isActive ? "Désactiver" : "Activer"}
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-red-500" onClick={() => { if (confirm("Supprimer ce flux ?")) deleteFlux.mutate({ id: flux.id }); }}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="subscriptions" className="space-y-3 mt-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><CreditCard className="h-4 w-4 text-green-600" />Gestion des abonnements</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-gray-500 border-b">
                      <th className="text-left pb-2">Annonceur</th>
                      <th className="text-left pb-2">Plan</th>
                      <th className="text-left pb-2">Montant</th>
                      <th className="text-left pb-2">Statut</th>
                      <th className="text-left pb-2">Prochain paiement</th>
                      <th className="text-left pb-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {(subs ?? []).map((sub: any) => (
                      <tr key={sub.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40">
                        <td className="py-2 font-medium">{sub.user?.name}</td>
                        <td className="py-2"><Badge className="text-xs bg-purple-100 text-purple-700">{sub.planName}</Badge></td>
                        <td className="py-2 font-semibold">{sub.amount} DT</td>
                        <td className="py-2">
                          <Badge className={`text-xs ${sub.status === "active" ? "bg-green-100 text-green-700" : sub.status === "suspended" ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-500"}`}>
                            {sub.status === "active" ? "Actif" : sub.status === "suspended" ? "Suspendu" : "Annulé"}
                          </Badge>
                        </td>
                        <td className="py-2 text-gray-500 text-xs">{new Date(sub.nextBillingDate).toLocaleDateString("fr-FR")}</td>
                        <td className="py-2">
                          <Select value={sub.status} onValueChange={v => updateSub.mutate({ id: sub.id, status: v})}>
                            <SelectTrigger className="h-7 text-xs w-28"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="active">Actif</SelectItem>
                              <SelectItem value="suspended">Suspendu</SelectItem>
                              <SelectItem value="cancelled">Annulé</SelectItem>
                            </SelectContent>
                          </Select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="alertes" className="mt-4">
            <AdminAlertsPanel />
          </TabsContent>
          <TabsContent value="matrice" className="mt-4">
            <AdminMatrixViewer />
          </TabsContent>

          <TabsContent value="box-stats" className="mt-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Temps de diffusion total</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">1,248h</div>
                  <p className="text-xs text-gray-500">+12% vs mois dernier</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Boxes Actives</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-500">
                    {boxes?.filter((b: any) => b.isOnline).length || 0} / {boxes?.length || 0}
                  </div>
                  <p className="text-xs text-gray-500">Taux de disponibilité: 94%</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Villes Couvertes</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-purple-500">
                    {boxesByCity?.filter((c: any) => c.boxes.length > 0).length || 0}
                  </div>
                  <p className="text-xs text-gray-500">Expansion en cours</p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Activity className="h-4 w-4 text-blue-500" /> Logs récents des boxes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {(boxes ?? []).slice(0, 5).map((box: any) => (
                    <div key={box.id} className="flex items-center justify-between p-2 hover:bg-gray-50 dark:hover:bg-gray-800/50 rounded-lg transition-colors border-b last:border-0">
                      <div className="flex items-center gap-3">
                        <div className={`w-2 h-2 rounded-full ${box.isOnline ? "bg-green-500" : "bg-red-500"}`} />
                        <div>
                          <p className="text-sm font-bold">{box.name}</p>
                          <p className="text-[10px] text-gray-500">{box.ipAddress} · {box.city?.name}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-mono text-gray-400">Dernier signal</p>
                        <p className="text-[11px] font-medium">{box.lastSeen ? new Date(box.lastSeen).toLocaleString() : "Jamais"}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="messages" className="space-y-4 mt-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2"><MessageSquare className="h-4 w-4 text-blue-600" />Message diffusé à tous</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label>Destinataires</Label>
                  <Select value={broadcastTarget} onValueChange={v => setBroadcastTarget(v)}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tous les utilisateurs</SelectItem>
                      <SelectItem value="partner">Annonceurs seulement</SelectItem>
                      <SelectItem value="user">Utilisateurs seulement</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Message</Label>
                  <Textarea className="mt-1" placeholder="Votre message…" value={broadcastMsg} onChange={e => setBroadcastMsg(e.target.value)} rows={4} />
                </div>
                <Button className="gap-2" onClick={() => broadcast.mutate({ message: broadcastMsg, targetRole: broadcastTarget })} disabled={!broadcastMsg.trim() || broadcast.isPending}>
                  {broadcast.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  Envoyer à tous
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
