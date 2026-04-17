import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import ErrorBoundary from "./components/ErrorBoundary";
import ProtectedRoute from "./components/ProtectedRoute";
import RoleRedirect from "./components/RoleRedirect";
import { ThemeProvider } from "./contexts/ThemeContext";
import { AuthProvider } from "./contexts/AuthContext";
import { Redirect, Route, Switch } from "wouter";

// Pages auth
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";

// Partner pages
import PartnerDashboard from "./pages/PartnerDashboard";
import PartnerAdsManager from "./components/PartnerAdsManager";
import PartnerProfileSettings from "./pages/PartnerProfileSettings";
import PartnerRewards from "./pages/PartnerRewards";
import Reservations from "./pages/Reservations";
import SocialMediaManager from "./pages/SocialMediaManager";
import Messages from "./pages/Messages";
import PartnerGames from "./pages/PartnerGames";
import FlashDealLauncher from "./pages/FlashDealLauncher";
import AnalyticsDashboard from "./pages/AnalyticsDashboard";

// Game pages
import WheelGame from "./pages/WheelGame";
import LuckyDraw from "./pages/LuckyDraw";
import Quiz from "./pages/Quiz";
import ScratchCard from "./pages/ScratchCard";
import MemoryGame from "./pages/MemoryGame";
import VoteGame from "./pages/VoteGame";
import PhotoContest from "./pages/PhotoContest";
import TreasureHunt from "./pages/TreasureHunt";
import AdventCalendar from "./pages/AdventCalendar";
import QrScanner from "./pages/QrScanner";

// Other pages
import Dashboard from "./pages/Dashboard"; // Correction : Importer le vrai Dashboard Joueur
import Wallet from "./pages/Wallet";
import History from "./pages/History";
import Notifications from "./pages/Notifications";
import RewardsShop from "./pages/RewardsShop";
import AdminPanel from "./pages/AdminPanel";
import Profile from "./pages/Profile";
import ReferralDashboard from "./pages/ReferralDashboard";
import ReferralRedirect from "./components/ReferralRedirect";

// User discovery pages
import Partners from "./pages/Partners";
import PartnerPublicPage from "./pages/PartnerPublicPage";
import Promotions from "./pages/Promotions";
import { Player } from "@/pages/Player";
import PartnerStatsByCity from "@/pages/PartnerStatsByCity";

import PitchPartner from "./pages/PitchPartner";
import Ads from "./pages/Ads";

// Broadcast pages
import BroadcastManagerPage from "./pages/BroadcastManager";
import BroadcastReach from "./pages/BroadcastReach";
import BroadcastStats from "./pages/BroadcastStats";
import BroadcastTV from "./pages/BroadcastTV";
import BroadcastViewer from "./pages/BroadcastViewer";
import TvPlayer from "./pages/TvPlayer";

// Game management
import GameWizard from "./pages/GameWizard";
import GameContracts from "./pages/GameContracts";
import ScratchGame from "./pages/ScratchGame";
import CoverageSelector from "./pages/CoverageSelector";

// Subscription & payments
import SubscriptionManager from "./pages/SubscriptionManager";
import SubscriptionAdmin from "./pages/SubscriptionAdmin";
import PaymentSuccess from "./pages/PaymentSuccess";
import PaymentFailed from "./pages/PaymentFailed";

// Home
import Home from "./pages/Home";

function SimpleNotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground px-4">
      <div className="text-center space-y-3">
        <h1 className="text-3xl font-bold">Page introuvable</h1>
        <p className="text-sm text-muted-foreground">La route demandée n'est pas disponible.</p>
        <a href="/login" className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-primary-foreground">
          Retour à la connexion
        </a>
      </div>
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/"><RoleRedirect /></Route>
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/forgot-password" component={ForgotPassword} />
      <Route path="/reset-password" component={ResetPassword} />
      
      {/* Correction : Utiliser le vrai composant Dashboard pour /dashboard */}
      <Route path="/dashboard">
        <ProtectedRoute><Dashboard /></ProtectedRoute>
      </Route>

      {/* ── Partner routes ─────────────────────────────────────── */}
      <Route path="/partner/dashboard">
        <ProtectedRoute allowedRoles={["partner", "admin"]}><PartnerDashboard /></ProtectedRoute>
      </Route>
      <Route path="/partner/ads">
        <ProtectedRoute allowedRoles={["partner", "admin"]}><PartnerAdsManager /></ProtectedRoute>
      </Route>
      <Route path="/partner/profile">
        <ProtectedRoute allowedRoles={["partner", "admin"]}><PartnerProfileSettings /></ProtectedRoute>
      </Route>
      <Route path="/partner/rewards">
        <ProtectedRoute allowedRoles={["partner", "admin"]}><PartnerRewards /></ProtectedRoute>
      </Route>
      <Route path="/partner/reservations">
        <ProtectedRoute allowedRoles={["partner", "admin"]}><Reservations /></ProtectedRoute>
      </Route>
      <Route path="/partner/social">
        <ProtectedRoute allowedRoles={["partner", "admin"]}><SocialMediaManager /></ProtectedRoute>
      </Route>
      <Route path="/partner/messages">
        <ProtectedRoute allowedRoles={["partner", "admin"]}><Messages /></ProtectedRoute>
      </Route>
      <Route path="/partner/games">
        <ProtectedRoute allowedRoles={["partner", "admin"]}><PartnerGames /></ProtectedRoute>
      </Route>
      <Route path="/partner/flash-deal">
        <ProtectedRoute allowedRoles={["partner", "admin"]}><FlashDealLauncher /></ProtectedRoute>
      </Route>
      <Route path="/partner/analytics">
        <ProtectedRoute allowedRoles={["partner", "admin"]}><AnalyticsDashboard /></ProtectedRoute>
      </Route>

      {/* ── Game routes (sub-nav from partner/games) ──────────── */}
      <Route path="/partner/games/lucky-draw"><ProtectedRoute><LuckyDraw /></ProtectedRoute></Route>
      <Route path="/partner/games/wheel"><ProtectedRoute><WheelGame /></ProtectedRoute></Route>
      <Route path="/partner/games/quiz"><ProtectedRoute><Quiz /></ProtectedRoute></Route>
      <Route path="/partner/games/scratch"><ProtectedRoute><ScratchCard /></ProtectedRoute></Route>
      <Route path="/partner/games/memory"><ProtectedRoute><MemoryGame /></ProtectedRoute></Route>
      <Route path="/partner/games/vote"><ProtectedRoute><VoteGame /></ProtectedRoute></Route>
      <Route path="/partner/games/photo"><ProtectedRoute><PhotoContest /></ProtectedRoute></Route>
      <Route path="/partner/games/qr"><ProtectedRoute><QrScanner /></ProtectedRoute></Route>
      <Route path="/partner/games/treasure"><ProtectedRoute><TreasureHunt /></ProtectedRoute></Route>
      <Route path="/partner/games/advent"><ProtectedRoute><AdventCalendar /></ProtectedRoute></Route>

      {/* ── Public game routes (for users) ───────────────────── */}
      <Route path="/lucky-draw/:gameId"><LuckyDraw /></Route>
      <Route path="/wheel/:gameId"><WheelGame /></Route>
      <Route path="/quiz/:gameId"><Quiz /></Route>
      <Route path="/scratch/:gameId"><ScratchCard /></Route>
      <Route path="/memory"><MemoryGame /></Route>
      <Route path="/vote/:gameId"><VoteGame /></Route>
      <Route path="/photo-contest/:gameId"><PhotoContest /></Route>
      <Route path="/treasure/:gameId"><TreasureHunt /></Route>
      <Route path="/advent/:gameId"><AdventCalendar /></Route>
      <Route path="/qr-scan"><ProtectedRoute><QrScanner /></ProtectedRoute></Route>

      {/* ── User utility routes ───────────────────────────────── */}
      <Route path="/wallet"><ProtectedRoute><Wallet /></ProtectedRoute></Route>
      <Route path="/history"><ProtectedRoute><History /></ProtectedRoute></Route>
      <Route path="/notifications"><ProtectedRoute><Notifications /></ProtectedRoute></Route>
      <Route path="/rewards"><ProtectedRoute><RewardsShop /></ProtectedRoute></Route>
      <Route path="/messages"><ProtectedRoute><Messages /></ProtectedRoute></Route>
      <Route path="/reservations"><ProtectedRoute><Reservations /></ProtectedRoute></Route>
      <Route path="/profile"><ProtectedRoute><Profile /></ProtectedRoute></Route>
      <Route path="/referral"><ProtectedRoute><ReferralDashboard /></ProtectedRoute></Route>
      <Route path="/r/:code"><ReferralRedirect /></Route>

      {/* ── User discovery routes ─────────────────────────────── */}
      <Route path="/partners"><ProtectedRoute><Partners /></ProtectedRoute></Route>
      <Route path="/partner/stats-city">
        <ProtectedRoute allowedRoles={["partner", "admin"]}><PartnerStatsByCity /></ProtectedRoute>
      </Route>
      <Route path="/partner/:userId"><PartnerPublicPage /></Route>
      <Route path="/promotions"><ProtectedRoute><Promotions /></ProtectedRoute></Route>
      <Route path="/player"><Player /></Route>


      <Route path="/pitch"><PitchPartner /></Route>

      {/* ── Broadcast routes ──────────────────────────────────────── */}
      <Route path="/broadcast">
        <ProtectedRoute allowedRoles={["partner", "admin"]}><BroadcastManagerPage /></ProtectedRoute>
      </Route>
      <Route path="/broadcast/reach">
        <ProtectedRoute allowedRoles={["partner", "admin"]}><BroadcastReach /></ProtectedRoute>
      </Route>
      <Route path="/broadcast/stats">
        <ProtectedRoute allowedRoles={["partner", "admin"]}><BroadcastStats /></ProtectedRoute>
      </Route>
      <Route path="/broadcast/tv"><BroadcastTV /></Route>
      <Route path="/broadcast/viewer"><BroadcastViewer /></Route>
      <Route path="/tv"><TvPlayer /></Route>

      {/* ── Game management routes ────────────────────────────────── */}
      <Route path="/partner/games/wizard">
        <ProtectedRoute allowedRoles={["partner", "admin"]}><GameWizard /></ProtectedRoute>
      </Route>
      <Route path="/partner/games/contracts">
        <ProtectedRoute allowedRoles={["partner", "admin"]}><GameContracts /></ProtectedRoute>
      </Route>
      <Route path="/scratch-game/:gameId"><ScratchGame /></Route>
      <Route path="/partner/coverage">
        <ProtectedRoute allowedRoles={["partner", "admin"]}><CoverageSelector /></ProtectedRoute>
      </Route>

      {/* ── Subscription & payment routes ─────────────────────────── */}
      <Route path="/subscription">
        <ProtectedRoute><SubscriptionManager /></ProtectedRoute>
      </Route>
      <Route path="/admin/subscriptions">
        <ProtectedRoute allowedRoles={["admin"]}><SubscriptionAdmin /></ProtectedRoute>
      </Route>
      <Route path="/payment/success"><PaymentSuccess /></Route>
      <Route path="/payment/failed"><PaymentFailed /></Route>

      {/* ── Home landing ──────────────────────────────────────────── */}
      <Route path="/home"><Home /></Route>

      {/* ── Admin ─────────────────────────────────────────────── */}
      <Route path="/admin">
        <ProtectedRoute allowedRoles={["admin"]}><AdminPanel /></ProtectedRoute>
      </Route>

      <Route component={SimpleNotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ThemeProvider defaultTheme="dark" switchable={true}>
          <TooltipProvider>
            <Toaster />
            <Router />
          </TooltipProvider>
        </ThemeProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
