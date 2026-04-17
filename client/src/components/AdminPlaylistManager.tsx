import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Plus, Trash2, GripVertical, Tv, BarChart2 } from "lucide-react";

export default function AdminPlaylistManager() {
  const [selectedCityId, setSelectedCityId] = useState<number | null>(null);
  const [selectedAdId, setSelectedAdId] = useState<number | null>(null);

  // Queries
  const { data: cities } = trpc.cities.list.useQuery();
  const { data: playlist, refetch: refetchPlaylist } = trpc.broadcast.getPlaylistByCity.useQuery(
    { cityId: selectedCityId ?? 0 },
    { enabled: !!selectedCityId }
  );
  const { data: allAds } = trpc.admin.listPendingAds.useQuery();
  const { data: stats } = trpc.admin.getStats.useQuery();

  // Mutations
  const ensurePlaylist = trpc.broadcast.ensurePlaylist.useMutation({
    onSuccess: () => {
      if (selectedCityId) refetchPlaylist();
    },
  });

  const addAdToPlaylist = trpc.broadcast.addAdToPlaylist.useMutation({
    onSuccess: () => {
      toast.success("Publicité ajoutée à la playlist");
      setSelectedAdId(null);
      if (selectedCityId) refetchPlaylist();
    },
    onError: (err: any) => {
      toast.error(err.message || "Erreur lors de l'ajout");
    },
  });

  const removeAdFromPlaylist = trpc.broadcast.removeAdFromPlaylist.useMutation({
    onSuccess: () => {
      toast.success("Publicité supprimée de la playlist");
      if (selectedCityId) refetchPlaylist();
    },
  });

  const reorderPlaylist = trpc.broadcast.reorderPlaylist.useMutation({
    onSuccess: () => {
      toast.success("Playlist réorganisée");
      if (selectedCityId) refetchPlaylist();
    },
  });

  const handleSelectCity = (cityId: number) => {
    setSelectedCityId(cityId);
    ensurePlaylist.mutate({ cityId });
  };

  const handleAddAd = () => {
    if (!selectedCityId || !playlist || !selectedAdId) return;
    addAdToPlaylist.mutate({ playlistId: playlist.id, adId: selectedAdId });
  };

  const handleMoveUp = (index: number) => {
    if (!playlist || index === 0) return;
    const items = [...playlist.items];
    [items[index - 1], items[index]] = [items[index], items[index - 1]];
    reorderPlaylist.mutate({
      playlistId: playlist.id,
      items: items.map((item, i) => ({ adId: item.adId, order: i + 1 })),
    });
  };

  const handleMoveDown = (index: number) => {
    if (!playlist || index === playlist.items.length - 1) return;
    const items = [...playlist.items];
    [items[index], items[index + 1]] = [items[index + 1], items[index]];
    reorderPlaylist.mutate({
      playlistId: playlist.id,
      items: items.map((item, i) => ({ adId: item.adId, order: i + 1 })),
    });
  };

  const approvedAds = (allAds ?? []).filter((ad: any) => ad.status === "approved");

  return (
    <div className="space-y-6">
      <Tabs defaultValue="playlists" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="playlists">Playlists</TabsTrigger>
          <TabsTrigger value="stats">Statistiques</TabsTrigger>
        </TabsList>

        {/* Playlists Tab */}
        <TabsContent value="playlists" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Tv className="h-5 w-5" />
                Sélectionner une ville
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Select value={selectedCityId?.toString() || ""} onValueChange={(val) => handleSelectCity(Number(val))}>
                <SelectTrigger>
                  <SelectValue placeholder="Choisir une ville..." />
                </SelectTrigger>
                <SelectContent>
                  {(cities ?? []).map((city: any) => (
                    <SelectItem key={city.id} value={city.id.toString()}>
                      {city.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {/* Playlist Editor */}
          {selectedCityId && playlist && (
            <Card>
              <CardHeader className="pb-3 flex flex-row items-center justify-between">
                <CardTitle>Playlist de {cities?.find((c: any) => c.id === selectedCityId)?.name}</CardTitle>
                <Badge className="bg-blue-100 text-blue-700">{playlist.items.length} pub(s)</Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Add Ad to Playlist */}
                <div className="flex gap-2">
                  <Select value={selectedAdId?.toString() || ""} onValueChange={(val) => setSelectedAdId(Number(val))}>
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="Ajouter une publicité approuvée..." />
                    </SelectTrigger>
                    <SelectContent>
                      {approvedAds.map((ad: any) => (
                        <SelectItem key={ad.id} value={ad.id.toString()}>
                          {ad.title} ({ad.duration}s) - {ad.partner?.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button onClick={handleAddAd} disabled={!selectedAdId} size="sm">
                    <Plus className="h-4 w-4 mr-1" />
                    Ajouter
                  </Button>
                </div>

                {/* Playlist Items */}
                {playlist.items.length === 0 ? (
                  <p className="text-sm text-gray-500 py-4 text-center">Aucune publicité dans cette playlist</p>
                ) : (
                  <div className="space-y-2">
                    {playlist.items.map((item: any, index: number) => (
                      <div key={item.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <GripVertical className="h-4 w-4 text-gray-400 shrink-0" />
                          <div className="min-w-0">
                            <p className="font-medium text-sm">{item.ad.title}</p>
                            <p className="text-xs text-gray-500">
                              {item.ad.duration}s • {item.ad.partner?.name}
                            </p>
                          </div>
                          <Badge className="bg-green-100 text-green-700 shrink-0">#{item.order}</Badge>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0"
                            onClick={() => handleMoveUp(index)}
                            disabled={index === 0}
                          >
                            ↑
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0"
                            onClick={() => handleMoveDown(index)}
                            disabled={index === playlist.items.length - 1}
                          >
                            ↓
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0 text-red-500"
                            onClick={() => {
                              if (confirm("Supprimer cette publicité de la playlist ?")) {
                                removeAdFromPlaylist.mutate({ playlistItemId: item.id });
                              }
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Stats Tab */}
        <TabsContent value="stats" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <BarChart2 className="h-5 w-5" />
                Statistiques globales
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-blue-50 rounded-lg">
                  <p className="text-2xl font-bold text-blue-600">{stats?.pendingAds ?? 0}</p>
                  <p className="text-xs text-gray-600">Pubs en attente</p>
                </div>
                <div className="p-3 bg-green-50 rounded-lg">
                  <p className="text-2xl font-bold text-green-600">{stats?.partners ?? 0}</p>
                  <p className="text-xs text-gray-600">Partenaires actifs</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
