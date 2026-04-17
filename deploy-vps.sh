#!/bin/bash
# ═══════════════════════════════════════════════════════════
#  AdGame Pro — Script de déploiement VPS
#  Règle : Prisma engine, port EADDRINUSE, connexion DB
# ═══════════════════════════════════════════════════════════
set -e

PORT=${PORT:-3001}
APP_DIR=$(pwd)

echo ""
echo "╔════════════════════════════════════════════╗"
echo "║     AdGame Pro — Déploiement VPS           ║"
echo "╚════════════════════════════════════════════╝"
echo ""

# ── 1. Vérifier NODE_ENV ────────────────────────────────────
if [ -z "$DATABASE_URL" ]; then
  echo "❌ DATABASE_URL manquant dans l'environnement."
  echo "   → Créez un fichier .env avec DATABASE_URL=postgresql://..."
  exit 1
fi

# ── 2. Libérer le port si occupé ────────────────────────────
echo "🔌 Vérification du port $PORT..."
PIDS=$(lsof -ti :$PORT 2>/dev/null || true)
if [ -n "$PIDS" ]; then
  echo "   ⚠️  Port $PORT occupé par PID(s): $PIDS — libération..."
  kill -9 $PIDS 2>/dev/null || true
  sleep 1
  echo "   ✅ Port $PORT libéré"
else
  echo "   ✅ Port $PORT libre"
fi

# ── 3. Arrêter PM2 si actif ─────────────────────────────────
if command -v pm2 &>/dev/null; then
  echo "🔄 Arrêt PM2..."
  pm2 stop adgame 2>/dev/null || true
  pm2 delete adgame 2>/dev/null || true
fi

# ── 4. Installer les dépendances ────────────────────────────
echo "📦 Installation des dépendances..."
npm install --prefer-offline 2>/dev/null || npm install

# ── 5. Générer le client Prisma avec les bons binaires ──────
echo "🗄️  Génération du client Prisma..."
npx prisma generate

# ── 6. Appliquer les migrations ─────────────────────────────
echo "🔄 Application des migrations..."
npx prisma migrate deploy 2>/dev/null || {
  echo "   ⚠️  migrate deploy échoué — tentative db push..."
  npx prisma db push --accept-data-loss 2>/dev/null || \
    echo "   ⚠️  db push échoué — continuez manuellement si c'est la première installation"
}

# ── 7. Vérifier la connexion DB ─────────────────────────────
echo "🔌 Test de connexion PostgreSQL..."
node -e "
import('@prisma/client').then(({ PrismaClient }) => {
  const p = new PrismaClient();
  p.\$connect()
    .then(() => { console.log('   ✅ PostgreSQL connecté'); p.\$disconnect(); process.exit(0); })
    .catch(e => { console.error('   ❌ Connexion échouée:', e.message); process.exit(1); });
}).catch(e => { console.error('   ❌ Import Prisma échoué:', e.message); process.exit(1); });
" 2>/dev/null || {
  echo ""
  echo "❌ Impossible de se connecter à PostgreSQL."
  echo "   → Vérifiez DATABASE_URL dans .env"
  echo "   → Format: postgresql://user:password@host:5432/dbname"
  exit 1
}

# ── 8. Démarrer avec PM2 ────────────────────────────────────
echo "🚀 Démarrage avec PM2..."
pm2 start server/index.js \
  --name adgame \
  --interpreter node \
  --env production \
  --log logs/adgame.log \
  --error logs/adgame-error.log \
  --time \
  --restart-delay 3000 \
  --max-restarts 5

pm2 save

echo ""
echo "╔════════════════════════════════════════════╗"
echo "║  ✅ AdGame Pro démarré avec succès !       ║"
echo "╚════════════════════════════════════════════╝"
echo ""
echo "  🌐 App    : http://localhost:$PORT"
echo "  📡 tRPC   : http://localhost:$PORT/api/trpc"
echo "  💊 Health : http://localhost:$PORT/api/health"
echo ""
echo "  Logs en temps réel : pm2 logs adgame"
echo "  Arrêter            : pm2 stop adgame"
echo "  Redémarrer         : pm2 restart adgame"
echo ""
