import express from "express";
import crypto from "crypto";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter } from "./routers/index.js";
import { createContext } from "./trpc.js";
import prisma from "./prisma.js";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const isProd = process.env.NODE_ENV === "production";

// Trust proxy for rate limiting behind reverse proxy
app.set('trust proxy', 1);

// ── Security headers ──────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: isProd ? undefined : false, // allow Vite HMR in dev
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));

// ── Rate limiting ─────────────────────────────────────────────

// Global: 300 requests / 15 min per IP
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Trop de requêtes. Réessayez dans quelques minutes." },
}));

// Auth routes: strict limit — 10 attempts / 15 min
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: "Trop de tentatives de connexion. Réessayez dans 15 minutes." },
  skipSuccessfulRequests: true,
});

// Participation: 30 / 10 min (prevents bots)
const participationLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 30,
  message: { error: "Trop de participations. Réessayez dans 10 minutes." },
});

// Upload: 10 fichiers / 15 min par IP (évite les abus de stockage)
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: "Trop d'uploads. Réessayez dans 15 minutes." },
});

// Apply specific limiters on tRPC routes that match auth/participate paths
app.use("/api/trpc/auth.login",         authLimiter);
app.use("/api/trpc/auth.forgotPassword", authLimiter);
app.use("/api/trpc/auth.register",      authLimiter);
app.use("/api/trpc/games.participate",  participationLimiter);

// ── Middleware ─────────────────────────────────────────────────
app.use(express.json({ limit: "10mb" })); // reduced from 50mb — use S3 for large files
// FIX: SESSION_SECRET obligatoire en production
const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret && isProd) {
  console.error("[SECURITY] SESSION_SECRET must be set in production. Generate with: openssl rand -hex 32");
  process.exit(1);
}
app.use(cookieParser(sessionSecret || "adgame-dev-secret-change-in-production"));

const allowedOrigins = [
  process.env.CLIENT_URL,
  "http://localhost:5173",
  "http://localhost:4173",
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl)
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(null, false);
    }
  },
  credentials: true,
}));

// ── OBS Playlist HTTP Route (Native Express) ───────────────────
app.get("/obs/playlist", async (req, res) => {
  try {
    const { cityId, token } = req.query;
    const obsSecret = process.env.OBS_SECRET;
    if (!obsSecret) {
      if (process.env.NODE_ENV === "production") {
        return res.status(503).json({ error: "OBS_SECRET non configuré. Définissez-le dans .env" });
      }
      // Dev uniquement — jamais en prod
      console.warn("[OBS] ⚠️  OBS_SECRET absent — route désactivée. Ajoutez OBS_SECRET dans .env");
      return res.status(503).json({ error: "OBS_SECRET requis" });
    }
    const secret = obsSecret;

    // 1. Vérifier token (timing-safe) — FIX: résultat de timingSafeEqual utilisé
    if (!token) {
      return res.status(401).json({ error: "Token invalide" });
    }
    let obsTokenValid = false;
    try {
      const a = Buffer.from(token);
      const b = Buffer.from(secret);
      obsTokenValid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } catch {
      obsTokenValid = false;
    }
    if (!obsTokenValid) {
      return res.status(401).json({ error: "Token invalide" });
    }

    if (!cityId) {
      return res.status(400).json({ error: "cityId requis" });
    }

    // 2. Charger playlist active de la ville
    const playlist = await prisma.broadcastPlaylist.findFirst({
      where: { cityId: cityId, status: "active" },
      include: {
        items: {
          include: { ad: true },
          orderBy: { position: "asc" }
        }
      }
    });

    if (!playlist) {
      return res.json({ ads: [] });
    }

    // 3. Retourner ads avec mediaUrl + duration
    const ads = playlist.items.map((item) => ({
      id: item.ad.id,
      mediaUrl: item.ad.mediaUrl,
      duration: item.ad.duration
    }));

    res.json({ ads });
  } catch (err) {
    console.error("OBS Playlist error:", err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// ── OBS Broadcast Logging (Native Express) ─────────────────────
app.post("/api/obs/log", async (req, res) => {
  const { adId, cityId, startedAt, endedAt, token } = req.body;
  const obsSecret = process.env.OBS_SECRET;
  if (!obsSecret) {
    return res.status(503).json({ error: "OBS_SECRET non configuré" });
  }
  const secret = obsSecret;

  // 1. Vérifier token (timing-safe) — FIX: résultat de timingSafeEqual utilisé
  if (!token) {
    return res.status(401).json({ error: "Token invalide" });
  }
  let obsLogTokenValid = false;
  try {
    const a = Buffer.from(token);
    const b = Buffer.from(secret);
    obsLogTokenValid = a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    obsLogTokenValid = false;
  }
  if (!obsLogTokenValid) {
    return res.status(401).json({ error: "Token invalide" });
  }

  // 2. Fire-and-forget: on répond tout de suite
  res.status(202).json({ status: "processing" });

  // 3. Traitement asynchrone
  try {
    await prisma.$transaction([
      // Créer le log
      prisma.adBroadcastLog.create({
        data: {
          adId: adId,
          impressions: 1,
          completions: 0
        }
      }),
    ]);
  } catch (err) {
    console.error("❌ OBS Log processing failed:", err);
  }
});

// ── Tracking Event REST (V21 patch) — POST /api/tracking/event ──
app.post("/api/tracking/event", async (req, res) => {
  try {
    const { adId, cityId, type } = req.body;
    // sessionToken généré côté SERVEUR — jamais accepté depuis le client
    const sessionToken = `srv-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    if (!adId || !type) {
      return res.status(400).json({ error: "adId et type sont requis" });
    }
    if (type === "complete") {
      if (cityId) {
        await prisma.adDelivery.updateMany({
          where: { adId: Number(adId), cityId: Number(cityId) },
          data: { impressions: { increment: 1 }, lastPlayedAt: new Date() },
        });
      }
      await prisma.adImpression.create({
        data: {
          adId:         Number(adId),
          cityId:       cityId ? Number(cityId) : null,
          sessionToken,
          watchedSec:   0,
          completed:    true,
          source:       "tv",
        },
      });
    }
    res.json({ ok: true, type });
  } catch (err) {
    console.error("[tracking/event] Error:", err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// ── tRPC API ───────────────────────────────────────────────────
app.use(
  "/api/trpc",
  createExpressMiddleware({
    router: appRouter,
    createContext,
    onError: ({ path, error }) => {
      if (error.code !== "UNAUTHORIZED" && error.code !== "FORBIDDEN") {
        console.error(`❌ tRPC [${path}]:`, error.message);
      }
    },
  })
);

// ── Upload Routes ─────────────────────────────────────────────
import uploadRouter from "./routes/upload.js";
app.use("/api/upload", uploadRouter);

// ── Social Webhooks (Messenger · Instagram · WhatsApp · TikTok) ─
import socialWebhookRouter from "./webhooks/social.js";
// import { startSocialWorker } from "./services/socialService.js";

app.use("/api/webhook", socialWebhookRouter);

// ── Flouci webhook (raw body required for signature check) ─────
app.post("/api/payments/flouci/webhook", express.raw({ type: "application/json" }), async (req, res) => {
  try {
    // ── Vérification de signature ──────────────────────────────
    const appSecret = process.env.FLOUCI_APP_SECRET;
    if (appSecret) {
      const sig = req.headers["x-flouci-signature"];
      if (!sig) {
        console.warn("[Flouci webhook] Missing signature header — rejected");
        return res.status(403).json({ error: "Missing signature" });
      }
      const expected = crypto
        .createHmac("sha256", appSecret)
        .update(req.body)
        .digest("hex");
      let valid = false;
      try { valid = crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected)); } catch (err) {}
      if (!valid) {
        console.warn("[Flouci webhook] Invalid signature — rejected");
        return res.status(403).json({ error: "Invalid signature" });
      }
    } else if (process.env.NODE_ENV === "production") {
      console.error("[Flouci webhook] FLOUCI_APP_SECRET not set — rejecting in production");
      return res.status(500).json({ error: "Payment webhook not configured" });
    }
    // ── Traitement du paiement ─────────────────────────────────
    const body = JSON.parse(req.body.toString());
    const paymentId = body?.payload?.payment_id || body?.payment_id;
    if (!paymentId) return res.status(400).json({ error: "Missing payment_id" });

    const { verifyFlouciPayment } = await import("./services/flouci.js");
    const verification = await verifyFlouciPayment(paymentId);

    if (verification.success && verification.status === "paid") {
      const tx = await prisma.paymentTransaction.findUnique({ where: { flouciPaymentId: paymentId } });
      if (!tx || tx.status === "paid") return res.json({ received: true });

      const { PLANS } = await import("./routers/payments.js");
      const plan = PLANS.find(p => p.id === tx.planId);
      if (!plan) return res.status(404).json({ error: "Plan not found" });

      const nextBillingDate = new Date(Date.now() + 30 * 24 * 3600 * 1000);
      const user = await prisma.user.findUnique({ where: { id: tx.userId } });

      await prisma.$transaction([
        prisma.paymentTransaction.update({
          where: { id: tx.id },
          data: { status: "paid", flouciReceiptId: verification.receiptId, paidAt: new Date() },
        }),
        prisma.subscription.upsert({
          where: { userId: tx.userId },
          create: {
            userId: tx.userId, planId: plan.id, planName: plan.name,
            amount: plan.price, status: "active", nextBillingDate, paidAt: new Date(),
            transactions: { connect: { id: tx.id } },
          },
          update: {
            planId: plan.id, planName: plan.name, amount: plan.price,
            status: "active", nextBillingDate, paidAt: new Date(),
            transactions: { connect: { id: tx.id } },
          },
        }),
      ]);

      if (user) {
        const { sendEmail, paymentSuccessEmail } = await import("./services/email.js");
        sendEmail({
          to: user.email,
          subject: `✅ Paiement confirmé — Plan ${plan.name}`,
          html: paymentSuccessEmail({
            userName: user.name, planName: plan.name, amount: plan.price,
            receiptId: verification.receiptId || "—",
            nextBillingDate: nextBillingDate.toLocaleDateString("fr-TN"),
          }),
        });
      }
    }

    res.json({ received: true });
  } catch (err) {
    console.error("Flouci webhook error:", err);
    res.status(500).json({ error: "Webhook processing failed" });
  }
});

// ── Health check (public — DB ping only, no business data) ───────
app.get("/api/health", async (_, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ status: "error", message: "Database unreachable" });
  }
});

// ── Password reset redirect (dev + production) ─────────────────
app.get("/api/reset-link/:token", async (req, res) => {
  const { token } = req.params;
  const record = await prisma.passwordResetToken.findUnique({ where: { id: token } });
  if (!record || record.expiresAt < new Date()) return res.status(404).send("Token invalide ou expiré");
  res.redirect(`${process.env.CLIENT_URL || "http://localhost:5173"}/reset-password?token=${token}`);
});

// ── Clean expired sessions (every hour) ───────────────────────
setInterval(async () => {
  const deleted = await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  if (deleted.count > 0) console.log(`🧹 Cleaned ${deleted.count} expired sessions`);
}, 3600 * 1000);

// FIX #9 old AdWatchLog entries (> 30 days) to prevent unbounded table growth
setInterval(async () => {
  const cutoff = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const deleted = await prisma.adWatchLog.deleteMany({ where: { createdAt: { lt: cutoff } } });
  if (deleted.count > 0) console.log(`🧹 Cleaned ${deleted.count} old AdWatchLog entries`);
}, 24 * 3600 * 1000);// ── Static files (production + development) ───────────────────────────
const clientDist = path.join(__dirname, "../client/dist");
if (isProd || process.env.SERVE_STATIC === "true") {
  app.use(express.static(clientDist));
  app.get("*", (_, res) => {
    const indexPath = path.join(clientDist, "index.html");
    res.sendFile(indexPath, (err) => {
      if (err) {
        console.error("[Static] Error serving index.html:", err.message);
        res.status(404).json({ error: "Frontend not found. Build with: npm run build" });
      }
    });
  });
}

// ── Local video uploads (served in all envs) ───────────────────
import { mkdirSync } from "fs";
import { checkEmailConfig } from "./services/email.js";
const uploadsDir = path.join(process.cwd(), "uploads");
mkdirSync(uploadsDir, { recursive: true });
app.use("/uploads", express.static(uploadsDir));

// ── Start ──────────────────────────────────────────────────────
const server = app.listen(PORT, async () => {
  try {
    await prisma.$connect();
    console.log("\n╔════════════════════════════════════════════╗");
    console.log("║         🎮 AdGame Pro — Serveur            ║");
    console.log("╚════════════════════════════════════════════╝");
    console.log(`\n  🌐 http://localhost:${PORT}`);
    console.log(`  📡 tRPC: http://localhost:${PORT}/api/trpc`);
    console.log(`  💊 Health: http://localhost:${PORT}/api/health`);
    console.log(`  📺 OBS Playlist http://localhost:${PORT}/obs/playlist?cityId=XXX&token=SECRET`);
    console.log(`  📝 OBS Logging http://localhost:${PORT}/api/obs/log`);
    console.log(`  💳 Flouci webhook /api/payments/flouci/webhook`);
    console.log(`  📱 Social webhook /api/webhook/meta|whatsapp|tiktok`);
    const dbHost = (process.env.DATABASE_URL ?? "localhost").includes("neon.tech")
      ? "Neon (serverless PostgreSQL)"
      : "PostgreSQL local";
    console.log(`  🗄️  Database: ${dbHost}\n`);
    checkEmailConfig();
    // startSocialWorker(); // Worker planification posts sociaux

    // ⚡ Flash Deal Cleanup Cron (Every 60 seconds)
    setInterval(async () => {
      try {
        const expired = await prisma.offer.updateMany({
          where: { 
            isFlashDeal: true, 
            expiresAt: { lt: new Date() }, 
            isActive: true 
          },
          data: { isActive: false }
        });
        if (expired.count > 0) {
          console.log(`[Cron] Expired ${expired.count} flash deals.`);
        }
      } catch (err) {
        console.error("[Cron] Flash deal cleanup error:", err.message);
      }
    }, 60000);

    if (!isProd) {
      console.log("  ⚠️  DEV MODE — emails logged to console, cookies not secure");
      console.log("  📧  Set RESEND_API_KEY or SMTP_* in .env for real emails\n");
    }
  } catch (e) {
    console.error("❌ Cannot connect to PostgreSQL:", e.message);
    console.error("   → Vérifiez DATABASE_URL dans .env");
    console.error("   → Vérifiez que prisma generate a été exécuté");
    process.exit(1);
  }
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`\n❌ Port ${PORT} déjà utilisé.`);
    console.error("   → Libérez le port avec : kill -9 $(lsof -ti :${PORT})");
    console.error(`   → Ou changez PORT dans .env (ex: PORT=3002)\n`);
    process.exit(1);
  } else {
    console.error("❌ Erreur serveur:", err);
    process.exit(1);
  }
});

export default app;
