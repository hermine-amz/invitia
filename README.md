# Invitia

Plateforme de création et de gestion d'invitations numériques pour événements.

## Stack
- React + Vite + TypeScript
- Supabase (PostgreSQL, Auth et Storage)
- Cloudflare Pages

## Démarrer en local
```bash
npm install
cp .env.example .env.local
npm run dev
```

Renseigner `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans `.env.local`. Ne jamais placer la clé `service_role` dans le navigateur.

## Base de données
Exécuter `supabase/migrations/001_initial_schema.sql` dans le SQL Editor du projet Supabase. Les politiques RLS isolent les événements et réponses par propriétaire et autorisent la lecture publique des événements publiés.

## Routes
- `/` : tableau de bord
- `/i/:slug` : invitation publique

## État
La première interface et le schéma SQL initial sont en place. Le tableau de bord contient des données de démonstration tant que l'authentification et la persistance Supabase ne sont pas branchées. Le formulaire RSVP de démonstration ne constitue pas encore un flux de production.
