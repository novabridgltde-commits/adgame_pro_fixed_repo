# 🔐 Intégration BYOK — Analytics & Social IA

## Vue d'ensemble

Le système **Analytics** d'AdGame Pro utilise maintenant le même système **BYOK (Bring Your Own Key)** que le reste de la plateforme. Chaque partenaire peut fournir sa propre clé OpenAI pour les conseils stratégiques IA.

---

## Architecture

### Avant (Incohérent)
```
Analytics → utilise clé globale (process.env.OPENAI_API_KEY)
Social IA → utilise clé partenaire (partner.openaiKey)
```

**Problème** : Deux systèmes distincts, incohérence architecturale.

### Après (Unifié) ✅
```
Analytics → cherche clé partenaire (partner.openaiKey)
           → sinon, fallback clé globale (process.env.OPENAI_API_KEY)
           → sinon, message "Configurez votre clé"

Social IA → même logique
```

**Résultat** : Un seul système cohérent, chaque partenaire maîtrise ses coûts API.

---

## Flux de Données

```mermaid
graph TD
    A["Partenaire demande conseils IA"] --> B["getAiWeeklyAdvice(partnerId)"]
    B --> C["Chercher partner.openaiKey"]
    C -->|Trouvée| D["Utiliser clé partenaire"]
    C -->|Pas trouvée| E["Chercher process.env.OPENAI_API_KEY"]
    E -->|Trouvée| F["Utiliser clé globale"]
    E -->|Pas trouvée| G["Retourner message: Configurez votre clé"]
    D --> H["Créer instance OpenAI"]
    F --> H
    H --> I["Appeler GPT-4 mini"]
    I --> J["Retourner conseil stratégique"]
    G --> J
```

---

## Implémentation

### 1. Service Analytics (`server/services/analyticsService.js`)

```javascript
export async function getAiWeeklyAdvice(partnerId) {
  try {
    // Récupérer la clé OpenAI du partenaire (BYOK)
    const partner = await prisma.partner.findUnique({
      where: { userId: partnerId },
      select: { openaiKey: true }
    });

    // Priorité : clé du partenaire > clé globale
    const apiKey = partner?.openaiKey || process.env.OPENAI_API_KEY;

    if (!apiKey) {
      return {
        advice: "Ajoutez votre clé OpenAI dans Paramètres → Social IA pour activer les conseils stratégiques personnalisés.",
        generatedAt: new Date().toISOString()
      };
    }

    // Créer l'instance OpenAI avec la clé appropriée
    const openai = new OpenAI({ apiKey });
    // ... reste du code
  } catch (error) {
    // ...
  }
}
```

### 2. Chiffrement des Clés

Les clés `openaiKey` stockées dans `partner.openaiKey` sont **chiffrées avec AES-256** via `byokManager.js` :

- **Stockage** : Clé chiffrée en base de données
- **Récupération** : Déchiffrement automatique via `decryptKey()`
- **Affichage** : Masquage via `maskKey()` (ex: `sk-••••••••••••••••••••`)

### 3. Validation des Clés

Chaque clé fournie par un partenaire est testée contre l'API OpenAI réelle :

```javascript
// Dans byokManager.js
export async function validateOpenAiKey(key) {
  try {
    const openai = new OpenAI({ apiKey: key });
    await openai.models.list();
    return { valid: true };
  } catch (error) {
    return { valid: false, error: error.message };
  }
}
```

---

## Cas d'Usage

| Scénario | Heatmap/Funnel | Conseil IA | Comportement |
|----------|---|---|---|
| **Pas de clé du tout** | ✅ OK | ❌ Message | Affiche "Configurez votre clé" |
| **Clé globale `.env` seulement** | ✅ OK | ✅ OK | Tous les partenaires partagent la clé globale |
| **Clé BYOK partenaire** | ✅ OK | ✅ OK | Chaque partenaire utilise sa clé |
| **Clé BYOK + clé `.env`** | ✅ OK | ✅ OK (BYOK prioritaire) | Partenaire prioritaire, fallback `.env` |

---

## Avantages

1. **Maîtrise des coûts** : Chaque partenaire paie ses appels OpenAI
2. **Cohérence architecturale** : Un seul système BYOK pour tout
3. **Sécurité** : Clés chiffrées en base de données
4. **Flexibilité** : Fallback vers clé globale si nécessaire
5. **Expérience utilisateur** : Messages clairs si clé manquante

---

## Configuration

### Pour les Partenaires

1. Aller dans **Paramètres → Social IA**
2. Ajouter leur clé OpenAI (obtenue sur https://platform.openai.com/api-keys)
3. La clé est automatiquement chiffrée et validée
4. Les conseils Analytics utilisent cette clé

### Pour les Administrateurs

**Clé globale (fallback)** :
```bash
OPENAI_API_KEY=sk-...
```

**Clé de chiffrement (obligatoire en production)** :
```bash
ENCRYPTION_KEY=$(openssl rand -hex 32)
```

---

## Sécurité

- ✅ Clés chiffrées en base de données (AES-256)
- ✅ Clés jamais exposées en logs
- ✅ Validation contre l'API réelle
- ✅ Masquage lors de l'affichage
- ✅ Isolation par partenaire

---

## Monitoring

Les appels OpenAI sont tracés via les logs du service :

```
[analyticsService] AI Advice generated for partnerId: 123
[analyticsService] Using BYOK key for partner 123
[analyticsService] Using global fallback key
[analyticsService] AI Advice Error: Invalid API key
```

---

## Prochaines Étapes

1. ✅ Intégration BYOK dans Analytics
2. ⏳ Ajouter métriques d'utilisation OpenAI par partenaire
3. ⏳ Dashboard de coûts API par partenaire
4. ⏳ Alertes si quota dépassé

---

*Intégration BYOK finalisée — 12 Avril 2026*
