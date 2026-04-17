import React, { useState, useEffect, useRef } from "react";
import DashboardLayout from "../components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { trpc } from "../lib/trpc";
import { toast } from "sonner";
import { QrCode, Loader2, Camera, CameraOff, RefreshCw } from "lucide-react";
import { Html5Qrcode } from "html5-qrcode";

export default function QrScanner() {
  const [manualCode, setManualCode] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const scannerRef = useRef(null);
  const [hasCamera, setHasCamera] = useState(true);

  const validateMutation = trpc.games.validateQrCode.useMutation({
    onSuccess: (data) => {
      toast.success(`Validé: ${data.gameName || "Code validé"}`);
      stopScanner();
    },
    onError: (err) => {
      toast.error(err.message);
      // Restart scanning after a short delay if it was an error
      if (isScanning) {
        setTimeout(() => {
          if (isScanning) resumeScanner();
        }, 2000);
      }
    }
  });

  const stopScanner = async () => {
    if (scannerRef.current && scannerRef.current.isScanning) {
      try {
        await scannerRef.current.stop();
        setIsScanning(false);
      } catch (err) {
        console.error("Failed to stop scanner", err);
      }
    }
  };

  const resumeScanner = () => {
    if (scannerRef.current && !scannerRef.current.isScanning) {
      startScanner();
    }
  };

  const startScanner = async () => {
    try {
      const html5QrCode = new Html5Qrcode("reader");
      scannerRef.current = html5QrCode;
      setIsScanning(true);
      
      await html5QrCode.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
        },
        (decodedText) => {
          validateMutation.mutate({ token: decodedText });
          // We don't stop immediately to allow the mutation to finish, 
          // but we can pause or handle it in onSuccess
        },
        (errorMessage) => {
          // parse error, ignore
        }
      );
    } catch (err) {
      console.error("Camera access error", err);
      setHasCamera(false);
      setIsScanning(false);
      toast.error("Impossible d'accéder à la caméra");
    }
  };

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (token) validateMutation.mutate({ token });

    return () => {
      stopScanner();
    };
  }, []);

  return (
    <DashboardLayout title="Scanner QR">
      <div className="max-w-md mx-auto space-y-6">
        <Card className="overflow-hidden border-none bg-white/5 backdrop-blur-xl">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-xl font-bold">
              <Camera className="h-5 w-5 text-[#FF2D6B]" />
              Scanner Caméra
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div 
              id="reader" 
              className={`relative overflow-hidden rounded-2xl bg-black/40 border-2 border-dashed transition-all ${
                isScanning ? "border-[#FF2D6B]/50" : "border-white/10"
              }`}
              style={{ minHeight: "300px" }}
            >
              {!isScanning && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-4">
                  {hasCamera ? (
                    <>
                      <div className="w-16 h-16 rounded-full bg-[#FF2D6B]/20 flex items-center justify-center">
                        <QrCode className="h-8 w-8 text-[#FF2D6B]" />
                      </div>
                      <p className="text-sm text-white/60">
                        Autorisez l'accès à votre caméra pour scanner les codes AdGame.
                      </p>
                      <Button 
                        onClick={startScanner}
                        className="bg-[#FF2D6B] hover:bg-[#ff4d86] text-white rounded-xl px-8"
                      >
                        Activer la caméra
                      </Button>
                    </>
                  ) : (
                    <>
                      <CameraOff className="h-12 w-12 text-white/20 mb-2" />
                      <p className="text-sm text-white/60">
                        Caméra indisponible ou accès refusé.
                      </p>
                    </>
                  )}
                </div>
              )}
            </div>
            
            {isScanning && (
              <Button 
                variant="outline" 
                onClick={stopScanner}
                className="w-full border-white/10 hover:bg-white/5 text-white/70"
              >
                Arrêter la caméra
              </Button>
            )}
          </CardContent>
        </Card>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-white/10"></span>
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-[#0f0f1e] px-2 text-white/40">Ou saisie manuelle</span>
          </div>
        </div>

        <Card className="border-none bg-white/5 backdrop-blur-xl">
          <CardContent className="pt-6 space-y-4">
            <div className="flex gap-2">
              <Input 
                placeholder="Entrez le code manuellement" 
                value={manualCode} 
                onChange={e => setManualCode(e.target.value)}
                className="bg-white/5 border-white/10 focus:border-[#FF2D6B]/50 transition-all rounded-xl"
              />
              <Button 
                onClick={() => validateMutation.mutate({ token: manualCode })} 
                disabled={validateMutation.isPending || !manualCode}
                className="bg-[#FF2D6B] hover:bg-[#ff4d86] text-white rounded-xl"
              >
                {validateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Valider"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
