import DashboardLayout from "@/components/DashboardLayout";
import { PartnerQuickNav } from "@/components/PartnerQuickNav";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import { useState } from "react";
import {
  Tv,
  Upload,
  Bot,
  LayoutGrid,
  Play,
  Plus,
  CheckCircle2,
  Clock,
  XCircle,
  Loader2,
} from "lucide-react";

const STYLES = ["Professionnel", "Fun", "Chic", "Coloré"];
const DURATIONS = [15, 30, 45, 60];

const STATUS_CONFIG = {
  draft: {
    label: "Brouillon",
    color: "text-slate-700",
    bg: "bg-slate-100",
  },
  pending: {
    label: "En attente",
    color: "text-amber-700",
    bg: "bg-amber-100",
  },
  approved: {
    label: "Approuvée",
    color: "text-emerald-700",
    bg: "bg-emerald-100",
  },
  rejected: {
    label: "Refusée",
    color: "text-red-700",
    bg: "bg-red-100",
  },
};

const METHOD_OPTIONS = [
  { key: "ai", label: "IA Générative", icon: Bot, desc: "Texte → vidéo auto" },
  { key: "template", label: "Template", icon: LayoutGrid, desc: "Choisir un modèle" },
  { key: "upload", label: "Upload manuel", icon: Upload, desc: "MP4 max 100MB" },
];

export default function Ads() {
  const { user } = useAuth();
  const [mode, setMode] = useState("list");
  const [method, setMethod] = useState("ai");
  const [form, setForm] = useState({
    title: "",
    description: "",
    style: "Professionnel",
    duration: 30,
  });

  const { data: myAds, refetch } = trpc.ads.getMine.useQuery({}, {
    enabled: !!user,
  });

  const createAd = trpc.ads.create.useMutation({
    onSuccess: () => {
      toast.success("Pub créée, en attente de validation !");
      setMode("list");
      setMethod("ai");
      setForm({ title: "", description: "", style: "Professionnel", duration: 30 });
      refetch();
    },
    onError: (e) => toast.error(e.message || "Création impossible"),
  });

  const demoAds = [
    {
      id: 1,
      title: "Promo Ramadan",
      description: "Restaurant Le Délice, -20% sur plats",
      status: "approved",
      duration: 30,
      type: "ai",
      createdAt: new Date("2026-02-20"),
    },
    {
      id: 2,
      title: "Menu soir",
      description: "Découvrez notre menu du soir",
      status: "approved",
      duration: 30,
      type: "template",
      createdAt: new Date("2026-03-05"),
    },
    {
      id: 3,
      title: "Consultation offerte",
      description: "1ère consultation offerte",
      status: "pending",
      duration: 45,
      type: "upload",
      createdAt: new Date("2026-03-13"),
    },
  ];

  const ads = Array.isArray(myAds?.items) && myAds.items.length > 0 ? myAds.items : demoAds;

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        <PartnerQuickNav />

        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Tv className="h-6 w-6 text-blue-600" />
            Studio Pub
          </h1>
          <Button
            onClick={() => setMode(mode === "list" ? "create" : "list")}
            className="gap-2 bg-purple-600 hover:bg-purple-700"
          >
            {mode === "list" ? (
              <>
                <Plus className="h-4 w-4" />
                Créer une pub
              </>
            ) : (
              "← Mes pubs"
            )}
          </Button>
        </div>

        {mode === "list" ? (
          <div className="space-y-3">
            {ads.map((ad) => {
              const s = STATUS_CONFIG[ad.status] ?? STATUS_CONFIG.pending;
              return (
                <Card key={ad.id}>
                  <CardContent className="py-3 flex items-center gap-3">
                    <div className={`p-2.5 rounded-lg ${s.bg}`}>
                      <Tv className={`h-4 w-4 ${s.color}`} />
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-sm">{ad.title}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {ad.description} · {ad.duration}s · {ad.type === "ai" ? "IA" : ad.type === "template" ? "Template" : "Upload"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={`text-xs ${s.color} ${s.bg} border-0`}>
                        {s.label}
                      </Badge>
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0">
                        <Play className="h-3 w-3" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}

            {ads.length === 0 && (
              <Card>
                <CardContent className="py-8 text-center text-gray-400 dark:text-gray-500">
                  Aucune pub créée
                </CardContent>
              </Card>
            )}
          </div>
        ) : (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Informations de la pub</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {METHOD_OPTIONS.map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      type="button"
                      key={m.key}
                      onClick={() => setMethod(m.key)}
                      className={`p-3 rounded-xl border-2 text-center transition-all ${method === m.key ? "border-purple-500 bg-purple-50" : "border-gray-200 hover:bg-gray-50"}`}
                    >
                      <Icon className={`h-5 w-5 mx-auto mb-1 ${method === m.key ? "text-purple-600" : "text-gray-500"}`} />
                      <p className="text-xs font-semibold">{m.label}</p>
                      <p className="text-xs text-gray-400 dark:text-gray-500">{m.desc}</p>
                    </button>
                  );
                })}
              </div>

              <div>
                <Label htmlFor="ad-title">Titre *</Label>
                <Input
                  id="ad-title"
                  placeholder="Promo Ramadan"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  className="mt-1"
                />
              </div>

              {method === "ai" && (
                <>
                  <div>
                    <Label htmlFor="ad-description">Description de votre offre *</Label>
                    <Textarea
                      id="ad-description"
                      placeholder="Restaurant Le Délice, spécialité couscous, -20% sur plats à emporter, 71 Av Bourguiba..."
                      value={form.description}
                      onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                      className="mt-1"
                      rows={3}
                    />
                  </div>
                  <div>
                    <Label>Style</Label>
                    <div className="flex gap-2 flex-wrap mt-1">
                      {STYLES.map((s) => (
                        <button
                          type="button"
                          key={s}
                          onClick={() => setForm((f) => ({ ...f, style: s }))}
                          className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${form.style === s ? "bg-purple-600 text-white border-purple-600" : "border-gray-300 hover:bg-gray-50"}`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {method === "template" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {["Classique", "Moderne", "Festif", "Professionnel"].map((t) => (
                    <button
                      type="button"
                      key={t}
                      className="aspect-video bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center cursor-pointer hover:opacity-90 transition-opacity border-2 border-transparent hover:border-purple-400"
                    >
                      <span className="text-white font-bold text-sm">{t}</span>
                    </button>
                  ))}
                </div>
              )}

              {method === "upload" && (
                <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center hover:border-purple-400 transition-colors cursor-pointer">
                  <Upload className="h-10 w-10 mx-auto text-gray-400 dark:text-gray-500 mb-2" />
                  <p className="text-sm font-medium">Glissez votre fichier MP4 ici</p>
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Maximum 100 MB</p>
                  <Button size="sm" variant="outline" className="mt-3" type="button">
                    Parcourir les fichiers
                  </Button>
                </div>
              )}

              <div>
                <Label>Durée</Label>
                <div className="flex gap-2 mt-1 flex-wrap">
                  {DURATIONS.map((d) => (
                    <button
                      type="button"
                      key={d}
                      onClick={() => setForm((f) => ({ ...f, duration: d }))}
                      className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${form.duration === d ? "bg-purple-600 text-white border-purple-600" : "border-gray-300 hover:bg-gray-50"}`}
                    >
                      {d}s
                    </button>
                  ))}
                </div>
              </div>

              {method === "ai" && form.description && (
                <div className="bg-gray-900 rounded-xl p-4 text-white">
                  <p className="text-xs text-gray-400 dark:text-gray-500 mb-2 flex items-center gap-1">
                    <Play className="h-3 w-3" />
                    Aperçu
                  </p>
                  <p className="font-bold text-lg">{form.title || "Votre titre ici"}</p>
                  <p className="text-sm text-gray-300 mt-1">{form.description}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-3">
                    {form.style} · {form.duration}s
                  </p>
                </div>
              )}

              <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm text-gray-600 dark:text-gray-300">
                <div className="flex items-center gap-2 font-medium mb-1">
                  <Clock className="h-4 w-4" />
                  Statut attendu
                </div>
                <p>Après validation, la publicité apparaîtra dans votre liste avec un statut de modération.</p>
                <div className="flex gap-3 mt-3 text-xs">
                  <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-amber-600" /> En attente</span>
                  <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Approuvée</span>
                  <span className="inline-flex items-center gap-1"><XCircle className="h-3.5 w-3.5 text-red-600" /> Refusée</span>
                </div>
              </div>

              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={() => setMode("list")} type="button">
                  Annuler
                </Button>
                <Button
                  className="flex-1 bg-purple-600 hover:bg-purple-700"
                  disabled={createAd.isPending || !form.title}
                  onClick={() =>
                    createAd.mutate({
                      title: form.title,
                      description: form.description,
                      type: method,
                      duration: form.duration,
                      style: form.style,
                    })
                  }
                  type="button"
                >
                  {createAd.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-1" />
                      Envoi...
                    </>
                  ) : (
                    "Valider la pub"
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
