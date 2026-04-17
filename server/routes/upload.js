import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import prisma from "../prisma.js";

const router = express.Router();

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(process.cwd(), "uploads", "ads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Map MIME types to safe extensions
const mimeToExt = {
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

// Configure multer for video uploads (max 500MB)
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = mimeToExt[file.mimetype] || ".bin";
    cb(null, `ad-${uniqueSuffix}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 }, // 500MB
  fileFilter: (req, file, cb) => {
    const allowedMimes = ["video/mp4", "video/webm", "image/jpeg", "image/png", "image/webp"];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Format non supporté. Utilisez MP4, WebM, JPEG, PNG ou WebP."));
    }
  },
});

// POST /api/upload/ad - Upload a media file for an ad
router.post("/ad", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Aucun fichier fourni" });
    }

    // Get user from session (must be authenticated)
    const sessionId = req.cookies?.adgame_session;
    if (!sessionId) {
      return res.status(401).json({ error: "Non authentifié" });
    }

    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: { user: true },
    });

    if (!session || session.expiresAt < new Date()) {
      return res.status(401).json({ error: "Session expirée" });
    }

    const user = session.user;

    // Check if user is a partner
    if (user.role !== "partner" && user.role !== "admin") {
      return res.status(403).json({ error: "Accès réservé aux partenaires" });
    }

    // If partner, check validation status
    if (user.role === "partner") {
      const profile = await prisma.partner.findUnique({
        where: { userId: user.id },
      });
      if (!profile || profile.validationStatus !== "approved") {
        return res.status(403).json({ error: "Votre compte partenaire n'est pas validé" });
      }
    }

    // Generate media URL (relative path for now, can be replaced with CDN)
    const mediaUrl = `/uploads/ads/${req.file.filename}`;

    // Return success with media URL
    res.json({
      success: true,
      mediaUrl,
      filename: req.file.filename,
      size: req.file.size,
      mimetype: req.file.mimetype,
    });
  } catch (err) {
    console.error("[Upload] Error:", err);
    res.status(500).json({ error: "Erreur lors de l'upload" });
  }
});

export default router;
