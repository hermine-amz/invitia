# Invitations sur mesure par client

Invitia permet d'ajouter une page React entièrement personnalisée pour chaque commande WhatsApp, sans créer une nouvelle application ni un nouveau déploiement par client.

## Ajouter une invitation

1. Récupérer le slug de l'événement dans le tableau de bord Invitia (ex. `mariage-sarah-paul`).
2. Créer le dossier `src/clients/mariage-sarah-paul/`.
3. Créer le fichier `src/clients/mariage-sarah-paul/Invitation.tsx`.
4. Coder librement toute la page (structure, styles, animations et interactions).
5. Exporter le composant comme export par défaut.
6. Enregistrer les modifications sur la branche de travail, lancer `npm run build`, puis déployer Invitia.

Le routeur public charge automatiquement le fichier qui correspond au slug de l'URL :
`/i/mariage-sarah-paul` -> `src/clients/mariage-sarah-paul/Invitation.tsx`.

Si aucun fichier personnalisé ne correspond au slug, Invitia affiche sa page d'invitation standard.

## Contrat du composant

Le composant reçoit ces propriétés :

- `event` : informations de l'événement chargées depuis Supabase (id, title, hosts, event_date, venue_name, venue_address, maps_url, cover_image_url, gallery, schedule, design, settings).
- `onRSVP(fullName, attendance, details?)` : fonction à appeler pour enregistrer une réponse dans la table commune `invitation_guests`. `details` accepte `partySize` (1 à 20) et `message` (1000 caractères max). Elle renvoie `true` si la réponse est enregistrée.
- `gifts` : coordonnées Mobile Money activées par les mariés dans le tableau de bord (`null` si les cadeaux sont désactivés).
- `sent` : indique qu'une réponse a été enregistrée.
- `error` : message d'erreur éventuel lors de l'enregistrement.

Exemple minimal :

```tsx
import type { ClientInvitationProps } from '../../App'

export default function Invitation({ event, onRSVP, sent, error }: ClientInvitationProps) {
  return (
    <main>
      <h1>{event.title}</h1>
      {event.hosts && <p>{event.hosts}</p>}
      {sent ? (
        <p>Merci pour votre réponse !</p>
      ) : (
        <form onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          void onRSVP(String(data.get('name') || ''), 'yes')
        }}>
          <input name="name" required placeholder="Votre nom" />
          <button type="submit">Confirmer ma présence</button>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </main>
  )
}
```

Le design de chaque fichier est indépendant. En revanche, l'authentification, le chargement des événements, le stockage RSVP et les règles d'accès restent centralisés dans Invitia/Supabase.

## Règles importantes

- Le nom du dossier doit correspondre exactement au slug de l'événement.
- Ne crée pas de deuxième projet Vite/React pour un client.
- N'intègre jamais de clé Supabase `service_role` dans le code frontend.
- Utilise `onRSVP` pour les confirmations : ne crée pas une deuxième logique de base de données dans la page client.
- Avant publication, vérifie le rendu mobile, les liens, les images et le formulaire RSVP.
- Chaque ajout de page personnalisée modifie le bundle commun : il faut donc redéployer Invitia pour rendre ce nouveau fichier disponible.
