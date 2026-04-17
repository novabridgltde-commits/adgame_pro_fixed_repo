# AdGame Pro — Plateforme Interactive de Marketing & Engagement

## 🚀 Version 26.0.0-stable (Production Ready)

AdGame Pro est une solution complète de gestion publicitaire et d'engagement utilisateur, fusionnant les rôles d'annonceur et de partenaire pour une expérience unifiée.

### 🛠️ Stack Technique
- **Frontend** : React 18 + Vite + Tailwind CSS v4 + shadcn/ui
- **Backend** : Express + tRPC v11 + Prisma ORM
- **Base de données** : PostgreSQL 15+
- **Infrastructure** : Redis (BullMQ), Sessions httpOnly, bcryptjs

---

## 🚀 Démarrage Rapide

### 1. Configuration de l'environnement
Copiez le modèle et remplissez vos accès réels :
```bash
cp .env.example .env
```

### 2. Initialisation de la base de données (PostgreSQL)
```bash
npx prisma generate
npx prisma migrate deploy
npm run db:seed
```

### 3. Build et Lancement
```bash
./build.sh
npm start
```

---

## 🔑 Comptes de Démonstration (Post-Seed)

| Rôle | Email | Mot de passe | Dashboard |
|------|-------|--------------|-----------|
| **Admin** | `admin@adgame.tn` | `Admin@123` | `/admin` |
| **Partenaire** | `partner@adgame.tn` | `Partner@123` | `/partner/dashboard` |
| **Utilisateur** | `user@adgame.tn` | `User@123` | `/dashboard` |

---

## 🏗️ Structure du Projet
- `client/` : Frontend React (Vite)
- `server/` : Backend Express & tRPC
- `prisma/` : Schéma et migrations PostgreSQL
- `shared/` : Constantes et types partagés

---

## ✅ Validation Qualité
Pour vérifier l'intégrité du projet :
```bash
npm test
```
