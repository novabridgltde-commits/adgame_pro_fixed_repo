import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { BarChart2, Tv, TrendingUp } from "lucide-react";

/**
 * TVTracker — Display metrics for TV broadcast
 * 
 * Shows:
 * - Total ads broadcast
 * - Broadcast time per city
 * - Partner performance
 */

export default function TVTracker() {
  const [metrics, setMetrics] = useState([]);

  // Query broadcast stats
  const { data: stats } = trpc.broadcast.getStats.useQuery(undefined, {
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  useEffect(() => {
    if (stats) {
      setMetrics(stats);
    }
  }, [stats]);

  const totalAds = metrics.reduce((sum, m) => sum + m.adCount, 0);
  const totalSeconds = metrics.reduce((sum, m) => sum + m.totalSeconds, 0);
  const totalHours = (totalSeconds / 3600).toFixed(1);

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-3">
        
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 mb-2">
              <Tv className="h-4 w-4 text-blue-600" />
              <p className="text-sm text-gray-600 dark:text-gray-400">Total diffusé</p>
            </div>
            <p className="text-2xl font-bold">{totalAds}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">publicités</p>
          </CardContent>
        </Card>

        
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="h-4 w-4 text-green-600" />
              <p className="text-sm text-gray-600 dark:text-gray-400">Temps total</p>
            </div>
            <p className="text-2xl font-bold">{totalHours}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">heures</p>
          </CardContent>
        </Card>

        
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 mb-2">
              <BarChart2 className="h-4 w-4 text-purple-600" />
              <p className="text-sm text-gray-600 dark:text-gray-400">Villes actives</p>
            </div>
            <p className="text-2xl font-bold">{metrics.length}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">en diffusion</p>
          </CardContent>
        </Card>
      </div>

      {/* Per-City Breakdown */}
      
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <BarChart2 className="h-4 w-4" />
            Statistiques par ville
          </CardTitle>
        </CardHeader>
        
          {metrics.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400 py-4 text-center">
              Aucune donnée de diffusion
            </p>
          ) : (
            <div className="space-y-2">
              {metrics.map((metric) => (
                <div key={metric.cityId} className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-900 rounded">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm">{metric.cityName}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {metric.adCount} pub(s) • {(metric.totalSeconds / 60).toFixed(1)} min
                    </p>
                  </div>
                  <Badge className="bg-blue-100 text-blue-700 shrink-0">
                    {metric.adCount}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
