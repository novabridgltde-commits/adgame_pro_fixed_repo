import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  Store, MapPin, Clock, Phone, Mail, Loader2, CheckCircle
} from "lucide-react";

export default function PartnerProfileSettings() {
  const { user } = useAuth();
  const [tab, setTab] = useState("general");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  // Form state
  const [businessName, setBusinessName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [openingHours, setOpeningHours] = useState("09:00");
  const [closingHours, setClosingHours] = useState("18:00");
  const [latitude, setLatitude] = useState("36.8");
  const [longitude, setLongitude] = useState("10.2");

  // Queries
  const { data: partner } = trpc.partners.getMine.useQuery();

  // Mutations
  const updatePartnerMutation = trpc.partners.updateProfile.useMutation({
    onSuccess: () => {
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    }
  });

  useEffect(() => {
    if (partner) {
      setBusinessName(partner.businessName || "");
      setAddress(partner.address || "");
      setPhone(partner.phone || "");
      setEmail(partner.email || "");
      setOpeningHours(partner.openingHours || "09:00");
      setClosingHours(partner.closingHours || "18:00");
      setLatitude(partner.latitude?.toString() || "36.8");
      setLongitude(partner.longitude?.toString() || "10.2");
    }
  }, [partner]);

  const handleSave = async () => {
    setLoading(true);
    try {
      await updatePartnerMutation.mutateAsync({
        businessName,
        address,
        phone,
        email,
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        openingHours: openingHours
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGetLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((position) => {
        setLatitude(position.coords.latitude.toString());
        setLongitude(position.coords.longitude.toString());
      });
    }
  };

  return (
    <DashboardLayout title="Configuration du Profil">
      <div className="space-y-5 max-w-3xl mx-auto">
        <h1 className="text-2xl font-black">Configuration du Profil</h1>

        <Tabs value={tab} onValueChange={setTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="general">Informations générales</TabsTrigger>
            <TabsTrigger value="location">Localisation</TabsTrigger>
          </TabsList>

          <TabsContent value="general" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Store className="h-5 w-5" />
                  Informations de l'établissement
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Nom de l'établissement</label>
                  <Input
                    placeholder="Ex ABC"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Adresse</label>
                  <Input
                    placeholder="Ex: 123 Rue de la Paix, Tunis"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2 flex items-center gap-1">
                      <Phone className="h-4 w-4" />
                      Téléphone
                    </label>
                    <Input
                      placeholder="+216 XX XXX XXX"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2 flex items-center gap-1">
                      <Mail className="h-4 w-4" />
                      Email
                    </label>
                    <Input
                      type="email"
                      placeholder="contact@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2 flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      Heure d'ouverture
                    </label>
                    <Input
                      type="time"
                      value={openingHours}
                      onChange={(e) => setOpeningHours(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2 flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      Heure de fermeture
                    </label>
                    <Input
                      type="time"
                      value={closingHours}
                      onChange={(e) => setClosingHours(e.target.value)}
                    />
                  </div>
                </div>

                {success && (
                  <div className="flex items-center gap-2 p-3 bg-green-500/10 border border-green-500/30 rounded-lg text-green-600">
                    <CheckCircle className="h-4 w-4" />
                    Profil mis à jour avec succès
                  </div>
                )}

                <Button
                  onClick={handleSave}
                  disabled={loading || updatePartnerMutation.isPending}
                  className="w-full"
                >
                  {loading || updatePartnerMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Sauvegarde...
                    </>
                  ) : (
                    "Sauvegarder"
                  )}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="location" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="h-5 w-5" />
                  Localisation sur la carte
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Latitude</label>
                    <Input
                      type="number"
                      step="0.0001"
                      placeholder="36.8"
                      value={latitude}
                      onChange={(e) => setLatitude(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">Longitude</label>
                    <Input
                      type="number"
                      step="0.0001"
                      placeholder="10.2"
                      value={longitude}
                      onChange={(e) => setLongitude(e.target.value)}
                    />
                  </div>
                </div>

                <Button
                  onClick={handleGetLocation}
                  variant="outline"
                  className="w-full"
                >
                  <MapPin className="h-4 w-4 mr-2" />
                  Utiliser ma localisation actuelle
                </Button>

                <div className="border rounded-lg overflow-hidden h-80">
                  <iframe
                    width="100%"
                    height="100%"
                    frameBorder="0"
                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${parseFloat(longitude) - 0.01},${parseFloat(latitude) - 0.01},${parseFloat(longitude) + 0.01},${parseFloat(latitude) + 0.01}&layer=mapnik&marker=${latitude},${longitude}`}
                    style={{ border: 0 }}
                  />
                </div>

                <Button
                  onClick={handleSave}
                  disabled={loading || updatePartnerMutation.isPending}
                  className="w-full"
                >
                  {loading || updatePartnerMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Sauvegarde...
                    </>
                  ) : (
                    "Sauvegarder la localisation"
                  )}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
