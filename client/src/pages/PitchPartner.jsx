/**
 * PitchPartner — Page de présentation commerciale AdGame
 * Modèle DOOH : box Android dans les commerces + app + jeux
 * Tarification :
 *   350 DT/mois → 3 villes (pack de base)
 *   +100 DT     → chaque ville nationale supplémentaire
 *   +200 DT     → chaque ville internationale (DZ, LY, FR…)
 */
import { useLocation } from "wouter";
import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";

/* ══ DONNÉES ══════════════════════════════════════════════════ */

const ESTABLISHMENTS = [
  { icon:"🏥", label:"Clinique / Médecin",  wait:"20 min",  monthly:"440",  why:"File d'attente captive — attention garantie" },
  { icon:"✂️", label:"Coiffeur / Barbier",  wait:"35 min",  monthly:"390",  why:"Client immobile 30–60 min face à l'écran" },
  { icon:"☕", label:"Café / Restaurant",   wait:"25 min",  monthly:"2 080",why:"Audience répétitive, haute fidélité" },
  { icon:"💊", label:"Pharmacie",           wait:"8 min",   monthly:"600",  why:"File courte, public captif de proximité" },
  { icon:"🏋️", label:"Salle de sport",     wait:"15 min",  monthly:"800",  why:"Vestiaires + attente = forte exposition" },
  { icon:"🏫", label:"Auto-école",          wait:"120 min", monthly:"250",  why:"Cours théoriques = 2h d'attention fixe" },
];

// Calculateur de prix dynamique
function calcPrice(extraNational, extraIntl) {
  return 350 + extraNational * 100 + extraIntl * 200;
}

const COMPARE = [
  { media:"Facebook Ads",  cpm:"8–15 DT",   attn:"3 sec",    ctx:"Scroll distrait",         score:2 },
  { media:"Radio locale",  cpm:"12–20 DT",  attn:"0 visuel", ctx:"Conduite simultanée",     score:2 },
  { media:"Affichage rue", cpm:"5–10 DT",   attn:"2 sec",    ctx:"Passant pressé",          score:3 },
  { media:"AdGame DOOH",   cpm:"~7 DT",     attn:"15 min",   ctx:"Salle d'attente captive", score:5, hi:true },
];

const STEPS = [
  { day:"J+1",  icon:"✍️", title:"Signature",          desc:"Contrat en ligne, accès dashboard immédiat, choix de vos villes" },
  { day:"J+3",  icon:"📦", title:"Installation boxes", desc:"Nos techniciens installent les box Android chez les partenaires — zéro intervention de votre part" },
  { day:"J+7",  icon:"📺", title:"Diffusion live",     desc:"Votre pub tourne en boucle sur tous les écrans. Tableau de bord en temps réel : combien d'écrans diffusent" },
  { day:"J+15", icon:"🎮", title:"Option jeux",        desc:"Activez vos jeux concours sur l'app AdGame — audience mobile additionnelle, 100% gratuite pour vous" },
  { day:"J+30", icon:"📊", title:"Rapport mensuel",    desc:"Vues estimées par établissement, taux d'engagement app, recommandations d'optimisation" },
];

/* ══ CALCULATEUR ══════════════════════════════════════════════ */
function PriceCalculator() {
  const [extNat,  setExtNat]  = useState(0);
  const [extIntl, setExtIntl] = useState(0);
  const [,setLocation] = useLocation();

  const total      = calcPrice(extNat, extIntl);
  const totalCities= 3 + extNat + extIntl;
  const audience   = totalCities * 50 * 1000; // 50 boxes × 1000 pers/box
  const cpm        = ((total / audience) * 1000).toFixed(1);

  return (
    <div className="rounded-3xl overflow-hidden" style={{
      background:"linear-gradient(135deg,rgba(255,45,107,.08),rgba(139,92,246,.08))",
      border:"1.5px solid rgba(255,45,107,.25)",
    }}>
      {/* Titre */}
      <div className="px-6 py-5" style={{borderBottom:"1px solid rgba(255,255,255,.07)"}}>
        <p className="text-xs font-bold text-[#FF2D6B] uppercase tracking-widest mb-1">Calculateur de prix</p>
        <h3 className="text-xl font-black text-[#f2f2f7]" style={{fontFamily:"'Syne',sans-serif"}}>
          Construisez votre couverture
        </h3>
      </div>

      <div className="px-6 py-5 space-y-5">
        {/* Pack de base */}
        <div className="flex items-center justify-between p-4 rounded-2xl"
          style={{background:"rgba(255,45,107,.1)",border:"1px solid rgba(255,45,107,.3)"}}>
          <div>
            <p className="text-sm font-black text-[#f2f2f7]" style={{fontFamily:"'Syne',sans-serif"}}>Pack Essentiel</p>
            <p className="text-xs text-muted-foreground mt-0.5">3 villes · ~150 écrans · ~150 000 vues/mois</p>
          </div>
          <p className="text-2xl font-black text-[#FF2D6B]" style={{fontFamily:"'Syne',sans-serif"}}>350 DT</p>
        </div>

        {/* Villes nationales */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div>
              <p className="text-sm font-semibold text-[#f2f2f7]">🇹🇳 Villes nationales supplémentaires</p>
              <p className="text-xs text-muted-foreground">+100 DT / ville / mois</p>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={()=>setExtNat(Math.max(0,extNat-1))}
                className="w-8 h-8 rounded-xl text-lg font-black text-[#f2f2f7] hover:bg-white/10 transition-colors flex items-center justify-center"
                style={{border:"1px solid rgba(255,255,255,.15)"}}>−</button>
              <span className="text-lg font-black text-[#FFE033] w-6 text-center">{extNat}</span>
              <button onClick={()=>setExtNat(extNat+1)}
                className="w-8 h-8 rounded-xl text-lg font-black text-[#FF2D6B] hover:bg-[#FF2D6B]/10 transition-colors flex items-center justify-center"
                style={{border:"1px solid rgba(255,45,107,.3)"}}>+</button>
            </div>
          </div>
          {extNat > 0 && (
            <p className="text-xs text-right text-[#FFE033] font-bold">+{extNat * 100} DT</p>
          )}
        </div>

        {/* Villes internationales */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div>
              <p className="text-sm font-semibold text-[#f2f2f7]">🌍 Villes internationales</p>
              <p className="text-xs text-muted-foreground">Algérie, Libye, France… +200 DT / ville / mois</p>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={()=>setExtIntl(Math.max(0,extIntl-1))}
                className="w-8 h-8 rounded-xl text-lg font-black text-[#f2f2f7] hover:bg-white/10 transition-colors flex items-center justify-center"
                style={{border:"1px solid rgba(255,255,255,.15)"}}>−</button>
              <span className="text-lg font-black text-[#FFE033] w-6 text-center">{extIntl}</span>
              <button onClick={()=>setExtIntl(extIntl+1)}
                className="w-8 h-8 rounded-xl text-lg font-black text-[#00F5FF] hover:bg-[#00F5FF]/10 transition-colors flex items-center justify-center"
                style={{border:"1px solid rgba(0,245,255,.3)"}}>+</button>
            </div>
          </div>
          {extIntl > 0 && (
            <p className="text-xs text-right text-[#00F5FF] font-bold">+{extIntl * 200} DT</p>
          )}
        </div>

        <div style={{borderTop:"1px solid rgba(255,255,255,.07)"}} />

        {/* Résultat */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Villes couvertes</span>
            <span className="font-bold text-[#f2f2f7]">{totalCities} ville{totalCities>1?"s":""}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Écrans estimés</span>
            <span className="font-bold text-[#f2f2f7]">~{(totalCities*50).toLocaleString()} box</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Audience mensuelle</span>
            <span className="font-bold text-[#FFE033]">~{audience.toLocaleString()} vues</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">CPM (coût pour 1 000 vues)</span>
            <span className="font-bold text-emerald-400">{cpm} DT</span>
          </div>
        </div>

        {/* Total */}
        <div className="flex items-center justify-between p-4 rounded-2xl"
          style={{background:"linear-gradient(135deg,rgba(255,45,107,.15),rgba(139,92,246,.1))",border:"1.5px solid rgba(255,45,107,.35)"}}>
          <p className="text-base font-black text-[#f2f2f7]" style={{fontFamily:"'Syne',sans-serif"}}>Total / mois</p>
          <div className="text-right">
            <p className="text-3xl font-black text-[#FF2D6B]" style={{fontFamily:"'Syne',sans-serif"}}>{total} DT</p>
            <p className="text-xs text-muted-foreground">≈ {Math.round(total/3.3)} €</p>
          </div>
        </div>

        <button onClick={()=>setLocation("/register")}
          className="w-full py-4 rounded-2xl text-sm font-black text-white transition-all hover:opacity-90"
          style={{
            background:"linear-gradient(135deg,#FF2D6B,#8B5CF6)",
            boxShadow:"0 4px 24px rgba(255,45,107,.4)",
            fontFamily:"'Syne',sans-serif",
          }}>
          Démarrer pour {total} DT/mois →
        </button>

        <p className="text-[11px] text-center text-muted-foreground">
          Sans engagement — résiliation à tout moment · Rapport mensuel inclus
        </p>
      </div>
    </div>
  );
}

/* ══ PAGE PRINCIPALE ══════════════════════════════════════════ */
export default function PitchPartner() {
  const [,setLocation] = useLocation();
  const { user }       = useAuth();

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-[#f2f2f7]" style={{fontFamily:"'DM Sans',sans-serif"}}>

      {/* ─── Ambient bg ─── */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -left-40 w-[700px] h-[700px] rounded-full opacity-15"
          style={{background:"radial-gradient(circle,#FF2D6B 0%,transparent 65%)",filter:"blur(80px)"}}/>
        <div className="absolute top-1/2 -right-40 w-[500px] h-[500px] rounded-full opacity-10"
          style={{background:"radial-gradient(circle,#8B5CF6 0%,transparent 65%)",filter:"blur(80px)"}}/>
        <div className="absolute bottom-0 left-1/3 w-[400px] h-[400px] rounded-full opacity-10"
          style={{background:"radial-gradient(circle,#00F5FF 0%,transparent 65%)",filter:"blur(80px)"}}/>
      </div>

      {/* ─── Nav ─── */}
      <nav className="relative z-20 flex items-center justify-between px-6 py-5 max-w-6xl mx-auto">
        <div className="flex items-center gap-2.5 cursor-pointer" onClick={()=>setLocation("/home")}>
          <div className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{background:"linear-gradient(135deg,#FF2D6B,#8B5CF6)",boxShadow:"0 4px 16px rgba(255,45,107,.4)"}}>
            <span className="text-white font-black text-sm">A</span>
          </div>
          <span className="text-xl font-black" style={{fontFamily:"'Syne',sans-serif"}}>
            <span className="text-[#FF2D6B]">Ad</span><span className="text-white">Game</span>
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={()=>setLocation("/login")} className="text-sm font-bold text-[#f2f2f7] hover:text-[#FF2D6B] transition-colors">Connexion</button>
          <button onClick={()=>setLocation("/register")}
            className="px-5 py-2 rounded-xl text-sm font-black text-white transition-all hover:scale-105"
            style={{background:"linear-gradient(135deg,#FF2D6B,#8B5CF6)",boxShadow:"0 4px 12px rgba(255,45,107,.3)"}}>
            S'inscrire
          </button>
        </div>
      </nav>

      {/* ─── Hero ─── */}
      <header className="relative z-10 px-6 pt-12 pb-20 max-w-6xl mx-auto text-center">
        <div className="inline-block px-4 py-1.5 rounded-full bg-[#FF2D6B]/10 border border-[#FF2D6B]/20 text-[#FF2D6B] text-[11px] font-black uppercase tracking-widest mb-6">
          Révolution DOOH en Tunisie
        </div>
        <h1 className="text-4xl md:text-6xl font-black mb-6 leading-[1.1]" style={{fontFamily:"'Syne',sans-serif"}}>
          Diffusez votre publicité là où <br/>
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FF2D6B] via-[#8B5CF6] to-[#00F5FF]">
            l'attention est captive.
          </span>
        </h1>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
          AdGame installe des écrans intelligents dans les salles d'attente, cafés et commerces.
          Touchez vos clients au moment où ils sont les plus réceptifs.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <button onClick={()=>setLocation("/register")}
            className="w-full sm:w-auto px-8 py-4 rounded-2xl text-base font-black text-white transition-all hover:shadow-[0_8px_32px_rgba(255,45,107,.4)]"
            style={{background:"linear-gradient(135deg,#FF2D6B,#8B5CF6)"}}>
            Lancer ma campagne →
          </button>
          <button className="w-full sm:w-auto px-8 py-4 rounded-2xl text-base font-bold text-[#f2f2f7] glass border border-white/10 hover:bg-white/5 transition-all">
            Voir la démo
          </button>
        </div>
      </header>

      {/* ─── Calculator Section ─── */}
      <section className="relative z-10 px-6 py-20 max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <div>
            <h2 className="text-3xl font-black mb-6" style={{fontFamily:"'Syne',sans-serif"}}>
              Un tarif simple, <br/>
              <span className="text-[#00F5FF]">sans frais cachés.</span>
            </h2>
            <div className="space-y-6">
              <div className="flex gap-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center shrink-0 border border-emerald-500/20">
                  <span className="text-xl">✅</span>
                </div>
                <div>
                  <p className="font-bold text-[#f2f2f7]">Zéro matériel à acheter</p>
                  <p className="text-sm text-muted-foreground">Nous fournissons et installons les box Android gratuitement chez nos partenaires.</p>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="w-12 h-12 rounded-2xl bg-blue-500/10 flex items-center justify-center shrink-0 border border-blue-500/20">
                  <span className="text-xl">📈</span>
                </div>
                <div>
                  <p className="font-bold text-[#f2f2f7]">Dashboard temps réel</p>
                  <p className="text-sm text-muted-foreground">Suivez vos diffusions, gérez vos visuels et consultez vos stats 24h/24.</p>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="w-12 h-12 rounded-2xl bg-purple-500/10 flex items-center justify-center shrink-0 border border-purple-500/20">
                  <span className="text-xl">🎮</span>
                </div>
                <div>
                  <p className="font-bold text-[#f2f2f7]">Jeux interactifs inclus</p>
                  <p className="text-sm text-muted-foreground">Engagez l'audience mobile via nos jeux concours (Roue, Quiz, Scratch) sans surcoût.</p>
                </div>
              </div>
            </div>
          </div>

          <PriceCalculator />
        </div>
      </section>

      {/* ─── Establishments ─── */}
      <section className="relative z-10 px-6 py-20 bg-white/[.02] border-y border-white/5">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-black mb-4" style={{fontFamily:"'Syne',sans-serif"}}>Où diffusons-nous ?</h2>
            <p className="text-muted-foreground">Nos écrans sont placés stratégiquement dans des lieux à fort temps d'attente.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {ESTABLISHMENTS.map((e,i)=>(
              <div key={i} className="glass p-6 rounded-3xl border border-white/5 hover:border-[#FF2D6B]/30 transition-all group">
                <div className="text-4xl mb-4 group-hover:scale-110 transition-transform inline-block">{e.icon}</div>
                <h3 className="text-lg font-black mb-1" style={{fontFamily:"'Syne',sans-serif"}}>{e.label}</h3>
                <div className="flex items-center gap-2 mb-4">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20">
                    ⏱️ {e.wait} d'attente moy.
                  </span>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">{e.why}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Comparison ─── */}
      <section className="relative z-10 px-6 py-20 max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-black mb-4" style={{fontFamily:"'Syne',sans-serif"}}>Pourquoi AdGame ?</h2>
          <p className="text-muted-foreground">Comparaison de l'efficacité publicitaire par rapport aux médias classiques.</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10">
                <th className="py-4 px-4 text-xs font-black uppercase tracking-widest text-muted-foreground">Média</th>
                <th className="py-4 px-4 text-xs font-black uppercase tracking-widest text-muted-foreground">CPM Estimé</th>
                <th className="py-4 px-4 text-xs font-black uppercase tracking-widest text-muted-foreground">Attention</th>
                <th className="py-4 px-4 text-xs font-black uppercase tracking-widest text-muted-foreground">Contexte</th>
                <th className="py-4 px-4 text-xs font-black uppercase tracking-widest text-muted-foreground text-center">Efficacité</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE.map((c,i)=>(
                <tr key={i} className={`border-b border-white/5 transition-colors hover:bg-white/[.02] ${c.hi?"bg-[#FF2D6B]/5":""}`}>
                  <td className="py-6 px-4 font-bold text-[#f2f2f7]">{c.media}</td>
                  <td className="py-6 px-4 text-sm">{c.cpm}</td>
                  <td className="py-6 px-4 text-sm font-bold text-[#FFE033]">{c.attn}</td>
                  <td className="py-6 px-4 text-sm text-muted-foreground">{c.ctx}</td>
                  <td className="py-6 px-4 text-center">
                    <div className="flex justify-center gap-0.5">
                      {[...Array(5)].map((_,star)=>(
                        <span key={star} className={star < c.score ? "text-[#FF2D6B]" : "text-white/10"}>★</span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ─── Steps ─── */}
      <section className="relative z-10 px-6 py-20 bg-gradient-to-b from-transparent to-[#FF2D6B]/5">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-black mb-4" style={{fontFamily:"'Syne',sans-serif"}}>Votre campagne en 30 jours</h2>
          </div>

          <div className="space-y-12">
            {STEPS.map((s,i)=>(
              <div key={i} className="flex gap-6 relative">
                {i < STEPS.length-1 && (
                  <div className="absolute left-6 top-12 bottom-[-48px] w-0.5 bg-gradient-to-b from-[#FF2D6B] to-transparent opacity-20" />
                )}
                <div className="w-12 h-12 rounded-2xl bg-[#0a0a0f] border-2 border-[#FF2D6B] flex items-center justify-center shrink-0 z-10 font-black text-xs text-[#FF2D6B]">
                  {s.day}
                </div>
                <div className="pt-1">
                  <h3 className="text-xl font-black mb-2 flex items-center gap-3" style={{fontFamily:"'Syne',sans-serif"}}>
                    <span>{s.icon}</span> {s.title}
                  </h3>
                  <p className="text-muted-foreground leading-relaxed">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── CTA ─── */}
      <section className="relative z-10 px-6 py-32 text-center">
        <div className="max-w-3xl mx-auto p-12 rounded-[40px] border border-[#FF2D6B]/30 relative overflow-hidden"
          style={{background:"radial-gradient(circle at top right, rgba(255,45,107,.15), transparent)"}}>
          <h2 className="text-4xl font-black mb-6" style={{fontFamily:"'Syne',sans-serif"}}>Prêt à dominer votre marché ?</h2>
          <p className="text-lg text-muted-foreground mb-10">
            Rejoignez les marques qui font bouger les lignes en Tunisie. <br/>
            Premier rapport de diffusion offert.
          </p>
          <button onClick={()=>setLocation("/register")}
            className="px-10 py-5 rounded-2xl text-lg font-black text-white transition-all hover:scale-105"
            style={{background:"linear-gradient(135deg,#FF2D6B,#8B5CF6)",boxShadow:"0 8px 32px rgba(255,45,107,.4)"}}>
            Créer mon compte annonceur
          </button>
        </div>
      </section>

      {/* ─── Footer ─── */}
      <footer className="relative z-10 px-6 py-12 border-t border-white/5 text-center">
        <p className="text-xs text-muted-foreground">
          © 2024 AdGame Tunisia · Tous droits réservés. <br/>
          Propulsé par la technologie DOOH-Connect.
        </p>
      </footer>

    </div>
  );
}
