#!/bin/bash

# ══════════════════════════════════════════════════════════════════════════════
# AdGame Pro — Script de démarrage (Développement)
# ══════════════════════════════════════════════════════════════════════════════

# Charger les variables d'environnement si le fichier .env existe
if [ -f .env ]; then
  export $(grep -v '^#' .env | xargs)
fi

# Valeurs par défaut pour le développement (si non définies dans .env)
export PORT=${PORT:-3001}
export NODE_ENV=${NODE_ENV:-development}
export CLIENT_URL=${CLIENT_URL:-http://localhost:5173}
export SESSION_SECRET=${SESSION_SECRET:-"dev-secret-change-in-production-use-64-chars-min"}

echo "🚀 Démarrage du serveur AdGame en mode $NODE_ENV sur le port $PORT..."

# Lancer le serveur depuis le dossier source (pas de build nécessaire pour le backend JS)
node server/index.js
