/**
 * AnalyticsDashboard.tsx
 * Dashboard admin analytics : KPIs, graphiques, alertes, proof of play
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

// ── Helpers ───────────────────────────────────────────────────────────────

function fmt(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function downloadCsv(csv: string, filename: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// ── Sparkbar simple (CSS only) ────────────────────────────────────────────

function Sparkbar({ data, color = "#3b82f6" }: { data: number[]; color?: string }) {
  const max = Math.max(...data, 1);
  return (
    <div className="flex items-end gap-px h-10">
      {data.map((v, i) => (
        <div
          key={i}
          className="flex-1 rounded-t-sm transition-all"
          style={{ height: `${Math.max(4, (v / max) * 40)}px`, backgroundColor: color, opacity: 0.8 }}
        />
      ))}
    </div>
  );
}

// ── KPI Card ──────────────────────────────────────────────────────────────

function KpiCard({ label, value, sub, color = "text-gray-900" }: { label: string; value: string | number; sub?: string; color?: string }) {
  return (
    <Card>
      <CardContent className="pt-4 pb-3">
        <p className={`text-2xl font-black ${color}`}>{value}</p>
        <p className="text-xs font-semibold text-gray-500 mt-0.5">{label}</p>
        {sub && <p className="text-[10px] text-gray-400 mt-0.5">{sub}</p>}
      </CardContent>
    </Card>
  );
}

// ── ONGLET : Vue globale ──────────────────────────────────────────────────

function GlobalTab() {
  const { data, isLoading } = trpc.analytics.getAdminDashboard.useQuery(undefined, { refetchInterval: 60000 });
  const { data: insights }  = trpc.analytics.getSmartInsights.useQuery(undefined, { refetchInterval: 120000 });
  const aggregate = trpc.analytics.runDailyAggregation.useMutation();

  if (isLoading) return <div className="flex justify-center py-16"><div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>;
  if (!data) return null;

  const { kpis, dailyDiffusion, cityAnalytics, topPartners, alerts } = data;

  const last14Days = dailyDiffusion.slice(-14);
  const sparkData  = last14Days.map(d => d.count);

  return (
    <div className="space-y-4">
      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Boxes actives"   value={`${kpis.onlineBoxes} / ${kpis.totalBoxes}`} sub={`${kpis.globalUptimePct}% uptime global`} color="text-green-600" />
        <KpiCard label="Boxes hors ligne" value={kpis.offlineBoxes} color="text-red-500" />
        <KpiCard label="Diffusions 30j"  value={kpis.totalDisplays30d.toLocaleString()} color="text-blue-600" />
        <KpiCard label="Durée totale 30j" value={kpis.totalDuration30dFmt} color="text-purple-600" />
      </div>

      {/* Alertes */}
      {(insights?.alerts?.length > 0 || alerts.length > 0) && (
        <Card className="border-orange-200 bg-orange-50">
          <CardHeader className="pb-2"><CardTitle className="text-sm text-orange-700">⚠️ Alertes ({(insights?.alerts?.length || 0) + alerts.length})</CardTitle></CardHeader>
          <CardContent className="space-y-1 max-h-48 overflow-y-auto">
            {[...(insights?.alerts || []), ...alerts].map((a: any, i: number) => (
              <div key={i} className="flex items-start gap-2 text-xs">
                <span className={`mt-0.5 w-2 h-2 rounded-full shrink-0 ${a.severity === "high" ? "bg-red-500" : "bg-yellow-500"}`} />
                <div>
                  <p className="font-medium text-gray-800">{a.message}</p>
                  {a.detail && <p className="text-gray-500">{a.detail}</p>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Smart Insights */}
      {insights?.insights?.length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">🧠 Smart Insights</CardTitle></CardHeader>
          <CardContent className="space-y-1">
            {insights.insights.map((ins: any, i: number) => (
              <p key={i} className="text-xs text-gray-700">{ins.message}</p>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Graphique diffusions */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">📈 Diffusions journalières (14 derniers jours)</CardTitle></CardHeader>
        <CardContent>
          {sparkData.length > 0 ? (
            <>
              <Sparkbar data={sparkData} color="#3b82f6" />
              <div className="flex justify-between text-[9px] text-gray-400 mt-1">
                <span>{last14Days[0]?.date}</span>
                <span>{last14Days[last14Days.length - 1]?.date}</span>
              </div>
            </>
          ) : <p className="text-xs text-gray-400 text-center py-4">Pas encore de données de diffusion</p>}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Top villes */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">🏙️ Villes (diffusions 30j)</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {cityAnalytics.slice(0, 8).map((c: any) => (
              <div key={c.id} className="flex items-center gap-2">
                <div className="flex-1">
                  <div className="flex justify-between text-xs mb-0.5">
                    <span className="font-medium">{c.name}</span>
                    <span className="text-gray-500">{c.displays} diff. · {c.uptimePct}% uptime</span>
                  </div>
                  <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-500 rounded-full" style={{ width: `${c.uptimePct}%` }} />
                  </div>
                </div>
                <span className="text-[10px] text-gray-400 w-12 text-right">{c.onlineCount}/{c.boxCount} boxes</span>
              </div>
            ))}
            {cityAnalytics.length === 0 && <p className="text-xs text-gray-400 text-center py-4">Aucune ville avec des données</p>}
          </CardContent>
        </Card>

        {/* Top partenaires */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">🤝 Top Partenaires (durée 30j)</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {topPartners.slice(0, 8).map((p: any, i: number) => (
              <div key={p.partnerId} className="flex items-center justify-between text-xs">
                <span className="font-medium">{i + 1}. {p.name}</span>
                <div className="text-right">
                  <span className="text-purple-600 font-bold">{p.totalDurationFmt}</span>
                  <span className="text-gray-400 ml-2">{p.displays} diff.</span>
                </div>
              </div>
            ))}
            {topPartners.length === 0 && <p className="text-xs text-gray-400 text-center py-4">Aucune donnée partenaire</p>}
          </CardContent>
        </Card>
      </div>

      {/* Cron manuel */}
      <Card className="border-gray-100">
        <CardContent className="py-3 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold">Agrégation quotidienne</p>
            <p className="text-[10px] text-gray-400">Lance le calcul des stats journalières</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => aggregate.mutate({})} disabled={aggregate.isPending}>
            {aggregate.isPending ? "En cours…" : "🔄 Agréger aujourd'hui"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

// ── ONGLET : Boxes ────────────────────────────────────────────────────────

function BoxesTab() {
  const [selectedBox, setSelectedBox] = useState<number | null>(null);
  const { data: boxes, isLoading } = trpc.analytics.getAllBoxesStatus.useQuery(undefined, { refetchInterval: 30000 });
  const { data: boxDetail } = trpc.analytics.getBoxStats.useQuery({ boxId: selectedBox! }, { enabled: !!selectedBox });

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Liste boxes */}
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-gray-600">Toutes les boxes</h3>
        {isLoading && <div className="flex justify-center py-8"><div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>}
        <div className="space-y-1.5 max-h-[600px] overflow-y-auto pr-1">
          {(boxes ?? []).map((box: any) => (
            <div
              key={box.id}
              onClick={() => setSelectedBox(box.id === selectedBox ? null : box.id)}
              className={`p-3 rounded-xl border cursor-pointer transition-all ${selectedBox === box.id ? "border-blue-500 bg-blue-50" : "border-gray-100 hover:border-gray-300 bg-white"}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${box.isOnline ? "bg-green-500 animate-pulse" : "bg-gray-300"}`} />
                  <span className="text-sm font-semibold">{box.name}</span>
                </div>
                <Badge
                  className={`text-[9px] px-1.5 ${box.alertLevel === "high" ? "bg-red-100 text-red-700" : box.alertLevel === "medium" ? "bg-yellow-100 text-yellow-700" : "bg-green-100 text-green-700"}`}
                >
                  {box.uptimePct}% uptime
                </Badge>
              </div>
              <div className="flex items-center gap-3 mt-1 text-[10px] text-gray-500">
                <span className="font-mono">{box.ipAddress || "—"}</span>
                <span>📍 {box.city?.name || "?"}</span>
                {box.boxType && <span>🏥 {box.boxType}</span>}
              </div>
              {box.assignedFluxUrl && (
                <p className="text-[10px] text-purple-500 truncate mt-1">🔗 {box.fluxLabel || box.assignedFluxUrl}</p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Détail box sélectionnée */}
      {selectedBox && boxDetail ? (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-gray-600">📊 Détail — {boxDetail.box.name}</h3>

          {/* Alertes box */}
          {boxDetail.alerts.map((a: any, i: number) => (
            <div key={i} className={`text-xs p-2 rounded-lg border ${a.severity === "high" ? "bg-red-50 border-red-200 text-red-700" : "bg-yellow-50 border-yellow-200 text-yellow-700"}`}>
              ⚠️ {a.message}
            </div>
          ))}

          {/* KPIs */}
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-blue-50 rounded-xl p-3 text-center">
              <p className="text-lg font-black text-blue-600">{boxDetail.summary.uptimePct}%</p>
              <p className="text-[10px] text-gray-500">Uptime 30j</p>
            </div>
            <div className="bg-purple-50 rounded-xl p-3 text-center">
              <p className="text-lg font-black text-purple-600">{boxDetail.summary.totalPlaybackFmt}</p>
              <p className="text-[10px] text-gray-500">Diffusion réelle</p>
            </div>
            <div className="bg-green-50 rounded-xl p-3 text-center">
              <p className="text-lg font-black text-green-600">{boxDetail.summary.totalUptimeFmt}</p>
              <p className="text-[10px] text-gray-500">Temps en ligne</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-3 text-center">
              <p className="text-lg font-black text-gray-600">{boxDetail.summary.playbackCount}</p>
              <p className="text-[10px] text-gray-500">Lectures</p>
            </div>
          </div>

          {/* Top contenus */}
          {boxDetail.topContent.length > 0 && (
            <Card>
              <CardHeader className="pb-1"><CardTitle className="text-xs">Top contenus diffusés</CardTitle></CardHeader>
              <CardContent className="space-y-1">
                {boxDetail.topContent.map((c: any, i: number) => (
                  <div key={i} className="flex justify-between text-xs">
                    <span className="truncate flex-1 text-gray-700">{i + 1}. {c.label}</span>
                    <span className="text-purple-600 font-bold ml-2">{c.formatted}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Lectures récentes */}
          {boxDetail.recentPlaybacks.length > 0 && (
            <Card>
              <CardHeader className="pb-1"><CardTitle className="text-xs">Dernières lectures</CardTitle></CardHeader>
              <CardContent className="space-y-1 max-h-36 overflow-y-auto">
                {boxDetail.recentPlaybacks.map((p: any) => (
                  <div key={p.id} className="text-[10px] flex justify-between text-gray-600">
                    <span className="truncate flex-1">{p.contentLabel || p.contentUrl}</span>
                    <span className="text-gray-400 ml-2 shrink-0">{p.duration ? fmt(p.duration) : "—"}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      ) : (
        <div className="flex items-center justify-center h-48 text-gray-400 text-sm">
          ← Sélectionnez une box pour voir le détail
        </div>
      )}
    </div>
  );
}

// ── ONGLET : Proof of Play ────────────────────────────────────────────────

function ProofOfPlayTab() {
  const [partnerId, setPartnerId] = useState<number | undefined>();
  const [from, setFrom] = useState("");
  const [to,   setTo]   = useState("");

  const { data, isLoading, refetch } = trpc.analytics.getProofOfPlay.useQuery(
    { partnerId, from: from || undefined, to: to || undefined },
    { enabled: false }
  );
  const exportCsv = trpc.analytics.exportProofOfPlayCsv.useQuery(
    { partnerId, from: from || undefined, to: to || undefined },
    { enabled: false }
  );

  const { data: partners } = trpc.admin.listPendingPartners.useQuery();

  return (
    <div className="space-y-4">
      {/* Filtres */}
      <Card>
        <CardContent className="pt-4 space-y-3">
          <h3 className="text-sm font-bold">🔍 Rapport Proof of Play</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-gray-500 block mb-1">Partenaire (optionnel)</label>
              <input
                type="number" placeholder="ID partenaire"
                className="w-full border rounded-lg px-3 py-2 text-sm"
                value={partnerId ?? ""}
                onChange={e => setPartnerId(e.target.value ? Number(e.target.value) : undefined)}
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Du</label>
              <input type="date" className="w-full border rounded-lg px-3 py-2 text-sm" value={from} onChange={e => setFrom(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Au</label>
              <input type="date" className="w-full border rounded-lg px-3 py-2 text-sm" value={to} onChange={e => setTo(e.target.value)} />
            </div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => refetch()} disabled={isLoading}>
              {isLoading ? "Chargement…" : "Générer"}
            </Button>
            {data && (
              <Button size="sm" variant="outline" onClick={async () => {
                const r = await exportCsv.refetch();
                if (r.data?.csv) downloadCsv(r.data.csv, r.data.filename);
              }}>
                ⬇️ Export CSV
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Résumé */}
      {data && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KpiCard label="Diffusions"    value={data.summary.totalDisplays.toLocaleString()} color="text-blue-600" />
            <KpiCard label="Durée totale"  value={data.summary.totalDurationFmt} color="text-purple-600" />
            <KpiCard label="Boxes uniques" value={data.summary.uniqueBoxes} color="text-green-600" />
            <KpiCard label="Villes"        value={data.summary.uniqueCities} color="text-orange-500" />
          </div>

          {/* Tableau */}
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      {["Date", "Heure", "Box", "IP", "Ville", "Contenu", "Durée"].map(h => (
                        <th key={h} className="text-left py-2 px-3 font-semibold text-gray-600">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {data.rows.map((r: any, i: number) => (
                      <tr key={i} className="hover:bg-gray-50">
                        <td className="py-1.5 px-3 text-gray-500">{r.date}</td>
                        <td className="py-1.5 px-3 font-mono text-gray-500">{r.time}</td>
                        <td className="py-1.5 px-3 font-medium">{r.boxName}</td>
                        <td className="py-1.5 px-3 font-mono text-gray-400">{r.boxIp}</td>
                        <td className="py-1.5 px-3">{r.city}</td>
                        <td className="py-1.5 px-3 max-w-[160px] truncate">{r.content}</td>
                        <td className="py-1.5 px-3 font-bold text-purple-600">{r.duration}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {data.rows.length === 0 && (
                  <p className="text-center py-8 text-gray-400 text-sm">Aucune donnée pour cette période</p>
                )}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────

const TABS = [
  { id: "global",  label: "🌐 Vue globale" },
  { id: "boxes",   label: "📺 Boxes" },
  { id: "proof",   label: "💰 Proof of Play" },
] as const;

export default function AnalyticsDashboard() {
  const [tab, setTab] = useState<typeof TABS[number]["id"]>("global");

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-gray-100 rounded-xl w-fit">
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-1.5 text-sm font-semibold rounded-lg transition-all ${tab === t.id ? "bg-white shadow text-gray-900" : "text-gray-500 hover:text-gray-700"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "global" && <GlobalTab />}
      {tab === "boxes"  && <BoxesTab />}
      {tab === "proof"  && <ProofOfPlayTab />}
    </div>
  );
}
