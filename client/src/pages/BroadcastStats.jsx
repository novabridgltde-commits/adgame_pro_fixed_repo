import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { BarChart2, Tv, TrendingUp, Clock } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";

/**
 * BroadcastStats — Broadcast metrics dashboard
 * 
 * Shows:
 * - Total ads broadcast
 * - Broadcast time per city
 * - Partner performance (admin view)
 */

export default function BroadcastStats() {
  // Query broadcast stats
  const { data: stats, isLoading } = trpc.broadcast.getStats.useQuery();

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="p-4">Chargement des statistiques...</div>
      </DashboardLayout>
    );
  }

  const metrics = stats ?? [];
  const totalAds = metrics.reduce((sum, m) => sum + m.adCount, 0);
  const totalSeconds = metrics.reduce((sum, m) => sum + m.totalSeconds, 0);
  const totalHours = (totalSeconds / 3600).toFixed(1);

  return (
    <DashboardLayout>
      <div className="p-4 space-y-6">
        {/* Page Title */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <BarChart2 className="h-8 w-8" />
            Statistiques de diffusion
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Suivi des publicités diffusées par ville
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-6 pb-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
                  <Tv className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Total diffusé</p>
              </div>
              <p className="text-3xl font-bold">{totalAds}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">publicités</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6 pb-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2 bg-green-100 dark:bg-green-900 rounded-lg">
                  <Clock className="h-5 w-5 text-green-600 dark:text-green-400" />
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Temps total</p>
              </div>
              <p className="text-3xl font-bold">{totalHours}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">heures</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6 pb-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2 bg-purple-100 dark:bg-purple-900 rounded-lg">
                  <TrendingUp className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Villes actives</p>
              </div>
              <p className="text-3xl font-bold">{metrics.length}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">en diffusion</p>
            </CardContent>
          </Card>
        </div>

        {/* Per-City Breakdown */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <BarChart2 className="h-5 w-5" />
              Statistiques par ville
            </CardTitle>
          </CardHeader>
          <CardContent>
            {metrics.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-gray-500 dark:text-gray-400">
                  Aucune donnée de diffusion disponible
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {metrics.map((metric) => {
                  const percentage = totalAds > 0 ? (metric.adCount / totalAds) * 100 : 0;
                  return (
                    <div
                      key={metric.cityId}
                      className="p-4 bg-gray-50 dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm">{metric.cityName}</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            {metric.adCount} pub(s) • {(metric.totalSeconds / 60).toFixed(1)} min
                          </p>
                        </div>
                        <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300 shrink-0">
                          {percentage.toFixed(0)}%
                        </Badge>
                      </div>
                      {/* Progress bar */}
                      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                        <div
                          className="bg-blue-600 dark:bg-blue-400 h-2 rounded-full transition-all"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Info Box */}
        <Card className="bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800">
          <CardContent className="pt-4 pb-4">
            <p className="text-sm text-blue-900 dark:text-blue-100">
              <strong>💡 Info :</strong> Les statistiques se mettent à jour en temps réel à partir des logs de diffusion OBS.
              Chaque publicité diffusée est enregistrée avec son heure de début et de fin.
            </p>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
