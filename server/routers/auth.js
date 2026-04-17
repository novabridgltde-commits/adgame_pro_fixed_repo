import { z } from "zod";
import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, protectedProcedure } from "../trpc.js";
import prisma from "../prisma.js";
import { COOKIE_NAME } from "../../shared/const.js";

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function cookieOptions() {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    sameSite: isProd ? "lax" : "none",
    secure: true, // Always true to support cross-site cookies in proxy envs
    maxAge: SESSION_TTL_MS,
    path: "/",
  };
}

function mapUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    isBlocked: user.isBlocked,
    isValidated: user.isValidated,
  };
}

export const authRouter = router({
  me: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.user) {
      return undefined;
    }

    const user = await prisma.user.findUnique({ where: { id: ctx.user.id } });
    return user ? mapUser(user) : undefined;
  }),

  login: publicProcedure
    .input(z.object({ email: z.string().email(), password: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const user = await prisma.user.findUnique({
        where: { email: input.email.trim().toLowerCase() },
      });

      if (!user) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Email ou mot de passe incorrect" });
      }

      const valid = await bcrypt.compare(input.password, user.passwordHash);
      if (!valid) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Email ou mot de passe incorrect" });
      }

      if (user.isBlocked) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Votre compte a été suspendu." });
      }

      const sessionId = randomBytes(32).toString("hex");
      await prisma.session.create({
        data: {
          id: sessionId,
          userId: user.id,
          expiresAt: new Date(Date.now() + SESSION_TTL_MS),
        },
      });

      ctx.res.cookie(COOKIE_NAME, sessionId, cookieOptions());
      return { user: mapUser(user) };
    }),

  register: publicProcedure
    .input(
      z.object({
        name:     z.string().min(2).max(100),
        email:    z.string().email(),
        password: z.string().min(8),
        role:     z.enum(["user", "partner"]).default("user"),
        phone:    z.string().optional(),
        referralCode: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const existing = await prisma.user.findUnique({
        where: { email: input.email.trim().toLowerCase() },
      });
      if (existing) {
        throw new TRPCError({ code: "CONFLICT", message: "Un compte existe déjà avec cet email." });
      }

      const passwordHash = await bcrypt.hash(input.password, 12);

      // Partners require admin validation before they can log in
      const isValidated = input.role !== "partner";

      const user = await prisma.user.create({
        data: {
          name:         input.name.trim(),
          email:        input.email.trim().toLowerCase(),
          passwordHash,
          role:         input.role,
          phone:        input.phone ?? null,
          isValidated,
        },
      });

      // Générer un referralCode unique pour le nouvel utilisateur
      const base = input.name.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
      const suffix = Math.floor(1000 + Math.random() * 9000);
      let referralCode = `${base}${suffix}`;

      // Vérifier l'unicité du code parrainage
      const existingCode = await prisma.user.findUnique({ where: { referralCode } });
      if (existingCode) referralCode = `${base}${Date.now().toString(36).toUpperCase()}`;

      await prisma.user.update({
        where: { id: user.id },
        data: { referralCode }
      });

      // Gérer le parrainage si un code a été fourni
      if (input.referralCode) {
        const { handleReferralOnRegister } = await import("../services/referralService.js");
        await handleReferralOnRegister(user.id, input.referralCode);
      }

      // Auto-login for non-partner accounts
      if (isValidated) {
        const sessionId = randomBytes(32).toString("hex");
        await prisma.session.create({
          data: {
            id:        sessionId,
            userId:    user.id,
            expiresAt: new Date(Date.now() + SESSION_TTL_MS),
          },
        });
        ctx.res.cookie(COOKIE_NAME, sessionId, cookieOptions());
      }

      return { user: mapUser(user) };
    }),

  logout: protectedProcedure.mutation(async ({ ctx }) => {
    const sessionId = ctx.req.cookies?.[COOKIE_NAME];

    if (sessionId) {
      await prisma.session.delete({ where: { id: sessionId } }).catch(() => {});
    }

    ctx.res.clearCookie(COOKIE_NAME, { path: "/" });
    return { success: true };
  }),
});
