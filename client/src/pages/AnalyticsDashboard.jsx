import React, { useState, useEffect } from "react";
import DashboardLayout from "../components/DashboardLayout";
import { trpc } from "../lib/trpc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  Cell, AreaChart, Area, PieChart, Pie
} from "recharts";
import { 
  TrendingUp, Users, Zap, MapPin, Calendar, Clock, 
  BrainCircuit, ArrowRight, RefreshCw, Trophy, Target,
  FileDown, FileSpreadsheet, FileText, Loader2
} from "lucide-react";
import { exportToPdf, exportToExcel, prepareExcelData } from "../lib/exportService";
import { toast } from "sonner";

const DAYS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const HOURS = Array.from({ length: 24 }, (_, i) => `${i}h`);

export default function AnalyticsDashboard() {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  
  // Polling 30s pour le temps réel
  const { data: stats, isLoading, refetch } = trpc.analytics.getRealtime.useQuery(undefined, {
    refetchInterval: 30000,
    staleTime: 0, // Toujours frais pour le temps réel
    onSuccess: () => {
      setIsRefreshing(false);
    }
  });

  const { data: aiAdvice, isLoading: loadingAi } = trpc.analytics.getWeeklyAdvice.useQuery(undefined, {
    staleTime: 1000 * 60 * 60 * 24 // Cache 24h pour éviter les appels API inutiles
  });

  const handleManualRefresh = () => {
    setIsRefreshing(true);
    refetch();
  };

  const handleExportPdf = async () => {
    setIsExportingPdf(true);
    toast.info("Génération du rapport PDF en cours...");
    try {
      await exportToPdf("analytics-report", `Rapport_AdGame_Pro_${new Date().toISOString().split('T')[0]}.pdf`);
      toast.success("Rapport PDF téléchargé !");
    } catch (error) {
      toast.error("Erreur lors de l'export PDF");
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportExcel = () => {
    setIsExportingExcel(true);
    try {
      const data = prepareExcelData(stats);
      exportToExcel(data, "Analytics", `Donnees_AdGame_Pro_${new Date().toISOString().split('T')[0]}.xlsx`);
      toast.success("Données Excel téléchargées !");
    } catch (error) {
      toast.error("Erreur lors de l'export Excel");
    } finally {
      setIsExportingExcel(false);
    }
  };

  if (isLoading && !stats) {
    return (
      <DashboardLayout title="Analytics Temps Réel">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </DashboardLayout>
    );
  }

  // Préparation des données Heatmap pour Recharts (format plat)
  const heatmapData = [];
  if (stats?.heatmap) {
    stats.heatmap.forEach((dayData, dayIdx) => {
      dayData.forEach((value, hourIdx) => {
        heatmapData.push({
          day: DAYS[dayIdx],
          hour: hourIdx,
          value: value
        });
      });
    });
  }

  return (
    <DashboardLayout title="Analytics Temps Réel">
      <div className="space-y-6" id="analytics-report">
        
        {/* Header avec bouton de rafraîchissement et exports */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h2 className="text-sm text-muted-foreground">Données agrégées sur les 7 derniers jours</h2>
            <p className="text-xs text-emerald-500 flex items-center gap-1 mt-1">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              Mise à jour en direct toutes les 30s
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleExportExcel}
              disabled={isExportingExcel || !stats}
              className="gap-2 border-emerald-500/30 text-emerald-500 hover:bg-emerald-500/10"
            >
              {isExportingExcel ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
              Excel
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleExportPdf}
              disabled={isExportingPdf || !stats}
              className="gap-2 border-red-500/30 text-red-500 hover:bg-red-500/10"
            >
              {isExportingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
              Rapport PDF
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              Actualiser
            </Button>
          </div>
        </div>

        {/* Conseil IA Hebdomadaire */}
        <Card className="border-violet-500/30 bg-violet-500/5 overflow-hidden relative">
          <div className="absolute top-0 right-0 p-4 opacity-10">
            <BrainCircuit className="h-24 w-24 text-violet-500" />
          </div>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2 text-violet-400">
              <BrainCircuit className="h-5 w-5" />
              Conseil Stratégique IA
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loadingAi ? (
              <div className="h-12 flex items-center gap-2 text-muted-foreground animate-pulse">
                <div className="h-4 w-4 bg-violet-500/20 rounded-full" />
                Génération de l'analyse en cours...
              </div>
            ) : (
              <p className="text-sm leading-relaxed italic text-foreground/90">
                "{aiAdvice?.advice}"
              </p>
            )}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Funnel de Conversion */}
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle className="text-md flex items-center gap-2">
                <Target className="h-4 w-4 text-pink-500" />
                Funnel de Conversion
              </CardTitle>
              <CardDescription>Parcours utilisateur (7j)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {stats?.funnel.map((step, i) => (
                <div key={step.label} className="relative">
                  <div className="flex justify-between items-end mb-1">
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{step.label}</span>
                    <span className="text-lg font-bold">{step.value.toLocaleString()}</span>
                  </div>
                  <div className="h-3 w-full bg-secondary rounded-full overflow-hidden">
                    <div 
                      className="h-full transition-all duration-1000" 
                      style={{ 
                        width: `${(step.value / (stats.funnel[0].value || 1)) * 100}%`,
                        backgroundColor: step.color
                      }}
                    />
                  </div>
                  {i < stats.funnel.length - 1 && (
                    <div className="flex justify-center my-1">
                      <div className="text-[10px] text-muted-foreground font-bold">
                        {Math.round((stats.funnel[i+1].value / (step.value || 1)) * 100)}% conversion
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Heatmap Horaire */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-md flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-500" />
                Heatmap d'Affluence
              </CardTitle>
              <CardDescription>Intensité des impressions par jour et heure</CardDescription>
            </CardHeader>
            <CardContent className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={heatmapData.filter(d => d.day === DAYS[new Date().getDay()])}>
                  <defs>
                    <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="hour" fontSize={10} tickFormatter={(h) => `${h}h`} />
                  <YAxis fontSize={10} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1f2937', border: 'none', borderRadius: '8px' }}
                    itemStyle={{ color: '#3b82f6' }}
                  />
                  <Area type="monotone" dataKey="value" stroke="#3b82f6" fillOpacity={1} fill="url(#colorValue)" />
                </AreaChart>
              </ResponsiveContainer>
              <div className="flex justify-center gap-4 mt-2">
                {DAYS.map(day => (
                  <Badge key={day} variant={day === DAYS[new Date().getDay()] ? "default" : "outline"} className="text-[10px]">
                    {day}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Performance par Jeu */}
        <Card>
          <CardHeader>
            <CardTitle className="text-md flex items-center gap-2">
              <Trophy className="h-4 w-4 text-yellow-500" />
              Performance par Jeu
            </CardTitle>
            <CardDescription>Classement par taux de conversion (Vues → Participations)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {stats?.gamePerformance.map((game, i) => (
                <div key={game.id} className="p-4 rounded-xl bg-secondary/30 border border-white/5 space-y-3">
                  <div className="flex justify-between items-start">
                    <Badge className={i === 0 ? "bg-yellow-500/20 text-yellow-500" : "bg-blue-500/20 text-blue-500"}>
                      #{i + 1}
                    </Badge>
                    <div className="text-right">
                      <p className="text-lg font-bold text-emerald-400">{game.conversionRate}%</p>
                      <p className="text-[10px] uppercase text-muted-foreground">Conversion</p>
                    </div>
                  </div>
                  <h4 className="font-bold text-sm truncate">{game.title}</h4>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/5">
                    <div>
                      <p className="text-xs font-bold">{game.views}</p>
                      <p className="text-[10px] text-muted-foreground">Vues</p>
                    </div>
                    <div>
                      <p className="text-xs font-bold">{game.plays}</p>
                      <p className="text-[10px] text-muted-foreground">Joués</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

      </div>
    </DashboardLayout>
  );
}
