/**
 * Admin Matrix Viewer — Bloc 11
 * Affiche la matrice Pub/Ville avec impressions et poids
 */

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { Search, Download } from "lucide-react";

export default function AdminMatrixViewer() {
  const { data: matrix, isLoading } = trpc.stats.getAdminMatrix.useQuery();
  const [searchTerm, setSearchTerm] = useState("");

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
        </CardContent>
      </Card>
    );
  }

  const ads = matrix?.ads || [];
  const cities = matrix?.cities || [];

  // Filtrer les pubs
  const filteredAds = ads.filter(ad =>
    ad.adTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
    ad.partner.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Exporter en CSV
  const exportToCSV = () => {
    const headers = ["Pub", "Partenaire", "Budget", ...cities.map(c => c.name)];
    const rows = filteredAds.map(ad => [
      ad.adTitle,
      ad.partner,
      ad.totalPrice,
      ...cities.map(c => {
        const cityData = ad[`city_${c.id}`];
        return cityData ? `${cityData.impressions} imp` : "—";
      })
    ]);

    const csv = [
      headers.join(","),
      ...rows.map(r => r.map(cell => `"${cell}"`).join(","))
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `matrix-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Matrice Pub / Ville</CardTitle>
          <button
            onClick={exportToCSV}
            className="flex items-center gap-2 px-3 py-1.5 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 text-sm font-medium"
          >
            <Download className="h-4 w-4" />
            Exporter CSV
          </button>
        </div>
      </CardHeader>
      <CardContent>
        {/* Barre de recherche */}
        <div className="mb-4 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher une pub ou partenaire…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Tableau scrollable */}
        <div className="overflow-x-auto border rounded-lg">
          <table className="w-full text-sm">
            <thead className="bg-muted border-b sticky top-0">
              <tr>
                <th className="text-left py-3 px-4 font-semibold whitespace-nowrap">Pub</th>
                <th className="text-left py-3 px-4 font-semibold whitespace-nowrap">Partenaire</th>
                <th className="text-right py-3 px-4 font-semibold whitespace-nowrap">Budget</th>
                {cities.map(city => (
                  <th key={city.id} className="text-center py-3 px-3 font-semibold whitespace-nowrap">
                    <div className="text-xs">
                      <div className="font-bold">{city.name}</div>
                      <div className="text-[10px] text-muted-foreground">{city.countryCode}</div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredAds.length === 0 ? (
                <tr>
                  <td colSpan={cities.length + 3} className="text-center py-8 text-muted-foreground">
                    Aucune pub trouvée
                  </td>
                </tr>
              ) : (
                filteredAds.map((ad, idx) => (
                  <tr key={ad.adId} className={idx % 2 === 0 ? "bg-white" : "bg-muted/30"}>
                    <td className="py-3 px-4 font-medium">
                      <div className="max-w-xs truncate">{ad.adTitle}</div>
                    </td>
                    <td className="py-3 px-4 text-muted-foreground">{ad.partner}</td>
                    <td className="text-right py-3 px-4 font-semibold">{ad.totalPrice} DT</td>
                    {cities.map(city => {
                      const cityData = ad[`city_${city.id}`];
                      if (!cityData) {
                        return <td key={city.id} className="text-center py-3 px-3 text-muted-foreground">—</td>;
                      }

                      const impressions = cityData.impressions;
                      const isDisabled = cityData.disabled;

                      return (
                        <td key={city.id} className="text-center py-3 px-3">
                          <div className="flex flex-col items-center gap-1">
                            <Badge
                              variant={isDisabled ? "destructive" : "default"}
                              className="text-xs"
                            >
                              {impressions.toLocaleString()}
                            </Badge>
                            <div className="text-[10px] text-muted-foreground">
                              w:{cityData.weight.toFixed(1)}
                            </div>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Légende */}
        <div className="mt-4 p-3 bg-muted/50 rounded-lg text-xs text-muted-foreground">
          <p className="font-semibold mb-2">Légende :</p>
          <ul className="space-y-1">
            <li>• <strong>Nombre</strong> = Impressions pour cette ville</li>
            <li>• <strong>w:</strong> = Poids de la pub (pour l'algorithme intelligent)</li>
            <li>• <strong>Rouge</strong> = Pub désactivée pour cette ville</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
