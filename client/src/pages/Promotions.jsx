/**
 * Promotions — Cycle complet des offres
 * BLOC 1 — Extension sans casser l'existant
 *
 * Fonctionnalités ajoutées :
 *   - Affichage QR code par offre
 *   - Statuts : actif / utilisé / expiré
 *   - Onglet "Mes offres" (offres claimées dans le wallet)
 *   - Validation partenaire via code promo
 */
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { useState } from "react";
import {
  Tag, Search, Copy, CheckCircle2, Clock, Loader2,
  ChevronRight, QrCode, X, Gift, Coins, AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import { generateQrUrl, getPromoQrUrl } from "@/lib/qrcode";

/* ─── Helpers ─────────────────────────────────────────────────────────── */
function getOfferStatus(offer) {
  const now = new Date();
  if (new Date(offer.endDate) < now) return "expire";
  if (!offer.isActive) return "expire";
  return "actif";
}

const STATUS_BADGE = {
  actif:   { label: "Actif",   color: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" },
  utilise: { label: "Utilisé", color: "bg-gray-500/20 text-gray-400 border-gray-500/30" },
  expire:  { label: "Expiré",  color: "bg-red-500/20 text-red-400 border-red-500/30" },
};

const TYPE_LABELS = {
  percentage:      "Réduction %",
  fixed_amount:    "Montant fixe",
  free_item:       "Article offert",
  buy_one_get_one: "1 acheté = 1 offert",
  gift:            "Cadeau",
};

/* ─── Composant QR Modal ──────────────────────────────────────────────── */
function QrModal({ promoCode, title, onClose }) {
  const qrUrl = getPromoQrUrl(promoCode);
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,.75)" }}
      onClick={onClose}
    >
      <div
        className="relative rounded-3xl p-6 max-w-xs w-full text-center"
        style={{ background: "#111118", border: "1px solid rgba(255,255,255,.12)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center"
          style={{ background: "rgba(255,255,255,.08)" }}
        >
          <X className="h-4 w-4 text-white" />
        </button>
        <p className="text-sm font-bold text-[#f2f2f7] mb-1">{title}</p>
        <p className="text-[11px] text-muted-foreground mb-4">Présentez ce QR au partenaire</p>
        <div className="flex justify-center mb-4">
          <img
            src={qrUrl}
            alt={`QR code ${promoCode}`}
            className="rounded-xl"
            style={{ width: 200, height: 200, background: "white", padding: 8 }}
          />
        </div>
        <div
          className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl"
          style={{ background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.1)" }}
        >
          <span className="font-mono font-black text-[#FFE033] tracking-widest text-sm">{promoCode}</span>
          <button
            onClick={() => {
              navigator.clipboard.writeText(promoCode).catch(() => {});
              toast.success("Code copié !");
            }}
          >
            <Copy className="h-3.5 w-3.5 text-muted-foreground" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Page principale ─────────────────────────────────────────────────── */
export default function Promotions() {
  const [, setLocation] = useLocation();
  const [search,     setSearch]     = useState("");
  const [copied,     setCopied]     = useState(null);
  const [qrOffer,    setQrOffer]    = useState(null);
  const [activeTab,  setActiveTab]  = useState("disponibles");
  // Validation partenaire
  const [validateCode, setValidateCode] = useState("");
  const [validateResult, setValidateResult] = useState(null);

  // Fallback : tenter les deux routes (listActive et list)
  const { data: offersActive, isLoading: loadingActive } = trpc.offers.list.useQuery();
  const { data: myOffers,     isLoading: loadingMine }   = trpc.offers.getMyOffers.useQuery();
  const validateMutation = trpc.offers.validateOffer.useMutation({
    onSuccess: (data) => setValidateResult({ ok: true, ...data }),
    onError: (e) => setValidateResult({ ok: false, message: e.message }),
  });

  const offerList = offersActive ?? [];
  const filtered = offerList.filter((o) =>
    o.title.toLowerCase().includes(search.toLowerCase()) ||
    (o.promoCode ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const handleCopy = (code) => {
    navigator.clipboard.writeText(code).catch(() => {});
    setCopied(code);
    toast.success(`Code "${code}" copié !`);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto space-y-4 pb-8">
        {/* ── Header ────────────────────────────────────────────── */}
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Tag className="h-6 w-6 text-[#FF2D6B]" /> Offres & Promotions
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Codes promo exclusifs des commerces partenaires
          </p>
        </div>

        {/* ── Onglets ───────────────────────────────────────────── */}
        <div
          className="flex gap-1 p-1 rounded-2xl"
          style={{ background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.07)" }}
        >
          {[
            ["disponibles", "🏷️ Disponibles"],
            ["mes-offres",  "🎁 Mes offres"],
            ["valider",     "✅ Valider"],
          ].map(([v, l]) => (
            <button
              key={v}
              onClick={() => setActiveTab(v)}
              className={`flex-1 py-2 text-[11px] font-bold rounded-xl transition-all ${
                activeTab === v ? "bg-[#FF2D6B] text-white" : "text-muted-foreground hover:text-[#f2f2f7]"
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        {/* ══ TAB : OFFRES DISPONIBLES ══ */}
        {activeTab === "disponibles" && (
          <>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Rechercher une offre ou un code…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {loadingActive && (
              <div className="flex justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            )}

            {!loadingActive && filtered.length === 0 && (
              <Card>
                <CardContent className="py-12 text-center space-y-3">
                  <Tag className="h-12 w-12 mx-auto text-muted-foreground/30" />
                  <p className="text-muted-foreground">Aucune offre disponible pour le moment</p>
                  <Button variant="outline" onClick={() => setLocation("/partners")}>
                    Voir les partenaires
                  </Button>
                </CardContent>
              </Card>
            )}

            <div className="space-y-3">
              {filtered.map((offer) => {
                const isCopied = copied === offer.promoCode;
                const status = getOfferStatus(offer);
                const badge = STATUS_BADGE[status];
                const isExpiringSoon =
                  offer.endDate &&
                  (new Date(offer.endDate).getTime() - Date.now()) < 7 * 86400000 &&
                  status === "actif";

                return (
                  <div
                    key={offer.id}
                    className="rounded-2xl p-4"
                    style={{
                      background: "#111118",
                      border: "1px solid rgba(255,255,255,.08)",
                      opacity: status === "expire" ? 0.6 : 1,
                    }}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className="p-2.5 rounded-xl shrink-0"
                        style={{ background: "rgba(255,45,107,.1)" }}
                      >
                        <Tag className="h-4 w-4 text-[#FF2D6B]" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <p className="font-semibold text-sm text-[#f2f2f7]">{offer.title}</p>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.color}`}
                          >
                            {badge.label}
                          </span>
                          {isExpiringSoon && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-400 border border-orange-500/30">
                              ⚡ Expire bientôt
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-muted-foreground">
                          {TYPE_LABELS[offer.type] ?? offer.type}
                          {offer.discount > 0 &&
                            ` · ${offer.discount}${offer.type === "percentage" ? "%" : " DT"}`}
                        </p>

                        {offer.endDate && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                            <Clock className="h-3 w-3" />
                            Valable jusqu'au{" "}
                            {new Date(offer.endDate).toLocaleDateString("fr-FR")}
                          </p>
                        )}

                        <p className="text-xs text-muted-foreground mt-0.5">
                          {offer.usageCount} utilisation(s)
                          {offer.usageLimit && ` / ${offer.usageLimit} max`}
                        </p>

                        {/* Code promo + actions */}
                        <div className="flex items-center gap-2 mt-3">
                          <div
                            className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-xl"
                            style={{ background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.1)" }}
                          >
                            <span className="font-mono font-black text-[#FFE033] text-sm tracking-wider">
                              {offer.promoCode}
                            </span>
                          </div>
                          <button
                            onClick={() => handleCopy(offer.promoCode)}
                            className="w-9 h-9 rounded-xl flex items-center justify-center transition-all"
                            style={{
                              background: isCopied ? "rgba(52,211,153,.2)" : "rgba(255,255,255,.06)",
                              border: isCopied ? "1px solid rgba(52,211,153,.4)" : "1px solid rgba(255,255,255,.1)",
                            }}
                            title="Copier le code"
                          >
                            {isCopied
                              ? <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                              : <Copy className="h-4 w-4 text-muted-foreground" />
                            }
                          </button>
                          <button
                            onClick={() => setQrOffer(offer)}
                            className="w-9 h-9 rounded-xl flex items-center justify-center transition-all"
                            style={{
                              background: "rgba(139,92,246,.1)",
                              border: "1px solid rgba(139,92,246,.3)",
                            }}
                            title="Voir le QR code"
                          >
                            <QrCode className="h-4 w-4 text-[#8B5CF6]" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* ══ TAB : MES OFFRES ══ */}
        {activeTab === "mes-offres" && (
          <div className="space-y-3">
            {loadingMine && (
              <div className="flex justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            )}
            {!loadingMine && (!myOffers || myOffers.length === 0) && (
              <div
                className="rounded-2xl p-8 text-center"
                style={{ background: "#111118", border: "1px solid rgba(255,255,255,.08)" }}
              >
                <Gift className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">Vous n'avez pas encore d'offres claimées.</p>
                <button
                  onClick={() => setActiveTab("disponibles")}
                  className="mt-4 px-4 py-2 rounded-xl text-sm font-bold text-white"
                  style={{ background: "linear-gradient(135deg,#FF2D6B,#8B5CF6)" }}
                >
                  Voir les offres disponibles
                </button>
              </div>
            )}
            {(myOffers ?? []).map((o) => {
              const badge = STATUS_BADGE[o.status];
              return (
                <div
                  key={o.id}
                  className="rounded-2xl p-4"
                  style={{
                    background: "#111118",
                    border: "1px solid rgba(255,255,255,.08)",
                    opacity: o.status !== "actif" ? 0.6 : 1,
                  }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-bold text-[#f2f2f7]">{o.title}</p>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.color}`}>
                      {badge.label}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mb-1">
                    Partenaire : {o.partnerName}
                  </p>
                  <p className="text-xs text-muted-foreground mb-3">
                    Obtenu le {new Date(o.createdAt).toLocaleDateString("fr-FR")}
                    {o.usedAt && ` · Utilisé le ${new Date(o.usedAt).toLocaleDateString("fr-FR")}`}
                  </p>
                      {o.status === "actif" && (
                        <div className="flex items-center gap-2">
                          <div
                            className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-xl"
                            style={{ background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.1)" }}
                          >
                            <span className="font-mono font-black text-[#FFE033] text-sm tracking-wider">
                              {o.couponCode}
                            </span>
                          </div>
                          <button
                            onClick={() => handleCopy(o.couponCode)}
                            className="w-9 h-9 rounded-xl flex items-center justify-center transition-all"
                            style={{
                              background: copied === o.couponCode ? "rgba(52,211,153,.2)" : "rgba(255,255,255,.06)",
                              border: copied === o.couponCode ? "1px solid rgba(52,211,153,.4)" : "1px solid rgba(255,255,255,.1)",
                            }}
                            title="Copier le code"
                          >
                            {copied === o.couponCode
                              ? <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                              : <Copy className="h-4 w-4 text-muted-foreground" />
                            }
                          </button>
                          <button
                            onClick={() => setQrOffer({ promoCode: o.couponCode, title: o.title })}
                            className="w-9 h-9 rounded-xl flex items-center justify-center transition-all"
                            style={{ background: "rgba(139,92,246,.1)", border: "1px solid rgba(139,92,246,.3)" }}
                            title="Voir le QR code"
                          >
                            <QrCode className="h-4 w-4 text-[#8B5CF6]" />
                          </button>
                        </div>
                      )}
                </div>
              );
            })}
          </div>
        )}

        {/* ══ TAB : VALIDER (partenaire) ══ */}
        {activeTab === "valider" && (
          <div className="space-y-4">
            <div
              className="rounded-2xl p-4"
              style={{ background: "#111118", border: "1px solid rgba(255,255,255,.08)" }}
            >
              <p className="text-sm font-bold text-[#f2f2f7] mb-3">
                Valider un code promo client
              </p>
              <div className="flex gap-2">
                <Input
                  placeholder="Entrer le code promo…"
                  value={validateCode}
                  onChange={(e) => {
                    setValidateCode(e.target.value.toUpperCase());
                    setValidateResult(null);
                  }}
                  className="font-mono"
                />
                <Button
                  onClick={() => {
                    if (!validateCode.trim()) return;
                    validateMutation.mutate({ promoCode: validateCode.trim() });
                  }}
                  disabled={validateMutation.isPending || !validateCode.trim()}
                >
                  {validateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Valider"}
                </Button>
              </div>

              {validateResult && (
                <div
                  className="mt-3 rounded-xl p-3 flex items-start gap-3"
                  style={{
                    background: validateResult.ok
                      ? "rgba(52,211,153,.1)"
                      : "rgba(239,68,68,.1)",
                    border: validateResult.ok
                      ? "1px solid rgba(52,211,153,.3)"
                      : "1px solid rgba(239,68,68,.3)",
                  }}
                >
                  {validateResult.ok ? (
                    <>
                      <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-bold text-emerald-400">Code valide !</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {validateResult.offer?.title} —{" "}
                          {validateResult.offer?.discount}
                          {validateResult.offer?.type === "percentage" ? "%" : " DT"} de remise
                        </p>
                      </div>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-bold text-red-400">Code invalide</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{validateResult.message}</p>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            <div
              className="rounded-2xl p-4"
              style={{ background: "rgba(255,45,107,.04)", border: "1px solid rgba(255,45,107,.15)" }}
            >
              <p className="text-[11px] text-muted-foreground">
                💡 <strong className="text-[#f2f2f7]">Comment valider ?</strong> Le client présente son QR code ou son code promo. Entrez-le ci-dessus pour vérifier sa validité et appliquer la remise.
              </p>
            </div>
          </div>
        )}

        {/* CTA bas de page */}
        {activeTab === "disponibles" && !loadingActive && offerList.length > 0 && (
          <div
            className="rounded-2xl p-4 flex items-center justify-between gap-3"
            style={{ background: "rgba(139,92,246,.08)", border: "1px solid rgba(139,92,246,.2)" }}
          >
            <div>
              <p className="font-semibold text-sm text-[#f2f2f7]">
                Participez aux jeux pour gagner plus de codes !
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Chaque participation peut débloquer un bon d'achat exclusif
              </p>
            </div>
            <Button
              size="sm"
              className="shrink-0 gap-1.5"
              style={{ background: "linear-gradient(135deg,#FF2D6B,#8B5CF6)" }}
              onClick={() => setLocation("/wheel")}
            >
              Jouer <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>

      {/* ── QR Code Modal ─────────────────────────────────────────── */}
      {qrOffer && (
        <QrModal
          promoCode={qrOffer.promoCode}
          title={qrOffer.title}
          onClose={() => setQrOffer(null)}
        />
      )}
    </DashboardLayout>
  );
}
