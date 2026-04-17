/**
 * Composant de protection des routes par rôle.
 * Redirige vers /login si non authentifié, ou vers /dashboard si rôle insuffisant.
 */
import { useAuthContext } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";
import { Redirect } from "wouter";

export default function ProtectedRoute({
  children,
  allowedRoles,
  redirectTo = "/login",
}) {
  const { user, loading } = useAuthContext();

  // Afficher un spinner pendant le chargement
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  // Rediriger vers login si non authentifié
  if (!user) {
    return <Redirect to={redirectTo} />;
  }

  // Vérifier le rôle si des rôles sont spécifiés
  if (allowedRoles && allowedRoles.length > 0) {
    const userRole = user.role;
    if (!allowedRoles.includes(userRole)) {
      // Rediriger vers le dashboard approprié selon le rôle
      if (userRole === "admin")   return <Redirect to="/admin" />;
      if (userRole === "partner") return <Redirect to="/partner/dashboard" />;
      return <Redirect to="/dashboard" />;
    }
  }

  return <>{children}</>;
}
