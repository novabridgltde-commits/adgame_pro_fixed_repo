import React, { useEffect } from "react";
import { useLocation, useParams } from "wouter";
import { Loader2 } from "lucide-react";

export default function ReferralRedirect() {
  const { code } = useParams();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (code) {
      // Rediriger vers l'inscription avec le code de parrainage
      setLocation(`/register?ref=${code}`);
    } else {
      setLocation("/register");
    }
  }, [code, setLocation]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-blue-600 to-indigo-700 text-white">
      <div className="p-8 bg-white/10 backdrop-blur-md rounded-3xl border border-white/20 text-center space-y-4">
        <Loader2 className="w-12 h-12 animate-spin mx-auto text-blue-200" />
        <h1 className="text-2xl font-black tracking-tight" style={{ fontFamily: "'Syne', sans-serif" }}>
          Redirection en cours...
        </h1>
        <p className="text-blue-100 max-w-xs">
          Nous préparons votre cadeau de bienvenue. Un instant s'il vous plaît !
        </p>
      </div>
    </div>
  );
}
