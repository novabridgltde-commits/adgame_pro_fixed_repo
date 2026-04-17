/**
 * Partner Stats By City — Bloc 10
 * Affiche les statistiques détaillées par ville avec ROI et performance
 */

import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell
} from "recharts";
import { TrendingUp, MapPin, Eye, CheckCircle2, DollarSign, Target } from "lucide-react";

const COLORS = ["#FF2D6B", "#8B5CF6", "#F59E0B", "#10B981", "#3B82F6", "#EC4899"];

export default function PartnerStatsByCity() {
  const { data: stats, isLoading } = trpc.stats.getStatsByCity.useQuery();

  if (isLoading) {
    return (
      <DashboardLayout title="Stats par Ville">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </DashboardLayout>
    );
  }

  const citiesStats = stats?.citiesStats || [];
  const summary = stats?.summary || {};

  return (
    <DashboardLayout title="Stats par Ville">
      <div className="space-y-6 max-w-7xl mx-auto">
        
        {/* ══ Résumé Global ══ */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <MapPin className="h-4 w-4 text-blue-500" />
                Villes Actives
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{summary.totalCities || 0}</p>
              <p className="text-xs text-muted-foreground mt-1">Villes couvertes</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Eye className="h-4 w-4 text-purple-500" />
                Impressions Totales
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{(summary.totalImpressions || 0).toLocaleString()}</p>
              <p className="text-xs text-muted-foreground mt-1">Vues cumulées</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                Taux Complétion
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{summary.averageCompletionRate || 0}%</p>
              <p className="text-xs text-muted-foreground mt-1">Moyenne globale</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-orange-500" />
                ROI Moyen
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{summary.averageROI || 0}%</p>
              <p className="text-xs text-muted-foreground mt-1">Retour sur investissement</p>
            </CardContent>
          </Card>
        </div>

        {/* ══ Graphiques ══ */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Impressions par ville */}
          <Card>
            <CardHeader>
              <CardTitle>Impressions par Ville</CardTitle>
            </CardHeader>
            <CardContent className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={citiesStats}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="cityName" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="impressions.total" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* ROI par ville */}
          <Card>
            <CardHeader>
              <CardTitle>ROI par Ville</CardTitle>
            </CardHeader>
            <CardContent className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={citiesStats}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="cityName" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Line type="monotone" dataKey="roi" stroke="#FF2D6B" strokeWidth={2} dot={{ fill: "#FF2D6B" }} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* ══ Tableau Détaillé ══ */}
        <Card>
          <CardHeader>
            <CardTitle>Détail par Ville</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b">
                  <tr>
                    <th className="text-left py-2 px-3 font-semibold">Ville</th>
                    <th className="text-right py-2 px-3 font-semibold">Impressions</th>
                    <th className="text-right py-2 px-3 font-semibold">Complétions</th>
                    <th className="text-right py-2 px-3 font-semibold">Taux</th>
                    <th className="text-right py-2 px-3 font-semibold">Budget</th>
                    <th className="text-right py-2 px-3 font-semibold">Revenu Est.</th>
                    <th className="text-right py-2 px-3 font-semibold">ROI</th>
                  </tr>
                </thead>
                <tbody>
                  {citiesStats.map((city, idx) => (
                    <tr key={city.cityId} className="border-b hover:bg-muted/50">
                      <td className="py-3 px-3 font-medium">
                        <div className="flex items-center gap-2">
                          <span className="text-xs bg-muted px-2 py-1 rounded">{city.countryCode}</span>
                          {city.cityName}
                        </div>
                      </td>
                      <td className="text-right py-3 px-3">{city.impressions.total.toLocaleString()}</td>
                      <td className="text-right py-3 px-3">
                        <span className="text-green-600 font-semibold">{city.completions.total.toLocaleString()}</span>
                      </td>
                      <td className="text-right py-3 px-3">
                        <Badge variant="outline">{city.completions.rate}%</Badge>
                      </td>
                      <td className="text-right py-3 px-3">{city.budget.toLocaleString()} DT</td>
                      <td className="text-right py-3 px-3 text-blue-600 font-semibold">
                        {city.estimatedRevenue.toLocaleString()} DT
                      </td>
                      <td className="text-right py-3 px-3">
                        <Badge className={city.roi > 0 ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}>
                          {city.roi}%
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* ══ Résumé Financier ══ */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-green-600" />
              Résumé Financier
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                <p className="text-sm text-muted-foreground mb-1">Budget Total Investi</p>
                <p className="text-2xl font-bold text-blue-600">{summary.totalBudget?.toLocaleString()} DT</p>
              </div>
              <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                <p className="text-sm text-muted-foreground mb-1">Revenu Estimé</p>
                <p className="text-2xl font-bold text-green-600">{summary.totalEstimatedRevenue?.toLocaleString()} DT</p>
              </div>
              <div className="p-4 bg-purple-50 rounded-lg border border-purple-200">
                <p className="text-sm text-muted-foreground mb-1">ROI Moyen</p>
                <p className="text-2xl font-bold text-purple-600">{summary.averageROI}%</p>
              </div>
            </div>
          </CardContent>
        </Card>

      </div>
    </DashboardLayout>
  );
}
