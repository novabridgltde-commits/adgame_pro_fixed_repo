import { router } from "../trpc.js";
import { authRouter } from "./auth.js";
import { adminRouter } from "./admin.js";
import { adsRouter } from "./ads.js";
import { aiRouter } from "./ai.js";
import { broadcastRouter } from "./broadcast.js";
import { gamesRouter } from "./games.js";
import { invoiceRouter } from "./invoice.js";
import { partnerRouter } from "./partner.js";
import { paymentRouter } from "./payments.js";
import { qrRouter } from "./qr.js";
import { reservationsRouter } from "./reservations.js";
import { socialRouter } from "./social.js";
import { statsRouter } from "./stats.js";
import { trackingRouter } from "./tracking.js";
import { analyticsRouter } from "./analytics.js";
import {
  citiesRouter,
  partnersRouter,
  boxesRouter,
  messagesRouter,
  notificationsRouter,
  subscriptionRouter,
  walletRouter,
  rewardsRouter,
  offersRouter,
  referralRouter,
} from "./misc.js";

export const appRouter = router({
  auth:          authRouter,
  admin:         adminRouter,
  ads:           adsRouter,
  ai:            aiRouter,
  broadcast:     broadcastRouter,
  cities:        citiesRouter,
  games:         gamesRouter,
  invoice:       invoiceRouter,
  messages:      messagesRouter,
  notifications: notificationsRouter,
  offers:        offersRouter,
  partner:       partnerRouter,
  partners:      partnersRouter,
  payments:      paymentRouter,
  boxes:         boxesRouter,
  qr:            qrRouter,
  reservations:  reservationsRouter,
  rewards:       rewardsRouter,
  social:        socialRouter,
  stats:         statsRouter,
  subscriptions: subscriptionRouter,
  tracking:      trackingRouter,
  wallet:        walletRouter,
  referral:      referralRouter,
  analytics:     analyticsRouter,
});

/** @typedef {typeof appRouter} AppRouter */
