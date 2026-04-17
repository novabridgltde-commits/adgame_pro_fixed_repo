#!/bin/bash
# Script de build optimisé pour AdGame Pro

set -e

echo "🔨 AdGame Pro — Build Script"
echo "════════════════════════════════════════════"

# Vérifier que Node.js et npm sont installés
if ! command -v node &> /dev/null; then
    echo "❌ Node.js n'est pas installé"
    exit 1
fi

echo "✅ Node.js version: $(node --version)"

# Installer les dépendances racine
echo ""
echo "📦 Installation des dépendances backend..."
npm install

# Générer le client Prisma
echo ""
echo "🗄️  Génération du client Prisma..."
npx prisma generate

# Installer les dépendances du client
echo ""
echo "📦 Installation des dépendances frontend..."
cd client
npm install

# Build du frontend
echo ""
echo "🏗️  Build du frontend (Vite)..."
npm run build

# Retour à la racine
cd ..

# Vérifier que le build frontend a réussi
if [ ! -d "client/dist" ]; then
    echo "❌ Build frontend échoué : client/dist n'existe pas"
    exit 1
fi

echo ""
echo "════════════════════════════════════════════"
echo "✅ Build complété avec succès !"
echo ""
echo "📂 Artefacts générés :"
echo "   - Backend : JavaScript (server/)"
echo "   - Frontend : client/dist/"
echo ""
echo "🚀 Pour démarrer en production :"
echo "   npm start"
echo ""
