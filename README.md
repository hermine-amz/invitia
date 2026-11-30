# Invitia

Plateforme multi-événements de création et de gestion d'invitations numériques.

## Stack
- React + Vite + TypeScript
- Supabase Auth + PostgreSQL + Row Level Security
- Cloudflare Pages (hébergement frontend)

## Démarrage local
```bash
npm install
cp .env.example .env.local
npm run dev
```

Configurer `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans `.env.local`. Utiliser uniquement la clé anon/publishable côté navigateur. **Ne jamais exposer la clé `service_role`.**

## Configuration Supabase obligatoire

1. Créer un projet Supabase.
2. Dans **Project Settings → API**, récupérer l'URL du projet et la clé anon/publishable.
3. Exécuter dans le SQL Editor, dans l'ordre :
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_security_hardening.sql`
4. Dans **Authentication → Providers → Email**, activer Email et désactiver les inscriptions publiques (Allow new users to sign up).
5. Créer ton compte administrateur depuis **Authentication → Users → Add user**. Définir une adresse e-mail à toi et un mot de passe unique et robuste. Aucun écran d'inscription public n'existe dans Invitia.
6. Dans **Authentication → URL Configuration**, définir l'URL du site en production et ajouter les URL locales/de production aux Redirect URLs (par exemple `http://localhost:5173/**` et l'URL Cloudflare Pages).
7. Ajouter les deux variables d'environnement au fichier `.env.local` en local et aux variables de build Cloudflare Pages en production.

## Sécurité actuelle
- Tableau de bord protégé par Supabase Auth.
- Connexion e-mail/mot de passe, récupération de mot de passe et sessions PKCE.
- Pas d'inscription publique : les comptes sont créés manuellement par l'administratrice.
- RLS sur les événements et les réponses RSVP : un propriétaire ne peut gérer que ses propres événements et lire uniquement leurs réponses.
- Les visiteurs ne peuvent consulter que les invitations publiées et soumettre une réponse RSVP.
- Contraintes de longueur côté PostgreSQL pour limiter les entrées abusives.

Avant ouverture publique, ajouter un mécanisme anti-spam/rate-limit sur le point d'entrée RSVP (idéalement une Supabase Edge Function avec vérification CAPTCHA). Ne pas considérer le formulaire public comme protégé contre les abus tant que ce contrôle n'est pas déployé.

## Routes
- `/login` : connexion administrateur
- `/` : tableau de bord privé
- `/i/:slug` : invitation publique publiée

## Déploiement
Construire avec `npm run build` et publier le dossier `dist` sur Cloudflare Pages. Configurer une règle SPA pour rediriger les routes vers `/index.html`.

## État
L'interface d'administration est branchée à Supabase Auth et aux tables d'événements. Le projet Supabase, les migrations, le compte administrateur et les variables d'environnement doivent encore être configurés avant de pouvoir se connecter réellement.
