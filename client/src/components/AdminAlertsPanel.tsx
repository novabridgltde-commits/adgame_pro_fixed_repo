/**
 * Admin Alerts Panel — Bloc 11
 * Affiche les alertes système (villes < 2 pubs, pubs inactives, budgets épuisés)
 */

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { AlertCircle, AlertTriangle, Info, Zap } from "lucide-react";

const ALERT_ICONS = {
  LOW_ADS: AlertTriangle,
  INACTIVE_AD: Info,
  BUDGET_EXCEEDED: Zap,
};

const ALERT_COLORS = {
  warning: "bg-yellow-50 border-yellow-200",
  info: "bg-blue-50 border-blue-200",
  alert: "bg-red-50 border-red-200",
};

const BADGE_COLORS = {
  warning: "bg-yellow-100 text-yellow-800",
  info: "bg-blue-100 text-blue-800",
  alert: "bg-red-100 text-red-800",
};

export default function AdminAlertsPanel() {
  const { data: alertsData, isLoading, refetch } = trpc.stats.getAdminAlerts.useQuery();
  const [filterType, setFilterType] = useState<string | null>(null);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
        </CardContent>
      </Card>
    );
  }

  const alerts = alertsData?.alerts || [];
  const byType = alertsData?.byType || {};

  // Filtrer les alertes
  const filteredAlerts = filterType ? alerts.filter(a => a.type === filterType) : alerts;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-red-600" />
            Alertes Système
          </CardTitle>
          <button
            onClick={() => refetch()}
            className="text-xs px-3 py-1.5 bg-muted hover:bg-muted/80 rounded-lg font-medium"
          >
            Rafraîchir
          </button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filtres par type */}
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => setFilterType(null)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
              filterType === null
                ? "bg-primary text-white"
                : "bg-muted hover:bg-muted/80"
            }`}
          >
            Toutes ({alertsData?.total || 0})
          </button>
          <button
            onClick={() => setFilterType("LOW_ADS")}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-1 ${
              filterType === "LOW_ADS"
                ? "bg-yellow-100 text-yellow-800"
                : "bg-muted hover:bg-muted/80"
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            Villes ({byType.LOW_ADS || 0})
          </button>
          <button
            onClick={() => setFilterType("INACTIVE_AD")}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-1 ${
              filterType === "INACTIVE_AD"
                ? "bg-blue-100 text-blue-800"
                : "bg-muted hover:bg-muted/80"
            }`}
          >
            <Info className="h-3.5 w-3.5" />
            Inactives ({byType.INACTIVE_AD || 0})
          </button>
          <button
            onClick={() => setFilterType("BUDGET_EXCEEDED")}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-1 ${
              filterType === "BUDGET_EXCEEDED"
                ? "bg-red-100 text-red-800"
                : "bg-muted hover:bg-muted/80"
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            Budget ({byType.BUDGET_EXCEEDED || 0})
          </button>
        </div>

        {/* Liste des alertes */}
        <div className="space-y-3 max-h-[500px] overflow-y-auto">
          {filteredAlerts.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <AlertCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>Aucune alerte pour ce filtre</p>
            </div>
          ) : (
            filteredAlerts.map((alert, idx) => {
              const Icon = ALERT_ICONS[alert.type as keyof typeof ALERT_ICONS] || AlertCircle;
              const bgColor = ALERT_COLORS[alert.severity as keyof typeof ALERT_COLORS];
              const badgeColor = BADGE_COLORS[alert.severity as keyof typeof BADGE_COLORS];

              return (
                <div
                  key={idx}
                  className={`border rounded-lg p-4 ${bgColor}`}
                >
                  <div className="flex items-start gap-3">
                    <Icon className="h-5 w-5 mt-0.5 flex-shrink-0" />
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-semibold text-sm">
                          {alert.type === "LOW_ADS" && "Couverture insuffisante"}
                          {alert.type === "INACTIVE_AD" && "Pub en attente"}
                          {alert.type === "BUDGET_EXCEEDED" && "Budget dépassé"}
                        </p>
                        <Badge className={badgeColor}>
                          {alert.severity === "warning" && "⚠️ Attention"}
                          {alert.severity === "info" && "ℹ️ Info"}
                          {alert.severity === "alert" && "🚨 Critique"}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mb-2">{alert.message}</p>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        {alert.city && <span>📍 {alert.city}</span>}
                        {alert.adTitle && <span>📺 {alert.adTitle}</span>}
                        {alert.partner && <span>👤 {alert.partner}</span>}
                        <span>{new Date(alert.timestamp).toLocaleDateString("fr-FR")}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Résumé */}
        {filteredAlerts.length > 0 && (
          <div className="mt-4 p-3 bg-muted/50 rounded-lg text-xs text-muted-foreground">
            <p className="font-semibold mb-1">Résumé :</p>
            <p>
              {filteredAlerts.length} alerte(s) détectée(s). Vérifiez régulièrement pour maintenir une couverture optimale.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
