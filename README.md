# autocm — Agent IA WhatsApp 24h/24

**autocm** est un SaaS multi-tenant qui transforme un numéro WhatsApp Business en assistant commercial intelligent. Chaque entreprise crée son espace, décrit son activité dans un prompt système, connecte son numéro via **Meta Embedded Signup** (ou le mode test manuel) et laisse **Google Gemini 2.5 Flash** répondre à ses clients 24h/24.

> Ce dossier (`autocm-whatsapp`) est un projet autonome. Il ne dépend pas du dossier `autocm` voisin.

---

## Sommaire

1. [Fonctionnalités](#fonctionnalités)
2. [Stack technique](#stack-technique)
3. [Démarrage rapide](#démarrage-rapide)
4. [Variables d'environnement](#variables-denvironnement)
5. [Configuration Meta / WhatsApp](#configuration-meta--whatsapp)
6. [Google Gemini](#google-gemini)
7. [Base de données (SQLite local / Turso)](#base-de-données-sqlite-local--turso)
8. [Déploiement en production](#déploiement-en-production)
9. [Structure du projet](#structure-du-projet)
10. [API HTTP](#api-http)
11. [Tester avec curl](#tester-avec-curl)
12. [Sécurité](#sécurité)
13. [Dépannage](#dépannage)

---

## Fonctionnalités

- **Landing page** professionnelle et responsive avec appel à l'action « Commencer gratuitement ».
- **Inscription / connexion** par email et mot de passe (scrypt + cookie de session signé HMAC, `HttpOnly`, 7 jours).
- **Tableau de bord français, mobile-first**, organisé en 4 onglets :
  - **Agent IA** : nom de l'entreprise, prompt système avec compteur de caractères, interrupteur actif / en pause (appliqué immédiatement), modale « Exemples de prompts » (4 modèles prêts à l'emploi : commerce, restaurant, beauté, créateur).
  - **Connexion WhatsApp** : bouton « Connecter mon WhatsApp » utilisant le SDK JavaScript Facebook (`fr_FR`, `FB.init`, `FB.login` avec `config_id`, `response_type: "code"`, `extras.sessionInfoVersion: "3"`). Écoute des événements `WA_EMBEDDED_SIGNUP` (`FINISH`, `FINISH_ONLY_WABA`, `CANCEL`, `ERROR`), échange du code côté serveur, badge **Connecté / Non connecté**, `phone_number_id` masqué, déconnexion.
  - **Mode Test (Manuel)** : saisie d'un `phone_number_id` et d'un jeton d'accès Cloud API pour tester sans Embedded Signup. Le jeton est chiffré puis effacé du formulaire ; il n'est jamais réaffiché.
  - **Historique des conversations** : liste des conversations (recherche, compteur de messages, dernier échange), fil de discussion en bulles « Client » / « Agent IA » avec séparateurs de jour, rafraîchissement manuel et automatique (toutes les 20 s).
- **Webhook WhatsApp** :
  - `GET /api/webhook` : vérification Meta (`hub.mode === "subscribe"` et `hub.verify_token === WEBHOOK_VERIFY_TOKEN`).
  - `POST /api/webhook` : réponse `200` immédiate, puis traitement en arrière-plan — ignore les statuts et les messages non texte, retrouve le tenant actif via `metadata.phone_number_id`, relit les **10 derniers messages** du client, interroge **Gemini 2.5 Flash**, enregistre le message client et la réponse IA, puis envoie la réponse via la Cloud API WhatsApp.
- **Multi-tenant strict** : un utilisateur = un tenant ; chaque requête authentifiée est scopée au tenant de l'utilisateur connecté ; `phone_number_id` unique.

---

## Stack technique

| Couche | Technologies |
| --- | --- |
| Framework | Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript `5.9.3` |
| Styles | Tailwind CSS `4.3.5`, polices locales `@fontsource-variable/plus-jakarta-sans` et `@fontsource-variable/sora`, icônes `lucide-react` |
| Base de données | libSQL (`@libsql/client`) — fichier SQLite `local.db` en développement, **Turso** en production |
| IA | `@google/genai` — modèle `gemini-2.5-flash` |
| Validation | `zod` |
| Auth | scrypt (`node:crypto`), cookie `autocm_session` signé HMAC-SHA256 |
| Chiffrement | AES-256-GCM (format `v1.<iv>.<tag>.<ciphertext>`, clé dérivée par SHA-256 de `ENCRYPTION_KEY`) |

Prérequis : **Node.js ≥ 22** et npm.

---

## Démarrage rapide

```bash
# 1. Installer les dépendances
npm install

# 2. Créer le fichier d'environnement local
cp .env.example .env.local      # PowerShell : Copy-Item .env.example .env.local

# 3. Renseigner les variables dans .env.local (voir ci-dessous) :
#    - META_APP_SECRET et GEMINI_API_KEY sont obligatoires pour un fonctionnement réel
#    - AUTH_SECRET et ENCRYPTION_KEY : générer des valeurs aléatoires (32+ caractères)

# 4. Lancer le serveur de développement
npm run dev
```

Ouvrir ensuite <http://localhost:3000> : la page d'accueil, puis « Commencer gratuitement » pour créer un compte. La base SQLite `local.db` et son schéma (`users`, `tenants`, `messages`) sont créés automatiquement à la première requête.

Autres scripts :

```bash
npm run typecheck   # vérification TypeScript stricte
npm run build       # build de production
npm run start       # serveur de production (après build)
```

---

## Variables d'environnement

Toutes les variables sont documentées dans [`.env.example`](.env.example). Copiez-le vers `.env.local` (jamais commité) ou renseignez-les dans votre hébergeur.

| Variable | Description | Exemple / obligation |
| --- | --- | --- |
| `META_APP_ID` | Identifiant public de l'app Meta (SDK navigateur) | `30444673378555404` |
| `META_CONFIG_ID` | Identifiant de la configuration Embedded Signup | `1716903819846767` |
| `META_APP_SECRET` | **Secret serveur** — clé secrète de l'app Meta, utilisée pour l'échange du code | obligatoire pour la connexion Meta |
| `WEBHOOK_VERIFY_TOKEN` | Jeton de vérification du webhook, identique dans la console Meta | `autocm_secret_2026` |
| `GEMINI_API_KEY` | **Secret serveur** — clé API Google AI Studio | obligatoire pour les réponses IA |
| `AUTH_SECRET` | Clé de signature des cookies de session (≥ 32 caractères) | `openssl rand -base64 48` |
| `ENCRYPTION_KEY` | Clé de chiffrement des jetons WhatsApp (≥ 32 caractères) | `openssl rand -base64 48` |
| `DATABASE_URL` | URL libSQL | `file:local.db` en local, `libsql://<base>-<compte>.turso.io` en production |
| `DATABASE_AUTH_TOKEN` | Jeton Turso (vide en local) | `turso db tokens create <base>` |
| `META_GRAPH_BASE_URL` | *Optionnel, tests automatisés uniquement* — surcharge de `https://graph.facebook.com` | laisser vide en production |
| `GEMINI_BASE_URL` | *Optionnel, tests automatisés uniquement* — surcharge de l'endpoint Gemini | laisser vide en production |

> **Important** : `META_APP_SECRET`, `GEMINI_API_KEY`, `AUTH_SECRET` et `ENCRYPTION_KEY` ne doivent **jamais** être préfixées par `NEXT_PUBLIC_` ni exposées au navigateur. Seuls `META_APP_ID` et `META_CONFIG_ID` sont transmis au frontend (la configuration publique est lue côté serveur dans `src/app/dashboard/page.tsx` puis passée au composant client).
>
> En production (`NODE_ENV=production`), l'application refuse de démarrer ces mécanismes si `AUTH_SECRET`, `ENCRYPTION_KEY` manquent ou font moins de 32 caractères. Changer `ENCRYPTION_KEY` rend les jetons WhatsApp existants illisibles : il faut reconnecter le numéro.

---

## Configuration Meta / WhatsApp

### 1. Application Meta

1. Créez une application sur <https://developers.facebook.com/apps> de type **Business**, puis ajoutez le produit **WhatsApp**.
2. Dans **Paramètres de l'app > Général**, récupérez l'**App ID** (`META_APP_ID`) et la **Clé secrète de l'app** (`META_APP_SECRET`).
3. Dans **WhatsApp > Configuration**, créez une **configuration Embedded Signup** et notez son identifiant (`META_CONFIG_ID`). La configuration doit inclure les permissions `whatsapp_business_messaging` et `whatsapp_business_management`.
4. Dans **Facebook Login for Business > Paramètres**, ajoutez le domaine de votre application (ex. `localhost` en dev, `votre-domaine.com` en production) et l'URL de la politique de confidentialité.

### 2. Webhook

1. Exposez votre application en HTTPS public (en développement : `ngrok http 3000` ou équivalent).
2. Dans **WhatsApp > Configuration > Webhook**, renseignez :
   - **URL de rappel** : `https://<votre-domaine>/api/webhook`
   - **Jeton de vérification** : la valeur de `WEBHOOK_VERIFY_TOKEN` (`autocm_secret_2026` par défaut)
3. Cliquez sur **Vérifier et enregistrer** : Meta appelle `GET /api/webhook` qui renvoie `hub.challenge` en `200` si le jeton correspond, sinon `403`.
4. Abonnez le webhook au champ **`messages`**.
5. Lors d'une connexion via Embedded Signup, l'application abonne automatiquement le WABA (`POST /{waba_id}/subscribed_apps`, best-effort). En mode test manuel, vérifiez que le numéro de test est bien abonné à votre app dans la console Meta.

### 3. Parcours Embedded Signup dans l'application

L'onglet **Connexion WhatsApp** :

1. charge `https://connect.facebook.net/fr_FR/sdk.js` et appelle
   `FB.init({ appId: META_APP_ID, autoLogon: false, xfbml: false, version: "v21.0" })` ;
2. appelle `FB.login(callback, { config_id: META_CONFIG_ID, response_type: "code", override_default_response_type: true, extras: { setup: {}, featureType: "", sessionInfoVersion: "3" } })` ;
3. écoute les messages `window` de type `WA_EMBEDDED_SIGNUP` envoyés par `facebook.com` pour récupérer `phone_number_id` et `waba_id` (événements `FINISH`, `FINISH_ONLY_WABA`, `CANCEL`, `ERROR`) ;
4. envoie `{ code, phone_number_id, waba_id }` à `POST /api/meta/exchange-token` ;
5. le serveur échange le code sur `GET https://graph.facebook.com/v21.0/oauth/access_token` (`client_id`, `client_secret`, `code`), chiffre le jeton avec AES-256-GCM et l'enregistre dans `tenants`. Si `phone_number_id` est absent (`FINISH_ONLY_WABA`), le serveur tente de le résoudre via `GET /{waba_id}/phone_numbers`.

> Le jeton d'accès n'est **jamais** renvoyé au navigateur : les réponses API exposent uniquement `whatsapp.phone_number_id`, `whatsapp.phone_number_id_masked` (`••••••••` + 4 derniers caractères), `whatsapp.waba_id_masked`, `whatsapp.connected` et `whatsapp.has_access_token`.

### 4. Mode Test (Manuel)

Pour tester sans Embedded Signup (ou avant la validation de l'app par Meta) :

1. Dans **WhatsApp > API Setup** de la console Meta, récupérez le **Phone number ID** et le **jeton d'accès temporaire** (ou permanent via un utilisateur système).
2. Dans l'onglet **Mode Test (Manuel)** de autocm, saisissez ces deux valeurs et enregistrez.
3. Le webhook utilise alors ce `phone_number_id` et ce jeton (chiffré) exactement comme une connexion officielle. Le jeton n'est jamais réaffiché.
4. Envoyez un message texte depuis un numéro de test autorisé vers le numéro WhatsApp de test : l'agent répond via Gemini.

---

## Google Gemini

1. Créez une clé API gratuite sur <https://aistudio.google.com/apikey>.
2. Renseignez-la dans `GEMINI_API_KEY`.
3. L'application utilise `@google/genai` avec le modèle **`gemini-2.5-flash`** :

```ts
const ai = new GoogleGenAI({ apiKey });
const response = await ai.models.generateContent({
  model: 'gemini-2.5-flash',
  contents: [...10 derniers messages, nouveau message client],
  config: {
    systemInstruction: tenant.system_prompt,
    temperature: 0.7,
    maxOutputTokens: 1024,
    thinkingConfig: { thinkingBudget: 0 },
  },
});
```

L'historique transmis est constitué des 10 derniers messages `(tenant_id, customer_phone)` triés chronologiquement (`user` → rôle `user`, `model` → rôle `model`), suivis du nouveau message du client. La réponse est enregistrée avec le message client dans une transaction, puis envoyée sur WhatsApp (tronquée proprement à 4 096 caractères si nécessaire).

---

## Base de données (SQLite local / Turso)

Le schéma est créé automatiquement (idempotent) au premier accès :

- **`users`** : `id`, `email` (unique), `password_hash`, `created_at`
- **`tenants`** : `id`, `user_id` (unique, FK `users`), `business_name`, `whatsapp_phone_number_id` (**unique, nullable**), `whatsapp_waba_id`, `whatsapp_access_token` (chiffré AES-256-GCM), `system_prompt`, `is_active`, `created_at`, `updated_at`
- **`messages`** : `id`, `tenant_id` (FK `tenants`), `customer_phone`, `role` (`user` | `model`), `content`, `created_at`

### Passer à Turso en production

```bash
# 1. Installer la CLI Turso (https://docs.turso.tech/cli)
turso auth login

# 2. Créer la base
turso db create autocm

# 3. Récupérer l'URL libSQL
turso db show autocm --url
#   -> libsql://autocm-<compte>.turso.io  => DATABASE_URL

# 4. Créer un jeton d'accès
turso db tokens create autocm
#   -> DATABASE_AUTH_TOKEN
```

Le schéma se crée tout seul au premier appel API. Vous pouvez aussi l'initialiser manuellement avec `turso db shell autocm < schema.sql` si vous préférez.

---

## Déploiement en production

### Vercel (recommandé)

1. Poussez le dossier `autocm-whatsapp` dans un dépôt Git.
2. Sur Vercel, importez le dépôt (framework **Next.js** détecté automatiquement, aucune commande de build personnalisée).
3. Ajoutez les variables d'environnement de la section [Variables d'environnement](#variables-denvironnement) pour **Production** (et Preview si besoin) :
   - `META_APP_ID`, `META_CONFIG_ID`, `META_APP_SECRET`, `WEBHOOK_VERIFY_TOKEN`
   - `GEMINI_API_KEY`
   - `AUTH_SECRET`, `ENCRYPTION_KEY` (valeurs aléatoires fortes, différentes de celles de développement)
   - `DATABASE_URL` (URL Turso), `DATABASE_AUTH_TOKEN`
   - **Ne définissez pas** `META_GRAPH_BASE_URL` ni `GEMINI_BASE_URL`.
4. Déployez, puis mettez à jour l'URL du webhook dans la console Meta : `https://<votre-domaine>/api/webhook`.
5. Ajoutez le domaine de production dans **Facebook Login for Business > Paramètres** (domaines autorisés) pour qu'Embedded Signup fonctionne.

Le webhook utilise `after()` (Next.js) pour exécuter le traitement Gemini + envoi WhatsApp après l'envoi de la réponse HTTP `200` à Meta. Sur Vercel, la fonction serverless reste active le temps du traitement post-réponse.

### Autre hébergeur (VPS, Docker, Railway…)

```bash
npm ci
npm run build
npm run start   # écoute sur le port 3000 par défaut (variable PORT)
```

Placez l'application derrière un reverse proxy HTTPS (Caddy, Nginx, Traefik) : les cookies de session passent automatiquement en `Secure` lorsque la requête arrive en HTTPS (`x-forwarded-proto: https`).

---

## Structure du projet

```text
autocm-whatsapp/
├─ .env.example                 # modèle des variables d'environnement
├─ next.config.ts
├─ postcss.config.mjs
├─ package.json
├─ tsconfig.json
└─ src/
   ├─ app/
   │  ├─ layout.tsx             # métadonnées FR, polices locales, thème
   │  ├─ globals.css            # Tailwind v4 + tokens de design + animations
   │  ├─ icon.svg
   │  ├─ page.tsx               # landing page
   │  ├─ login/page.tsx         # connexion
   │  ├─ register/page.tsx      # inscription
   │  ├─ dashboard/page.tsx     # dashboard (Server Component protégé)
   │  └─ api/
   │     ├─ auth/{register,login,logout,me}/route.ts
   │     ├─ tenant/route.ts                  # GET / PATCH réglages de l'agent
   │     ├─ meta/exchange-token/route.ts     # échange du code Embedded Signup
   │     ├─ whatsapp/test-connection/route.ts
   │     ├─ whatsapp/connection/route.ts     # DELETE déconnexion
   │     ├─ webhook/route.ts                 # GET vérification + POST événements
   │     └─ conversations/{route.ts,[phone]/route.ts}
   ├─ components/
   │  ├─ brand.tsx
   │  ├─ landing/{phone-mockup,mobile-nav}.tsx
   │  ├─ auth/{auth-shell,login-form,register-form}.tsx
   │  └─ dashboard/
   │     ├─ dashboard-shell.tsx   # navigation, indicateurs, toasts
   │     ├─ agent-panel.tsx       # onglet Agent IA
   │     ├─ prompt-examples-modal.tsx
   │     ├─ whatsapp-panel.tsx    # onglet Connexion WhatsApp (SDK Meta)
   │     ├─ test-mode-panel.tsx   # onglet Mode Test (Manuel)
   │     └─ history-panel.tsx     # onglet Historique des conversations
   └─ lib/
      ├─ env.ts                  # lecture des variables d'environnement
      ├─ db.ts                   # client libSQL + schéma
      ├─ crypto.ts               # AES-256-GCM (chiffrement des jetons)
      ├─ auth.ts                 # scrypt (hachage / vérification)
      ├─ session.ts / session-cookie.ts / http.ts  # session, cookie, helpers API
      ├─ users.ts / tenants.ts / messages.ts       # accès données
      ├─ prompts.ts / prompt-templates.ts          # prompt par défaut + exemples
      ├─ gemini.ts               # appel Google Gemini
      ├─ meta-graph.ts           # API Graph (oauth, phone_numbers, subscribed_apps, messages)
      ├─ webhook-processor.ts    # extraction + traitement des messages entrants
      ├─ facebook-sdk.ts         # chargement du SDK Facebook côté client
      ├─ validation.ts           # schémas zod
      ├─ format.ts               # formatage dates / numéros (fr-FR)
      ├─ types.ts                # types partagés
      └─ errors.ts
```

---

## API HTTP

Toutes les routes authentifiées lisent le cookie `autocm_session`. Les erreurs sont renvoyées au format `{ "error": "message en français" }`.

| Méthode | Route | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Crée le compte + le tenant (prompt par défaut) et ouvre la session. Corps : `{ email, password, business_name }`. `201`, `400`, `409`. |
| `POST` | `/api/auth/login` | Connexion. Corps : `{ email, password }`. `200`, `401`. |
| `POST` | `/api/auth/logout` | Supprime le cookie de session. |
| `GET` | `/api/auth/me` | Utilisateur + tenant public. `401` si non connecté. |
| `GET` | `/api/tenant` | Réglages du tenant connecté. |
| `PATCH` | `/api/tenant` | Met à jour `business_name`, `system_prompt` (20 à 6 000 caractères) et/ou `is_active` (booléen). |
| `POST` | `/api/meta/exchange-token` | Auth requise. Corps : `{ code, phone_number_id?, waba_id? }`. Échange le code Meta, enregistre le jeton chiffré, abonne le WABA. `409` si le numéro appartient à un autre compte. |
| `POST` | `/api/whatsapp/test-connection` | Auth requise. Corps : `{ phone_number_id, access_token }`. Enregistre la connexion de test. |
| `DELETE` | `/api/whatsapp/connection` | Auth requise. Efface `phone_number_id`, `waba_id` et le jeton chiffré. |
| `GET` | `/api/conversations` | Auth requise. Renvoie `{ conversations, stats }` (`limit` max 200, 50 par défaut). |
| `GET` | `/api/conversations/[phone]` | Auth requise. Renvoie `{ phone, messages }` (200 derniers messages max, ordre chronologique). |
| `GET` | `/api/webhook` | Vérification Meta : `hub.mode=subscribe` + `hub.verify_token` valide → `200` avec `hub.challenge`, sinon `403`. |
| `POST` | `/api/webhook` | Événements WhatsApp. Répond toujours `200 { "received": true }` ; les messages texte sont traités en arrière-plan. |

### Payload webhook attendu (extrait)

```json
{
  "object": "whatsapp_business_account",
  "entry": [
    {
      "id": "WABA_ID",
      "changes": [
        {
          "field": "messages",
          "value": {
            "messaging_product": "whatsapp",
            "metadata": { "display_phone_number": "2250700000000", "phone_number_id": "123456789012345" },
            "messages": [
              {
                "from": "2250102030405",
                "id": "wamid.XXX",
                "timestamp": "1767225600",
                "type": "text",
                "text": { "body": "Bonjour, avez-vous le sac en raphia ?" }
              }
            ]
          }
        }
      ]
    }
  ]
}
```

Seul `messages[0]` est examiné et uniquement s'il est de type `text` ; les événements de statut (`statuses`) et les médias sont ignorés.

---

## Tester avec curl

Démarrez le serveur (`npm run dev` ou `npm run start`) sur `http://localhost:3000`.

### 1. Vérification du webhook

```bash
# Succès attendu : 200 + "12345"
curl -i "http://localhost:3000/api/webhook?hub.mode=subscribe&hub.verify_token=autocm_secret_2026&hub.challenge=12345"

# Mauvais jeton : 403
curl -i "http://localhost:3000/api/webhook?hub.mode=subscribe&hub.verify_token=incorrect&hub.challenge=12345"
```

### 2. Inscription et session

```bash
curl -i -c cookies.txt -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"business_name":"Atelier Kola","email":"demo@atelier-kola.test","password":"motdepasse-solide"}'

curl -b cookies.txt http://localhost:3000/api/auth/me
```

### 3. Modifier l'agent IA

```bash
curl -b cookies.txt -X PATCH http://localhost:3000/api/tenant \
  -H "Content-Type: application/json" \
  -d '{"business_name":"Atelier Kola","system_prompt":"Tu es l’assistant de l’Atelier Kola. Sac en raphia : 18 500 FCFA. Livraison Cocody : 24 h, 1 500 FCFA. N’invente jamais un prix.","is_active":true}'
```

### 4. Mode test manuel

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/whatsapp/test-connection \
  -H "Content-Type: application/json" \
  -d '{"phone_number_id":"123456789012345","access_token":"EAAG_token_de_test"}'
```

La réponse contient `tenant.whatsapp.phone_number_id_masked` (`••••••••2345`) mais jamais le jeton.

### 5. Simuler un message entrant

Une fois un `phone_number_id` connecté (mode test ou Embedded Signup) et `GEMINI_API_KEY` renseignée :

```bash
curl -i -X POST http://localhost:3000/api/webhook \
  -H "Content-Type: application/json" \
  -d '{
    "object": "whatsapp_business_account",
    "entry": [{
      "id": "WABA_ID",
      "changes": [{
        "field": "messages",
        "value": {
          "messaging_product": "whatsapp",
          "metadata": { "phone_number_id": "123456789012345" },
          "messages": [{
            "from": "2250102030405",
            "id": "wamid.test1",
            "timestamp": "1767225600",
            "type": "text",
            "text": { "body": "Bonjour, quel est le prix du sac en raphia ?" }
          }]
        }
      }]
    }]
  }'
```

La réponse est immédiate (`200 { "received": true }`). En arrière-plan : historique → Gemini → sauvegarde → envoi WhatsApp. Consultez ensuite l'onglet **Historique des conversations** ou :

```bash
curl -b cookies.txt http://localhost:3000/api/conversations
curl -b cookies.txt "http://localhost:3000/api/conversations/2250102030405"
```

> **Astuce tests locaux sans appeler les vraies API** : définissez temporairement `META_GRAPH_BASE_URL` et `GEMINI_BASE_URL` vers un serveur mock HTTP local (voir `.env.example`). Ces variables sont vides par défaut et ne doivent pas être définies en production.

### 6. Déconnexion

```bash
curl -b cookies.txt -X DELETE http://localhost:3000/api/whatsapp/connection
curl -b cookies.txt -X POST http://localhost:3000/api/auth/logout
```

---

## Sécurité

- **Mots de passe** : hachage `scrypt` avec sel aléatoire, comparaison à temps constant.
- **Session** : cookie `autocm_session` `HttpOnly`, `SameSite=Lax`, `Path=/`, durée 7 jours, signé HMAC-SHA256 (`AUTH_SECRET`), `Secure` automatiquement en HTTPS. Le cookie ne contient que l'identifiant utilisateur et l'expiration, pas de données sensibles.
- **Jetons WhatsApp** : chiffrés côté serveur en AES-256-GCM (`v1.<iv>.<tag>.<ciphertext>`, base64url), clé dérivée par SHA-256 de `ENCRYPTION_KEY`. Jamais renvoyés par l'API ni journalisés.
- **Isolation multi-tenant** : toutes les lectures/écritures de `messages` filtrent sur le `tenant_id` de l'utilisateur authentifié ; `toPublicTenant` ne sélectionne jamais `whatsapp_access_token`.
- **Webhook** : vérification du jeton avec comparaison à temps constant ; le POST ne bloque jamais Meta et n'utilise que `messages[0]` de type `text`.
- **Secrets** : `META_APP_SECRET`, `GEMINI_API_KEY`, `AUTH_SECRET`, `ENCRYPTION_KEY` restent strictement côté serveur (routes API et `lib/`). `.env.local` est ignoré par Git.
- **Validation** : toutes les entrées API sont validées par zod (longueurs, formats, identifiants Meta).

---

## Dépannage

| Symptôme | Piste |
| --- | --- |
| La modale Meta ne s'ouvre pas / « SDK Facebook met trop de temps à charger » | Bloqueur de publicité ou restriction réseau ; vérifiez que le domaine est autorisé dans **Facebook Login for Business > Paramètres** et que `META_APP_ID` / `META_CONFIG_ID` sont définis. |
| « Meta n’a pas renvoyé les informations de votre numéro WhatsApp » | Le parcours Embedded Signup n'a pas été mené jusqu'à l'association du numéro. Relancez et terminez toutes les étapes, ou utilisez le mode test. |
| « La connexion Meta n’est pas configurée sur le serveur » | `META_APP_SECRET` (ou `META_APP_ID`) est vide dans `.env.local` / l'hébergeur. |
| Le webhook renvoie `403` à la vérification | `WEBHOOK_VERIFY_TOKEN` ne correspond pas au jeton saisi dans la console Meta. |
| Aucune réponse WhatsApp après un message entrant | Vérifiez : bot actif (onglet Agent IA), numéro connecté, webhook abonné au champ `messages`, `GEMINI_API_KEY` valide, logs serveur (`[webhook] …`). En mode test, le destinataire doit être un numéro de test autorisé. |
| « Aucun tenant actif connecté pour phone_number_id=… » dans les logs | Le `phone_number_id` du webhook ne correspond à aucun tenant actif, ou le bot est en pause. |
| Le jeton WhatsApp est illisible après redéploiement | `ENCRYPTION_KEY` a changé : reconnectez le numéro WhatsApp. |
| Erreur `AUTH_SECRET est manquant ou trop court` en production | Définissez `AUTH_SECRET` et `ENCRYPTION_KEY` avec au moins 32 caractères. |

---

© autocm — autocm n'est pas affilié à Meta Platforms, Inc. WhatsApp est une marque de Meta.
#   a u t o c  
 