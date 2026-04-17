import { useState, useRef, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { Plus, Upload, Trash2, CheckCircle2, Play, Tv, AlertTriangle, MapPin, Info } from "lucide-react";
import PartnerPlayer from "@/components/PartnerPlayer";

const FLAGS: Record<string, string> = { TN:"🇹🇳", DZ:"🇩🇿", LY:"🇱🇾", FR:"🇫🇷", IT:"🇮🇹", CA:"🇨🇦" };
const COUNTRY_LABELS: Record<string, string> = { TN:"Tunisie", DZ:"Algérie", LY:"Libye", FR:"France", IT:"Italie", CA:"Canada" };
const COUNTRY_ORDER = ["TN","DZ","LY","FR","IT","CA"];
const REGION_ORDER  = ["Grand Tunis","Nord","Cap Bon","Centre-Est","Centre","Centre-Ouest","Sud-Est","Sud-Ouest","Sud"];

function CitySelector({ cities, selected, onChange, price }: {
  cities: any[]; selected: number[]; onChange: (ids: number[]) => void; price: any;
}) {
  const [warn, setWarn] = useState<string|null>(null);

  const grouped = useMemo(() => {
    const map: Record<string,any[]> = {};
    for (const c of cities) { if (!map[c.countryCode]) map[c.countryCode]=[]; map[c.countryCode].push(c); }
    if (map["TN"]) map["TN"].sort((a,b) => {
      const ri = REGION_ORDER.indexOf(a.region??""); const rj = REGION_ORDER.indexOf(b.region??"");
      return (ri===-1?99:ri) - (rj===-1?99:rj) || a.name.localeCompare(b.name);
    });
    return map;
  }, [cities]);

  const toggle = (city: any) => {
    if (!city.isAvailable) {
      setWarn(city.name); setTimeout(() => setWarn(null), 5000); return;
    }
    setWarn(null);
    onChange(selected.includes(city.id) ? selected.filter(id=>id!==city.id) : [...selected, city.id]);
  };

  return (
    <div className="space-y-4">
      {selected.length > 0 && price && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 space-y-1">
          <p className="text-sm font-bold text-emerald-400">
            💰 Prix estimé : <span className="text-lg">{price.totalPrice} DT</span>
          </p>
          <div className="text-xs text-emerald-300/80 space-y-0.5">
            <p>Pack 3 villes TN incluses : 400 DT</p>
            {price.breakdown?.extraNational > 0 && (
              <p>+{price.breakdown.extraNational} ville(s) TN sup. : +{price.breakdown.extraNationalPrice} DT</p>
            )}
            {price.breakdown?.foreignCities > 0 && (
              <p>+{price.breakdown.foreignCities} ville(s) étrangère(s) : +{price.breakdown.foreignCitiesPrice} DT</p>
            )}
          </div>
        </div>
      )}

      {warn && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
          <AlertTriangle className="h-4 w-4 text-amber-400 mt-0.5 shrink-0" />
          <p className="text-xs text-amber-300">
            <strong>{warn}</strong> — Merci de choisir une autre ville. Ce service sera disponible bientôt dans cette région.
          </p>
        </div>
      )}

      {COUNTRY_ORDER.filter(cc => grouped[cc]).map(cc => (
        <div key={cc}>
          <p className="text-xs font-semibold text-muted-foreground mb-2 flex items-center gap-1.5">
            <span className="text-base">{FLAGS[cc]}</span>
            {COUNTRY_LABELS[cc]}
            {cc !== "TN" && <span className="text-[10px] text-amber-400/80 ml-1">+200 DT/ville</span>}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {grouped[cc].map((city: any) => {
              const isSel = selected.includes(city.id);
              const unavail = !city.isAvailable;
              return (
                <button key={city.id} type="button" onClick={() => toggle(city)}
                  className={[
                    "relative flex items-center gap-1.5 px-2.5 py-2 rounded-md border text-xs font-medium transition-all text-left",
                    unavail ? "border-dashed border-gray-600/40 text-gray-500 opacity-60"
                    : isSel  ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                             : "border-border hover:border-primary/50 hover:bg-accent text-foreground",
                  ].join(" ")}
                >
                  <MapPin className="h-3 w-3 shrink-0" />
                  <span className="truncate flex-1">{city.name}</span>
                  {unavail && <span className="text-[9px] text-amber-500/70 shrink-0">bientôt</span>}
                  {isSel && <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {selected.length > 0 && selected.length < 3 && (
        <p className="text-xs text-amber-400/80">
          ⚠ Ajoutez encore {3 - selected.length} ville(s) tunisienne(s) pour utiliser le pack complet à 400 DT
        </p>
      )}
    </div>
  );
}

export default function PartnerAdsManager() {
  const { user } = useAuth();
  const [tab, setTab] = useState("create");
  const [title, setTitle] = useState("");
  const [duration, setDuration] = useState(30);
  const [selectedCities, setSelectedCities] = useState<number[]>([]);
  const [uploading, setUploading] = useState(false);
  const [mediaUrl, setMediaUrl] = useState("");

  const { data: ads, refetch: refetchAds } = trpc.ads.getMine.useQuery({});
  const { data: cities } = trpc.cities.list.useQuery();
  const { data: priceData } = trpc.ads.calculatePrice.useQuery(
    { cityIds: selectedCities },
    { enabled: selectedCities.length > 0 }
  );

  const submitAd = trpc.ads.submitWithCities.useMutation({
    onSuccess: () => {
      toast.success("Publicité créée !"); setTitle(""); setMediaUrl(""); setDuration(30); setSelectedCities([]); refetchAds(); setTab("list");
    },
    onError: (err: any) => toast.error(err.message || "Erreur"),
  });

  const deleteAd = trpc.ads.delete.useMutation({
    onSuccess: () => { toast.success("Supprimée"); refetchAds(); },
  });

  const handleFileUpload = async (file: File) => {
    setUploading(true);
    const fd = new FormData(); fd.append("file", file);
    try {
      const r = await fetch("/api/upload/ad", { method:"POST", body:fd, credentials:"include" });
      if (!r.ok) throw new Error((await r.json()).error || "Erreur upload");
      setMediaUrl((await r.json()).mediaUrl);
      toast.success("Fichier uploadé !");
    } catch (e: any) { toast.error(e.message); }
    finally { setUploading(false); }
  };

  const handleSubmit = () => {
    if (!title.trim())          return toast.error("Titre requis");
    if (!mediaUrl)              return toast.error("Média requis");
    if (selectedCities.length === 0) return toast.error("Sélectionnez au moins une ville");
    submitAd.mutate({ title, mediaUrl, duration, cityIds: selectedCities });
  };

  const statusBadge = (s: string) => ({
    approved: <Badge className="bg-green-100 text-green-700 text-xs">✓ Approuvée</Badge>,
    pending:  <Badge className="bg-yellow-100 text-yellow-700 text-xs">⏳ En attente</Badge>,
    rejected: <Badge className="bg-red-100 text-red-700 text-xs">✗ Rejetée</Badge>,
  }[s] ?? <Badge className="bg-gray-100 text-gray-700 text-xs">Brouillon</Badge>);

  return (
    <Tabs value={tab} onValueChange={setTab} className="space-y-4">
      <TabsList className="grid w-full grid-cols-3">
        <TabsTrigger value="create">➕ Créer</TabsTrigger>
        <TabsTrigger value="list">📋 Mes pubs ({ads?.items?.length ?? 0})</TabsTrigger>
        <TabsTrigger value="lecteur">📺 Lecteur</TabsTrigger>
      </TabsList>

      <TabsContent value="create" className="space-y-4">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Upload className="h-4 w-4"/>Nouvelle publicité</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Fichier média (MP4, WebM, JPEG, PNG, WebP)</Label>
              <div className="mt-1 flex items-center gap-2">
                <Input type="file" accept="video/mp4,video/webm,image/jpeg,image/png,image/webp"
                  onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                  disabled={uploading} className="flex-1" />
                {mediaUrl && <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />}
              </div>
              {uploading && <p className="text-xs text-muted-foreground mt-1">Upload en cours…</p>}
              {mediaUrl && <p className="text-xs text-green-600 mt-1">✓ Média uploadé</p>}
            </div>

            <div>
              <Label>Titre</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex : Promo Été 2026" className="mt-1" />
            </div>

            <div>
              <Label>Durée (secondes)</Label>
              <Input type="number" min={5} max={120} value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="mt-1 w-28" />
            </div>

            <div>
              <Label className="flex items-center gap-1.5 mb-3">
                <Info className="h-3.5 w-3.5" /> Villes de diffusion
                <span className="text-xs font-normal text-muted-foreground ml-1">(pack 3 villes TN = 400 DT)</span>
              </Label>
              <CitySelector cities={cities ?? []} selected={selectedCities} onChange={setSelectedCities} price={priceData ?? null} />
            </div>

            <Button onClick={handleSubmit} disabled={submitAd.isPending || uploading} className="w-full">
              {submitAd.isPending ? "Envoi…" : "Créer la publicité →"}
            </Button>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="list">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Play className="h-4 w-4"/>Mes publicités</CardTitle></CardHeader>
          <CardContent>
            {!ads?.items?.length ? (
              <p className="text-sm text-muted-foreground py-6 text-center">Aucune publicité — créez-en une dans l'onglet "Créer"</p>
            ) : (
              <div className="space-y-2">
                {ads.items.map((ad: any) => (
                  <div key={ad.id} className="flex items-center justify-between p-3 rounded-lg border bg-card gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{ad.title}</p>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <span className="text-xs text-muted-foreground">{ad.duration}s</span>
                        {ad.adCities?.length > 0 && (
                          <span className="text-xs text-muted-foreground truncate max-w-[180px]">
                            {ad.adCities.map((ac: any) => ac.city?.name).filter(Boolean).join(", ")}
                          </span>
                        )}
                        {ad.totalPrice > 0 && <span className="text-xs font-semibold text-emerald-500">{ad.totalPrice} DT</span>}
                        {statusBadge(ad.status)}
                      </div>
                    </div>
                    <Button size="sm" variant="ghost" className="text-red-500 h-7 w-7 p-0 shrink-0"
                      onClick={() => confirm("Supprimer cette publicité ?") && deleteAd.mutate({ id: ad.id })}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="lecteur">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Tv className="h-4 w-4"/>Lecteur publicitaire</CardTitle></CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground mb-4">Diffusez les publicités locales sur votre écran ou page vitrine.</p>
            <PartnerPlayer cityId={(user as any)?.cityId ?? 1} mode="LOCAL" autoplay={false} isEmbedded={false} />
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
