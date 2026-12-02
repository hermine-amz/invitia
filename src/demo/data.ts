import type { GiftConfig } from '../gifts/gifts'

export interface CouplePhoto {
  id: string
  src: string
  alt: string
  title: string
  caption: string
  tag: string
  focalPoint: string
  aspect: 'portrait' | 'tall' | 'editorial'
}

export interface StoryChapter {
  number: string
  era: string
  title: string
  text: string
}

export interface CeremonyStep {
  number: string
  time: string
  title: string
  subtitle: string
  description: string
  ritualNote: string
}

export interface DressSwatch {
  id: string
  name: string
  subtitle: string
  hex: string
  accentHex: string
  textColor: string
  /** Who wears it, shown on the outfit photo. */
  audience: string
  /** Reference photo of the actual piece guests will wear. */
  photo: string
  photoAlt: string
  photoFocus: string
  mood: string
  forHer: string
  forHim: string
}

/** Date, time and venue of the dot ceremony (shown in the programme, hero and map). */
const VENUE_QUERY = 'Golden Tulip Le Diplomate, Boulevard de la Marina, Cotonou, Bénin'
export const EVENT = {
  dateLabel: 'Samedi 17 avril 2027',
  shortDate: '17 AVRIL 2027',
  welcome: '10h30',
  start: '11h00',
  // Ceremony start as an instant (11h00 in Cotonou, UTC+1), for the countdown.
  startsAt: '2027-04-17T10:00:00Z',
  city: 'Cotonou',
  venue: 'Golden Tulip Le Diplomate',
  address: 'Boulevard de la Marina, Cotonou, Bénin',
  mapsEmbed: `https://www.google.com/maps?q=${encodeURIComponent(VENUE_QUERY)}&z=16&output=embed`,
  mapsLink: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(VENUE_QUERY)}`,
  // Cotonou is UTC+1 all year: 10h30–18h00 local = 09:30–17:00 UTC.
  calendarLink:
    'https://calendar.google.com/calendar/render?action=TEMPLATE' +
    `&text=${encodeURIComponent('Cérémonie de dot — Priscy & Jux')}` +
    '&dates=20270417T093000Z/20270417T170000Z' +
    `&details=${encodeURIComponent('Accueil des familles dès 10h30, cérémonie à 11h00. Tenue : guipure blanche, gèlè rouge pour les femmes, fila rouge pour les hommes.')}` +
    `&location=${encodeURIComponent(VENUE_QUERY)}`,
}

export type EventInfo = typeof EVENT

/** The subset of a Supabase invitation_events row the invitation needs. */
export interface EventSource {
  event_date: string | null
  venue_name: string | null
  venue_address: string | null
  maps_url: string | null
}

const pad = (n: number) => String(n).padStart(2, '0')
const hhmm = (d: Date) => `${pad(d.getHours())}h${pad(d.getMinutes())}`
const calendarStamp = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`

/**
 * Date, time and venue shown by the invitation, from the event edited in the dashboard.
 * Times are shown in the guest's local time, exactly like the dashboard shows them.
 * Without an event (the public demo), the fixed EVENT block is used.
 */
export function eventInfo(event?: EventSource | null): EventInfo {
  if (!event) return EVENT
  const date = event.event_date ? new Date(event.event_date) : null
  const valid = date && !Number.isNaN(date.getTime()) ? date : null
  const venue = event.venue_name?.trim() || 'Lieu communiqué prochainement'
  const address = event.venue_address?.trim() || ''
  const parts = address.split(',').map((x) => x.trim()).filter(Boolean)
  const city = parts.length >= 2 ? parts[parts.length - 2] : parts[0] || event.venue_name?.trim() || ''
  const query = [event.venue_name?.trim(), address].filter(Boolean).join(', ')

  let dateLabel = 'Date communiquée prochainement'
  let shortDate = 'DATE À VENIR'
  let welcome = ''
  let start = ''
  let calendarLink = ''
  if (valid) {
    const long = valid.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    dateLabel = long.charAt(0).toUpperCase() + long.slice(1)
    shortDate = valid.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()
    start = hhmm(valid)
    // Families are welcomed half an hour before the ceremony starts.
    const welcomeAt = new Date(valid.getTime() - 30 * 60 * 1000)
    welcome = hhmm(welcomeAt)
    const end = new Date(valid.getTime() + 7 * 60 * 60 * 1000)
    calendarLink =
      'https://calendar.google.com/calendar/render?action=TEMPLATE' +
      `&text=${encodeURIComponent('Cérémonie de dot — Priscy & Jux')}` +
      `&dates=${calendarStamp(welcomeAt)}/${calendarStamp(end)}` +
      `&details=${encodeURIComponent(`Accueil des familles dès ${welcome}, cérémonie à ${start}. Tenue : guipure blanche, gèlè rouge pour les femmes, fila rouge pour les hommes.`)}` +
      (query ? `&location=${encodeURIComponent(query)}` : '')
  }

  return {
    dateLabel,
    shortDate,
    welcome,
    start,
    startsAt: valid ? valid.toISOString() : '',
    city,
    venue,
    address,
    mapsEmbed: query ? `https://www.google.com/maps?q=${encodeURIComponent(query)}&z=16&output=embed` : '',
    mapsLink:
      event.maps_url?.trim() ||
      (query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : ''),
    calendarLink,
  }
}

export const COUPLE_VIDEO = '/couple/c0c9bb85cc1cd1429ba9e98af6e04835_720w.mp4'

/**
 * Hero "living portrait": an intimate, almost still close-up that loops seamlessly.
 * The source has social-media icons burned into the bottom-right edge (x > ~94%,
 * y 84–98%) for its whole length, so every placement must crop that corner.
 */
export const HERO_PORTRAIT_VIDEO = '/couple/hero-portrait.mp4'
export const HERO_PORTRAIT_POSTER = '/couple/hero-poster.webp'
export const HERO_PORTRAIT_POSTER_JPG = '/couple/hero-poster.jpg'

/** Dance film poster: real frame at 13.5 s (both facing camera), so the poster-to-video swap is seamless. */
export const COUPLE_VIDEO_POSTER = '/couple/film-poster.webp'

/**
 * Hero background loop. The clip opens on a near-empty frame with a burned-in
 * "#JP2025" title until ~5.7 s, and fades to black from ~16.6 s.
 */
export const HERO_VIDEO_SEGMENT: [number, number] = [5.8, 16.5]

export interface FilmCaption {
  from: number
  to: number
  kicker: string
  text: string
}

/** Captions for the dedicated film section, timed to the full clip. */
export const FILM_CAPTIONS: FilmCaption[] = [
  { from: 6.0, to: 9.6, kicker: 'I', text: 'La joie' },
  { from: 10.0, to: 13.4, kicker: 'II', text: 'La complicité' },
  { from: 13.8, to: 16.6, kicker: 'III', text: 'Pour toujours' },
]

export const COUPLE_PHOTOS: CouplePhoto[] = [
  {
    id: 'embrace',
    src: '/couple/priscy and jux wedding.jpeg',
    alt: 'Jux embrassant tendrement Priscy dans leurs tenues champagne et broderies chocolat',
    title: 'La Tendresse',
    caption: 'Un instant suspendu entre deux sourires, scellé par l’élégance et la promesse.',
    tag: 'INTIMITÉ',
    focalPoint: '50% 24%',
    aspect: 'tall',
  },
  {
    id: 'hand-in-hand',
    src: '/couple/téléchargement (23).jpeg',
    alt: 'Priscy et Jux main dans la main, souriant dans leurs tenues traditionnelles couture',
    title: 'Main dans la main',
    caption: 'Deux silhouettes harmonieuses, brodées de feuilles caramel et cacao, tournées vers demain.',
    tag: 'COMPLICITÉ',
    focalPoint: '50% 22%',
    aspect: 'portrait',
  },
  {
    id: 'regal-duo',
    src: '/couple/priscyyyy and juma jux.jpeg',
    alt: 'Portrait éditorial de Priscy et Jux dans une pose royale et sereine',
    title: 'Allure Royale',
    caption: 'La grâce tranquille d’une union portée par la fierté de deux familles.',
    tag: 'HÉRITAGE',
    focalPoint: '50% 20%',
    aspect: 'portrait',
  },
  {
    id: 'closeup-bond',
    src: '/couple/téléchargement (25).jpeg',
    alt: 'Portrait rapproché de Priscy appuyée contre l’épaule de Jux',
    title: 'L’Évidence',
    caption: 'Un regard, une épaule sur laquelle reposer son cœur pour toute une vie.',
    tag: 'PORTRAIT',
    focalPoint: '50% 18%',
    aspect: 'tall',
  },
  {
    id: 'bride-grace',
    src: '/couple/téléchargement (24).jpeg',
    alt: 'Portrait solo de Priscy dans sa robe couture ivoire et broderies chocolat',
    title: 'Éclat de la Mariée',
    caption: 'Ivoire nacré, broderies botaniques chocolat et lumière dorée.',
    tag: 'COUTURE',
    focalPoint: '50% 18%',
    aspect: 'editorial',
  },
]

export const STORY_CHAPTERS: StoryChapter[] = [
  {
    number: 'I',
    era: 'Le commencement',
    title: 'Une rencontre qui change tout',
    text: 'Certains regards ont la douceur d’une évidence. Dès les premiers échanges, la simplicité, l’écoute et la joie ont tracé un lien naturel qui ne s’est jamais démenti.',
  },
  {
    number: 'II',
    era: 'L’harmonie',
    title: 'Grandir ensemble, pas à pas',
    text: 'Au fil des saisons, leurs valeurs, leurs rires et l’attachement profond à leurs racines ont bâti une complicité solide, lumineuse et résolument tournée vers l’avenir.',
  },
  {
    number: 'III',
    era: 'La promesse',
    title: 'L’union de deux familles',
    text: 'Aujourd’hui, Priscy & Jux honorent la tradition en réunissant leurs proches pour célébrer la dot : un moment d’alliance, de gratitude et de bénédictions partagées.',
  },
]

export const CEREMONY_SCHEDULE: CeremonyStep[] = [
  {
    number: '01',
    time: 'Ouverture',
    title: 'Accueil & Installation des Familles',
    subtitle: 'Hospitalité, salutations & chaleur',
    description: 'Les proches et les délégations des deux familles sont accueillis dans une atmosphère chaleureuse, rythmée par la musique et les retrouvailles.',
    ritualNote: 'Accueil protocolaire & rafraîchissements de bienvenue',
  },
  {
    number: '02',
    time: 'Tradition',
    title: 'Présentation & Paroles de Sagesse',
    subtitle: 'Respect des aînés & dialogue familial',
    description: 'Les porte-paroles des deux familles prennent la parole avec éloquence et humour pour présenter les lignées et sceller le respect mutuel.',
    ritualNote: 'Échanges symboliques & bénédictions des anciens',
  },
  {
    number: '03',
    time: 'Moment sacré',
    title: 'Cérémonie de la Dot & Entrée des Mariés',
    subtitle: 'L’alliance devant tous les proches',
    description: 'Le cœur vibrant de la journée : l’apparition rayonnante de Priscy & Jux, la remise des présents traditionnels et la bénédiction solennelle de leur union.',
    ritualNote: 'Cortège d’honneur, consentement & prières d’union',
  },
  {
    number: '04',
    time: 'Célébration',
    title: 'Banquet, Danses & Souvenirs',
    subtitle: 'Joie partagée & élégance festive',
    description: 'Place au festin, aux photographies de famille, aux pas de danse et aux instants inoubliables qui prolongeront la magie de cette journée.',
    ritualNote: 'Réception conviviale, séance photo & ouverture du bal',
  },
]

/**
 * Guests' dress code: white guipure lace for everyone, with a red accessory —
 * an embellished red gèlè for the women, a red fila (cap) for the men.
 */
export const DRESS_SWATCHES: DressSwatch[] = [
  {
    id: 'guipure',
    name: 'Guipure Blanche',
    subtitle: 'Pour toutes et tous',
    hex: '#F7F4EF',
    accentHex: '#FFFFFF',
    textColor: '#3D2317',
    audience: 'Femmes & hommes',
    photo: '/dress-code/guipure-blanche.jpg',
    photoAlt: 'Guipure blanche à grandes fleurs et filet en nid d’abeille, la tenue de tous les invités',
    photoFocus: '50% 45%',
    mood:
      'La tenue de tous nos invités : une guipure blanche à motifs floraux, lumineuse et ajourée, qui fera de l’assemblée un seul et même jardin.',
    forHer:
      'Robe, kaba ou ensemble pagne taillé dans la guipure blanche, la coupe de votre choix. Bijoux dorés bienvenus.',
    forHim:
      'Agbada, boubou ou ensemble tunique-pantalon en guipure blanche, porté avec des chaussures sobres.',
  },
  {
    id: 'gele',
    name: 'Gèlè Rouge',
    subtitle: 'L’accent des femmes',
    hex: '#9C1520',
    accentHex: '#E9B97A',
    textColor: '#FFF6EE',
    audience: 'Femmes',
    photo: '/dress-code/gele-rouge.jpg',
    photoAlt: 'Gèlè rouge en aso-oke à strass, noué en éventail, porté pour la cérémonie',
    photoFocus: '50% 30%',
    mood:
      'Les femmes rehaussent la guipure d’un gèlè rouge, en aso-oke scintillant parsemé de strass : la couronne de la célébration.',
    forHer:
      'Gèlè rouge noué en éventail (ou auto-gèlè prêt à porter), assorti si vous le souhaitez d’un ipele ou d’un sac rouge.',
    forHim: 'Le gèlè est réservé aux femmes ; messieurs, votre accent rouge est la fila.',
  },
  {
    id: 'fila',
    name: 'Fila Rouge',
    subtitle: 'L’accent des hommes',
    hex: '#8C131B',
    accentHex: '#5E0E12',
    textColor: '#FFF6EE',
    audience: 'Hommes',
    photo: '/dress-code/fila-rouge.jpg',
    photoAlt: 'Fila rouge en aso-oke tissé, la coiffe des hommes pour la cérémonie',
    photoFocus: '50% 28%',
    mood:
      'Les hommes complètent la guipure d’une fila rouge en aso-oke tissé, portée inclinée avec assurance.',
    forHer: 'La fila est réservée aux hommes ; mesdames, votre accent rouge est le gèlè.',
    forHim:
      'Fila rouge en aso-oke (style abeti-aja ou fila classique), assortie éventuellement d’une écharpe ou de chaussures rouges.',
  },
]

/**
 * Mobile Money details shown in « Un cadeau pour les mariés » (same shape as what
 * Supabase returns for a real event through get_event_gift_options).
 */
export const DEMO_GIFTS: GiftConfig = {
  channels: [
    { operator: 'mtn', phone: '0197000001', accountName: 'PRISCY & JUX' },
    { operator: 'moov', phone: '0195000002', accountName: 'PRISCY & JUX' },
    { operator: 'celtiis', phone: '0140000003', accountName: 'PRISCY & JUX' },
  ],
  // Opens the confirmation directly in this WhatsApp chat (Benin 10-digit format: 229 01 97 17 81 05).
  whatsappNumber: '2290197178105',
}
