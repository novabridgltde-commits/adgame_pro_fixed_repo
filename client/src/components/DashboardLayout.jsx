/**
 * DashboardLayout v4 — Menu latéral adaptatif par rôle
 * user       : Accueil, Partenaires, Promos, Boutique, Wallet, Jeux, Notifications, Profil
 * partner    : Dashboard, Jeux & Concours, Pubs TV, Réservations, Messages, Récompenses, Social IA, Stats, Profil
 * advertiser : Dashboard, Mes Pubs, Diffusion TV, Statistiques, Abonnement, Profil
 * admin      : Admin Panel + menus partenaire complets + Abonnements
 */
import { useMemo, useState } from "react";
import { MiniPlayer } from "@/components/MiniPlayer";
import { Link, useLocation } from "wouter";
import {
  LogOut, LayoutDashboard, Tv, Gamepad2, Calendar,
  Share2, Settings, MessageSquare, Bell, Trophy,
  ChevronDown, ChevronRight, Menu, X,
  Shuffle, HelpCircle, Brain, Vote, Camera, Gift,
  MapPin, Star, QrCode, BarChart2, Users, Tag,
  History, Wallet, Shield, CreditCard, Radio, Home,
  Store, Megaphone, CheckCircle2, Play, Zap, TrendingUp,
} from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

// ── Composants de base ────────────────────────────────────────────────────────

function NavLink({ href, label, icon: Icon, badge, indent = false }) {
  const [location] = useLocation();
  const active = location === href || location.startsWith(href + "/");
  return (
    <Link href={href}>
      <a className={[
        "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-all",
        indent ? "ml-4 text-xs" : "",
        active
          ? "bg-purple-600 text-white shadow-sm"
          : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800",
      ].join(" ")}>
        <Icon className={indent ? "h-3.5 w-3.5" : "h-4 w-4"} />
        <span className="flex-1">{label}</span>
        {badge && <Badge className="h-4 min-w-4 px-1 text-[10px] bg-purple-100 text-purple-700">{badge}</Badge>}
      </a>
    </Link>
  );
}

function NavGroup({ label, icon: Icon, children, defaultOpen = false }) {
  const [location] = useLocation();
  const [open, setOpen] = useState(defaultOpen || children.some(c => location.startsWith(c.href)));
  return (
    <div>
      <button onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800 transition-all">
        <Icon className="h-4 w-4" />
        <span className="flex-1 text-left">{label}</span>
        {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
      </button>
      {open && (
        <div className="mt-0.5 space-y-0.5">
          {children.map(item => <NavLink key={item.href} indent {...item} />)}
        </div>
      )}
    </div>
  );
}

const GAMES_SUBMENU = [
  { href: "/partner/games/lucky-draw", label: "Tirage au sort",    icon: Gift },
  { href: "/partner/games/wheel",      label: "Roue de la chance", icon: Shuffle },
  { href: "/partner/games/quiz",       label: "Quiz",              icon: HelpCircle },
  { href: "/partner/games/scratch",    label: "Carte à gratter",   icon: Star },
  { href: "/partner/games/memory",     label: "Jeu de mémoire",    icon: Brain },
  { href: "/partner/games/vote",       label: "Sondage / Vote",    icon: Vote },
  { href: "/partner/games/photo",      label: "Concours Photo",    icon: Camera },
  { href: "/partner/games/qr",         label: "QR Code",           icon: QrCode },
  { href: "/partner/games/treasure",   label: "Chasse au trésor",  icon: MapPin },
];

// ── Menus par rôle ────────────────────────────────────────────────────────────

function UserNav() {
  return (
    <nav className="space-y-0.5 flex-1">
      <NavLink href="/dashboard"      label="Accueil"        icon={Home} />
      <NavLink href="/partners"       label="Partenaires"    icon={Store} />
      <NavLink href="/promotions"     label="Promos"         icon={Tag} />
      <NavLink href="/rewards"        label="Boutique"       icon={Trophy} />
      <NavLink href="/wallet"         label="Wallet"         icon={Wallet} />
      <NavLink href="/history"        label="Historique"     icon={History} />
      <NavLink href="/partners"       label="Jeux"           icon={Gamepad2} />
      <NavLink href="/notifications"  label="Notifications"  icon={Bell} />
      <NavLink href="/referral"       label="🎁 Parrainage"  icon={Gift} />
      <div className="my-2 border-t border-gray-200 dark:border-gray-700" />
      <NavLink href="/profile"        label="Mon Profil"     icon={Settings} />
    </nav>
  );
}

function PartnerNav() {
  return (
    <nav className="space-y-0.5 flex-1">
      <NavLink href="/partner/dashboard"    label="Tableau de bord" icon={LayoutDashboard} />
      <NavGroup label="Jeux & Concours"     icon={Gamepad2}         defaultOpen={false} children={GAMES_SUBMENU} />
      <NavLink href="/partner/ads"          label="Pubs TV"         icon={Tv} />
      <NavLink href="/partner/flash-deal"   label="⚡ Flash Deal"   icon={Zap} />
      <NavLink href="/partner/analytics"    label="📊 Analytics"    icon={TrendingUp} />
      <NavLink href="/partner/reservations" label="Réservations"    icon={Calendar} />
      <NavLink href="/partner/messages"     label="Messages"        icon={MessageSquare} />
      <NavLink href="/partner/rewards"      label="Récompenses"     icon={Trophy} />
      <NavLink href="/partner/social"       label="Social IA"       icon={Share2} />
      <NavLink href="/partner/stats-city"   label="Stats par Ville" icon={BarChart2} />
      <div className="my-2 border-t border-gray-200 dark:border-gray-700" />
      <NavLink href="/partner/profile"      label="Mon Profil"      icon={Settings} />
    </nav>
  );
}

function AdminNav() {
  return (
    <nav className="space-y-0.5 flex-1">
      {/* Admin Panel Principal */}
      <NavLink href="/admin"                label="Dashboard Admin"  icon={Shield} />
      
      {/* Gestion des validations */}
      <NavLink href="/admin#validations"    label="Validations"     icon={CheckCircle2} />
      
      {/* Gestion des utilisateurs */}
      <NavLink href="/admin#users"          label="Utilisateurs"    icon={Users} />
      
      {/* Gestion des Boxes */}
      <NavLink href="/admin#boxes"          label="Boxes"           icon={Radio} />
      
      {/* Gestion des Flux */}
      <NavLink href="/admin#fluxes"         label="Flux Diffusion"  icon={Tv} />
      
      {/* Gestion des Playlists TV */}
      <NavLink href="/admin#playlists"      label="Playlists TV"    icon={BarChart2} />
      
      {/* Lecteur TV */}
      <NavLink href="/admin#lecteur"        label="Lecteur TV"      icon={Play} />
      
      {/* Messages */}
      <NavLink href="/admin#messages"       label="Messages"        icon={MessageSquare} />
      
      {/* Alertes */}
      <NavLink href="/admin#alertes"        label="Alertes"         icon={Bell} />
      
      {/* Matrice */}
      <NavLink href="/admin#matrice"        label="Matrice"         icon={BarChart2} />
      
      {/* Abonnements */}
      <NavLink href="/admin/subscriptions"  label="Abonnements"     icon={CreditCard} />
      
      <div className="my-2 border-t border-gray-200 dark:border-gray-700" />
      <NavLink href="/profile"              label="Mon Profil"      icon={Settings} />
    </nav>
  );
}

// ── Config rôles ──────────────────────────────────────────────────────────────

const ROLE_CFG = {
  user:    { title: "Espace Joueur",     color: "text-pink-500",   badge: "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400" },
  partner: { title: "Espace Partenaire", color: "text-purple-500", badge: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400" },
  admin:   { title: "Administration",    color: "text-orange-500", badge: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400" },
};

// ── Layout principal ──────────────────────────────────────────────────────────

export default function DashboardLayout({ children, title }) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const role = user?.role ?? "user";
  const cfg  = ROLE_CFG[role] ?? ROLE_CFG.user;
  const displayTitle = title ?? cfg.title;

  const NavByRole = useMemo(() => {
    switch (role) {
      case "partner":    return <PartnerNav />;
      case "admin":      return <AdminNav />;
      default:           return <UserNav />;
    }
  }, [role]);

  const SidebarContent = () => (
    <>
      <div className="mb-6 px-1">
        <p className={`text-xs uppercase tracking-[0.2em] font-semibold ${cfg.color}`}>AdGame Pro</p>
        <h1 className="text-lg font-bold mt-0.5">{displayTitle}</h1>
        <p className="mt-1 text-xs text-gray-400 truncate">{user?.name || user?.email || "Utilisateur"}</p>
        <span className={`inline-block mt-1 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${cfg.badge}`}>
          {role}
        </span>
      </div>
      {NavByRole}
      <div className="pt-4 mt-auto">
        <Button variant="outline" className="w-full justify-start gap-2 text-sm" onClick={() => logout?.()}>
          <LogOut className="h-4 w-4" />
          Déconnexion
        </Button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 dark:bg-gray-950 dark:text-gray-100">
      <div className="mx-auto flex min-h-screen max-w-7xl">
        <aside className="hidden md:flex flex-col w-64 shrink-0 border-r bg-white dark:border-gray-800 dark:bg-gray-900 p-4 sticky top-0 h-screen overflow-y-auto">
          <SidebarContent />
        </aside>
        <div className="md:hidden fixed top-0 left-0 right-0 z-40 flex items-center justify-between px-4 py-3 bg-white dark:bg-gray-900 border-b dark:border-gray-800">
          <span className={`font-bold ${cfg.color}`}>AdGame Pro</span>
          <button onClick={() => setMobileOpen(o => !o)}>
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {mobileOpen && (
          <div className="md:hidden fixed inset-0 z-30 flex" onClick={() => setMobileOpen(false)}>
            <div className="w-64 bg-white dark:bg-gray-900 h-full p-4 flex flex-col shadow-xl" onClick={e => e.stopPropagation()}>
              <SidebarContent />
            </div>
            <div className="flex-1 bg-black/30" />
          </div>
        )}
        <main className="flex-1 p-4 md:p-6 mt-12 md:mt-0 overflow-x-hidden">
          {children}
        </main>
      </div>
      <MiniPlayer />
    </div>
  );
}
