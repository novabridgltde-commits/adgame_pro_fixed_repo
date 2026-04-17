import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { getGameQrUrl } from "@/lib/qrcode";
import { toast } from "sonner";
import {
  ChevronLeft,
  ChevronRight,
  QrCode,
  Gift,
  MapPin,
  Calendar,
  Camera,
  RotateCw,
  Plus,
  Trash2,
  Check,
} from "lucide-react";

const GAME_TYPES = [
  { value: "qr_code", label: "QR Code Challenge", desc: "Participation par scan", icon: QrCode },
  { value: "lucky_draw", label: "Lucky Draw", desc: "Tirage au sort automatique", icon: Gift },
  { value: "treasure_hunt", label: "Chasse au trésor", desc: "Parcours et découverte", icon: MapPin },
  { value: "advent_calendar", label: "Calendrier", desc: "Contenu progressif", icon: Calendar },
  { value: "photo_contest", label: "Concours photo", desc: "Soumission photo", icon: Camera },
  { value: "wheel", label: "Roue de la fortune", desc: "Tenter sa chance", icon: RotateCw },
];

const STEPS = ["Modèle", "Informations", "Lots", "Publicité", "Diffusion"];

const CITIES = [
  { id: 1, name: "Tunis Centre" },
  { id: 2, name: "Sfax" },
  { id: 3, name: "Sousse" },
  { id: 4, name: "Bizerte" },
];

export default function GameWizard() {
  const [step, setStep] = useState(0);
  const [, setLocation] = useLocation();
  const [form, setForm] = useState({
    type: "qr_code",
    title: "",
    description: "",
    startDate: "",
    endDate: "",
    participationFrequency: "once",
    winCondition: "random",
    maxParticipations: 1000,
    lots: [{ name: "", quantity: 1, description: "" }],
    associatedAdId: null,
    cities: [1],
    displayFrequency: "10min",
  });

  const { data: myAds } = trpc.ads.getMine.useQuery({});

  const approvedAds = useMemo(
    () => (Array.isArray(myAds?.items) ? myAds.items.filter((ad) => ad.status === "approved") : []),
    [myAds]
  );

  const createGame = trpc.games.create.useMutation({
    onSuccess: (data) => {
      toast.success("Jeu créé et envoyé pour validation !");
      if (data?.id) {
        const qrUrl = getGameQrUrl(data.id);
        toast.success(`QR Code généré : ${qrUrl}`);
      }
      setLocation("/partner/dashboard");
    },
    onError: (e) => toast.error(e.message || "Création impossible"),
  });

  const addLot = () =>
    setForm((f) => ({
      ...f,
      lots: [...f.lots, { name: "", quantity: 1, description: "" }],
    }));

  const removeLot = (index) =>
    setForm((f) => ({
      ...f,
      lots: f.lots.filter((_, idx) => idx !== index),
    }));

  const updateLot = (index, key, value) =>
    setForm((f) => ({
      ...f,
      lots: f.lots.map((lot, idx) => (idx === index ? { ...lot, [key]: value } : lot)),
    }));

  const toggleCity = (id) =>
    setForm((f) => ({
      ...f,
      cities: f.cities.includes(id) ? f.cities.filter((c) => c !== id) : [...f.cities, id],
    }));

  const handleCreate = () => {
    if (!form.title || !form.startDate || !form.endDate) {
      toast.error("Remplissez tous les champs obligatoires");
      return;
    }

    createGame.mutate({
      title: form.title,
      type: form.type,
      startDate: new Date(form.startDate),
      endDate: new Date(form.endDate),
      config: {
        description: form.description,
        participationFrequency: form.participationFrequency,
        winCondition: form.winCondition,
        maxParticipations: Number(form.maxParticipations) || 0,
        lots: form.lots.filter((lot) => lot.name),
        associatedAdId: form.associatedAdId,
        cities: form.cities,
        displayFrequency: form.displayFrequency,
      },
    });
  };

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            type="button"
            onClick={() => (step > 0 ? setStep((s) => s - 1) : setLocation("/partner/dashboard"))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold">Créer un jeu</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Étape {step + 1}/{STEPS.length} — {STEPS[step]}
            </p>
          </div>
        </div>

        <div className="flex gap-1">
          {STEPS.map((label, index) => (
            <div
              key={label}
              className={`flex-1 h-1.5 rounded-full transition-colors ${index <= step ? "bg-purple-600" : "bg-gray-200"}`}
            />
          ))}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{STEPS[step]}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {step === 0 && (
              <div className="space-y-3">
                <p className="font-semibold">Choisissez un modèle de jeu</p>
                {GAME_TYPES.map((gameType) => {
                  const Icon = gameType.icon;
                  return (
                    <button
                      type="button"
                      key={gameType.value}
                      onClick={() => setForm((f) => ({ ...f, type: gameType.value }))}
                      className={`w-full flex items-center gap-3 p-3 rounded-lg border-2 text-left transition-colors ${form.type === gameType.value ? "border-purple-500 bg-purple-50" : "border-gray-200 hover:bg-gray-50"}`}
                    >
                      <Icon className={`h-5 w-5 ${form.type === gameType.value ? "text-purple-600" : "text-gray-500"}`} />
                      <div>
                        <p className="font-medium text-sm">{gameType.label}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{gameType.desc}</p>
                      </div>
                      {form.type === gameType.value && <Check className="h-4 w-4 text-purple-600 ml-auto" />}
                    </button>
                  );
                })}
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <Label htmlFor="game-title">Nom du jeu *</Label>
                  <Input
                    id="game-title"
                    placeholder="iPhone 15 - Tirage au sort"
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="game-description">Description</Label>
                  <Textarea
                    id="game-description"
                    placeholder="Décrivez votre jeu..."
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    className="mt-1"
                    rows={3}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="game-start">Date de début *</Label>
                    <Input
                      id="game-start"
                      type="date"
                      value={form.startDate}
                      onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="game-end">Date de fin *</Label>
                    <Input
                      id="game-end"
                      type="date"
                      value={form.endDate}
                      onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                      className="mt-1"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="game-max">Participations max</Label>
                  <Input
                    id="game-max"
                    type="number"
                    min={1}
                    value={form.maxParticipations}
                    onChange={(e) => setForm((f) => ({ ...f, maxParticipations: Number(e.target.value) || 0 }))}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>Fréquence de participation</Label>
                  <div className="flex gap-2 mt-1 flex-wrap">
                    {["once", "daily", "unlimited"].map((freq) => (
                      <button
                        type="button"
                        key={freq}
                        onClick={() => setForm((f) => ({ ...f, participationFrequency: freq }))}
                        className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${form.participationFrequency === freq ? "bg-purple-600 text-white border-purple-600" : "border-gray-300 hover:bg-gray-50"}`}
                      >
                        {freq === "once" ? "1 fois" : freq === "daily" ? "1 fois/jour" : "Illimitée"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <p className="font-semibold">Définissez les lots à gagner</p>
                {form.lots.map((lot, index) => (
                  <div key={index} className="p-3 border rounded-lg space-y-2 relative">
                    <div className="flex items-center justify-between">
                      <Badge variant="outline">Lot #{index + 1}</Badge>
                      {form.lots.length > 1 && (
                        <Button
                          size="sm"
                          variant="ghost"
                          type="button"
                          onClick={() => removeLot(index)}
                          className="text-red-500 h-6 w-6 p-0"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                    <Input
                      placeholder="Nom du lot"
                      value={lot.name}
                      onChange={(e) => updateLot(index, "name", e.target.value)}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <Input
                        type="number"
                        min={1}
                        placeholder="Quantité"
                        value={lot.quantity}
                        onChange={(e) => updateLot(index, "quantity", Number(e.target.value) || 1)}
                      />
                      <Input
                        placeholder="Description"
                        value={lot.description}
                        onChange={(e) => updateLot(index, "description", e.target.value)}
                      />
                    </div>
                  </div>
                ))}
                <Button variant="outline" type="button" onClick={addLot} className="w-full gap-2">
                  <Plus className="h-4 w-4" />
                  Ajouter un lot
                </Button>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-3">
                <p className="font-semibold">Associer une publicité</p>
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, associatedAdId: null }))}
                  className={`w-full p-3 rounded-lg border-2 text-left text-sm ${!form.associatedAdId ? "border-purple-500 bg-purple-50" : "border-gray-200"}`}
                >
                  Pas de pub associée
                </button>
                {approvedAds.map((ad) => (
                  <button
                    type="button"
                    key={ad.id}
                    onClick={() => setForm((f) => ({ ...f, associatedAdId: ad.id }))}
                    className={`w-full p-3 rounded-lg border-2 text-left transition-colors ${form.associatedAdId === ad.id ? "border-purple-500 bg-purple-50" : "border-gray-200 hover:bg-gray-50"}`}
                  >
                    <p className="text-sm font-medium">{ad.title}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{ad.duration}s · Validée</p>
                  </button>
                ))}
                <Button variant="outline" type="button" className="w-full" onClick={() => setLocation("/partner/ads") }>
                  Voir mes publicités
                </Button>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <div>
                  <p className="font-semibold mb-2">Zones de diffusion</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {CITIES.map((city) => (
                      <div
                        key={city.id}
                        className="flex items-center gap-2 p-2 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800/40 cursor-pointer"
                        onClick={() => toggleCity(city.id)}
                      >
                        <Checkbox checked={form.cities.includes(city.id)} onCheckedChange={() => toggleCity(city.id)} />
                        <Label className="cursor-pointer text-sm">{city.name}</Label>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="font-semibold mb-2">Fréquence d'affichage</p>
                  <div className="flex gap-2 flex-wrap">
                    {["10min", "30min", "1h"].map((freq) => (
                      <button
                        type="button"
                        key={freq}
                        onClick={() => setForm((f) => ({ ...f, displayFrequency: freq }))}
                        className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${form.displayFrequency === freq ? "bg-purple-600 text-white border-purple-600" : "border-gray-300 hover:bg-gray-50"}`}
                      >
                        {freq === "10min" ? "Toutes les 10 min" : freq === "30min" ? "Toutes les 30 min" : "1 fois/heure"}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="bg-purple-50 rounded-lg p-3 border border-purple-200">
                  <p className="text-sm font-medium text-purple-800">Récapitulatif</p>
                  <ul className="text-xs text-purple-700 mt-1 space-y-1">
                    <li>• Jeu : {form.title || "Non renseigné"}</li>
                    <li>• Type : {GAME_TYPES.find((g) => g.value === form.type)?.label}</li>
                    <li>• Lots : {form.lots.filter((lot) => lot.name).length} lot(s)</li>
                    <li>• Villes : {form.cities.length} zone(s)</li>
                  </ul>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex justify-between">
          <Button
            variant="outline"
            type="button"
            onClick={() => (step > 0 ? setStep((s) => s - 1) : setLocation("/partner/dashboard"))}
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            {step === 0 ? "Annuler" : "Retour"}
          </Button>
          {step < STEPS.length - 1 ? (
            <Button type="button" onClick={() => setStep((s) => s + 1)} className="bg-purple-600 hover:bg-purple-700">
              Suivant <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          ) : (
            <Button
              type="button"
              onClick={handleCreate}
              disabled={createGame.isPending}
              className="bg-green-600 hover:bg-green-700"
            >
              {createGame.isPending ? "Création..." : "Créer le jeu"}
            </Button>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
