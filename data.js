/* =========================================================
   Voltra DS — Catálogo de Servicios Digitales (Argentina)
   Nota: Los precios son valores referenciales orientativos.
   Cambiá WHATSAPP_NUMBER por tu número real (sin + ni espacios).
   ========================================================= */

const BRAND_NAME = "Voltra DS";
const WHATSAPP_NUMBER = "5491178274790"; // Número oficial de WhatsApp Business Voltra DS
const INSTAGRAM_URL = "https://www.instagram.com/somosveltriads/";
const INSTAGRAM_HANDLE = "@somosveltriads";
const SUPABASE_URL = "https://ckdaskoguhgoflnrsvlc.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_CIZ01zfC_pAEOgd8EVwF1g_3Dn7CRgI";

const EXCHANGE_RATE_ARS_PER_USD = 1200; // Tipo de cambio de referencia solo para conversión visual

const SERVICE_LOGOS = {
  flow: `<svg viewBox="0 0 40 40" width="28" height="28" aria-hidden="true">
    <path d="M9 13.5C13.5 9 20.5 9 25 13.5L31 19.5C26.5 24 19.5 24 15 19.5L9 13.5Z" fill="#00f2c3" opacity="0.95"/>
    <path d="M9 26.5C13.5 22 20.5 22 25 26.5L31 20.5C26.5 16 19.5 16 15 20.5L9 26.5Z" fill="#00b386" opacity="0.88"/>
    <text x="20" y="24.5" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="11.5" font-weight="800" fill="#ffffff" letter-spacing="-0.4">flow</text>
  </svg>`,
  netflix: `<svg viewBox="0 0 40 40" width="28" height="28" aria-hidden="true">
    <path d="M11 6h5.6v28H11V6z" fill="#b20710"/>
    <path d="M23.4 6H29v28h-5.6V6z" fill="#b20710"/>
    <path d="M11 6h5.8L29 34h-5.8L11 6z" fill="#e50914"/>
  </svg>`,
  prime: `<svg viewBox="0 0 40 40" width="32" height="32" aria-hidden="true">
    <text x="20" y="20" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="10.2" font-weight="800" fill="#ffffff" letter-spacing="-0.2">prime</text>
    <path d="M8.5 25c6.8 5.2 16.2 5.2 22.8-.2" fill="none" stroke="#00a8e1" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M28.2 23.6l3.4.9-1.1 3.3" fill="none" stroke="#00a8e1" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  disney: `<svg viewBox="0 0 40 40" width="32" height="32" aria-hidden="true">
    <path d="M8 15.5C13.5 9.2 24.8 8.8 31 15" fill="none" stroke="#38bdf8" stroke-width="2.1" stroke-linecap="round"/>
    <text x="16.5" y="26.5" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="14" font-weight="800" fill="#ffffff">D</text>
    <path d="M28.5 16.5v9M24 21h9" stroke="#38bdf8" stroke-width="2.8" stroke-linecap="round"/>
  </svg>`,
  max: `<svg viewBox="0 0 40 40" width="32" height="32" aria-hidden="true">
    <text x="20" y="18" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="9.5" font-weight="800" fill="#c4b5fd" letter-spacing="0.4">HBO</text>
    <text x="20" y="29" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="12" font-weight="800" fill="#ffffff" letter-spacing="-0.3">max</text>
  </svg>`,
  paramount: `<svg viewBox="0 0 40 40" width="30" height="30" aria-hidden="true">
    <path d="M11 27l9-15 9 15H11z" fill="none" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
    <path d="M15.5 27l4.5-7.5 4.5 7.5" fill="#60a5fa" opacity="0.9"/>
    <circle cx="20" cy="7.5" r="1.1" fill="#ffffff"/>
    <circle cx="14.5" cy="9.5" r="1.05" fill="#ffffff"/>
    <circle cx="25.5" cy="9.5" r="1.05" fill="#ffffff"/>
    <circle cx="10.2" cy="13.2" r="1" fill="#ffffff"/>
    <circle cx="29.8" cy="13.2" r="1" fill="#ffffff"/>
    <path d="M20 30.5v5M17.5 33h5" stroke="#60a5fa" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  appletv: `<svg viewBox="0 0 40 40" width="30" height="30" aria-hidden="true">
    <path d="M14.2 13.8c.7-.9 1.9-1.6 3-1.6-.1 1.2-.6 2.3-1.3 3.1-.7.8-1.8 1.4-2.9 1.3.1-1.1.5-2 1.2-2.8z" fill="#ffffff"/>
    <path d="M19.8 25.8c-.9 1.3-1.9 2.6-3.3 2.6-1.4 0-1.9-.8-3.4-.8-1.5 0-2 .8-3.3.8-1.4 0-2.5-1.4-3.4-2.7-1.9-2.7-3.3-7.6-1.3-11 1-1.6 2.6-2.7 4.4-2.7 1.4 0 2.7.9 3.5.9.8 0 2.4-1.1 4-.9.7 0 2.6.3 3.8 2.1-.1.1-2.3 1.3-2.2 4 .1 3.1 2.7 4.2 2.8 4.2-.1.2-.5 1.5-1.6 3.5z" fill="#ffffff" transform="translate(2.5 -2) scale(0.76)"/>
    <text x="27.2" y="25.5" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="13.5" font-weight="700" fill="#ffffff" letter-spacing="-0.4">tv</text>
  </svg>`,
  spotify: `<svg viewBox="0 0 40 40" width="30" height="30" aria-hidden="true">
    <circle cx="20" cy="20" r="15" fill="#1db954"/>
    <path d="M12.2 15.6c5.4-1.6 11.4-1.3 16.2 1.4" fill="none" stroke="#08120c" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M13.5 20.5c4.5-1.3 9.5-1 13.5 1.3" fill="none" stroke="#08120c" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M14.8 25c3.6-1 7.6-.8 10.8 1.1" fill="none" stroke="#08120c" stroke-width="1.9" stroke-linecap="round"/>
  </svg>`,
  youtube: `<svg viewBox="0 0 40 40" width="32" height="32" aria-hidden="true">
    <rect x="4.5" y="9.5" width="31" height="21" rx="6.2" fill="#ff0033"/>
    <path d="M17.2 15.2l9.4 4.8-9.4 4.8V15.2z" fill="#ffffff"/>
  </svg>`,
};

function getServiceLogo(id, fallback = "V") {
  return SERVICE_LOGOS[id] || fallback;
}

const CATEGORY_LABELS = {
  video: "Películas y Series",
  live: "TV en Vivo y Deportes",
  music: "Música",
  niche: "Anime y Cine de Autor",
};

const SERVICES = [
  {
    id: "netflix",
    name: "Netflix",
    short: "N",
    color: "#e50914",
    category: "video",
    tags: ["video", "4k"],
    rating: 4.8,
    featured: 2,
    has4k: true,
    maxQuality: "4K HDR",
    maxScreens: 4,
    liveTv: "no",
    liveTvLabel: "No",
    sports: "partial",
    sportsLabel: "Eventos puntuales",
    downloads: true,
    url: "https://www.netflix.com/ar/",
    description:
      "La plataforma más popular de series, películas y documentales originales, con perfiles personalizados, juegos móviles incluidos y opciones en Ultra HD 4K.",
    highlights: [
      "Originales globales de alto presupuesto",
      "Perfiles infantiles con control parental",
      "Descargas offline en celulares y tablets",
      "Juegos móviles incluidos sin costo extra",
    ],
    content: [
      "Stranger Things",
      "El Eternauta",
      "Black Mirror",
      "Cobra Kai",
      "Documentales y stand-up",
    ],
    devices: "Smart TV, web, Android, iOS, PlayStation, Xbox, Chromecast",
    keywords: "netflix series peliculas originales 4k hdr juegos stranger things eternauta",
    plans: [
      { name: "Pantalla", priceArs: 11999, quality: "4K UHD + HDR", screens: 1, ads: "1 pantalla", period: "/mes" },
      { name: "Cuenta Completa", priceArs: 14499, quality: "4K UHD + HDR", screens: 4, ads: "Cuenta completa", period: "/mes" },
    ],
  },
  {
    id: "flow",
    name: "Flow TV Full",
    short: "F",
    color: "#00d2a0",
    category: "live",
    tags: ["live", "video", "4k"],
    rating: 4.6,
    featured: 1,
    isMainService: true,
    has4k: true,
    maxQuality: "4K (según canal)",
    maxScreens: 4,
    liveTv: "yes",
    liveTvLabel: "Sí (+100 canales)",
    sports: "yes",
    sportsLabel: "Pack Fútbol incluido",
    downloads: true,
    url: "https://www.flow.com.ar/",
    description:
      "Nuestro servicio principal: Flow TV Full con Pack Fútbol incluido e incluye prueba. TV en vivo, noticias, deportes y on demand. Plan de 1 mes (1 pantalla); a partir de 3 meses incluye hasta 4 dispositivos disponibles. Activación por WhatsApp.",
    highlights: [
      "Incluye prueba antes de confirmar",
      "Nuestro servicio principal en Voltra DS",
      "Pack Fútbol incluido en todos los planes",
      "A partir de 3 meses: hasta 4 dispositivos disponibles",
    ],
    content: [
      "Liga Profesional (Pack Fútbol)",
      "Noticias y aire en vivo",
      "Series y cine argentino",
      "Música y festivales en vivo",
    ],
    devices: "Deco Flow, Smart TV, web, Android, iOS, Flow Box",
    keywords: "flow tv full personal telecom tv en vivo canales cable pack futbol deportes argentina 3 meses 6 meses 4 dispositivos whatsapp principal prueba gratis demo",
    plans: [
      { name: "1 Mes (Pack Fútbol)", priceArs: 9999, quality: "Full HD / 4K", screens: 1, ads: "1 pantalla · Pack Fútbol · Incluye prueba", period: "/mes" },
      { name: "3 Meses (Pack Fútbol)", priceArs: 14999, quality: "Full HD / 4K", screens: 4, ads: "4 dispositivos · Pack Fútbol · Incluye prueba", period: "/3 meses" },
      { name: "6 Meses (Pack Fútbol)", priceArs: 24999, quality: "Full HD / 4K", screens: 4, ads: "4 dispositivos · Pack Fútbol · Incluye prueba", period: "/6 meses" },
    ],
  },
  {
    id: "prime",
    name: "Prime Video",
    short: "P",
    color: "#00a8e1",
    category: "video",
    tags: ["video", "4k"],
    rating: 4.7,
    featured: 3,
    has4k: true,
    maxQuality: "4K HDR",
    maxScreens: 3,
    liveTv: "no",
    liveTvLabel: "Canales extra",
    sports: "partial",
    sportsLabel: "NBA / eventos",
    downloads: true,
    url: "https://www.primevideo.com/",
    description:
      "El servicio de streaming de Amazon destaca por su excelente relación precio-calidad, gran catálogo de películas recientes, series propias y reproducción en 4K HDR.",
    highlights: [
      "Uno de los precios base más competitivos",
      "X-Ray con info de actores y música en tiempo real",
      "Hasta 3 reproducciones simultáneas desde el plan base",
      "Alquiler y compra de estrenos digitales",
    ],
    content: [
      "The Boys",
      "Fallout",
      "The Rings of Power",
      "Argentina, 1985",
      "Clásicos de cine",
    ],
    devices: "Smart TV, Fire TV, web, Android, iOS, consolas",
    keywords: "prime video amazon peliculas series 4k hdr economico the boys fallout",
    plans: [
      { name: "Cuenta Completa", priceArs: 9999, quality: "4K UHD + HDR", screens: 3, ads: "Cuenta completa", period: "/mes" },
    ],
  },
  {
    id: "disney",
    name: "Disney+",
    short: "D+",
    color: "#38bdf8",
    category: "live",
    tags: ["video", "live", "4k"],
    rating: 4.7,
    featured: 4,
    has4k: true,
    maxQuality: "4K Dolby Vision",
    maxScreens: 4,
    liveTv: "yes",
    liveTvLabel: "Canales ESPN",
    sports: "yes",
    sportsLabel: "Sí (ESPN, F1, Libertadores)",
    downloads: true,
    url: "https://www.disneyplus.com/es-ar",
    description:
      "Reúne en una sola app Disney, Pixar, Marvel, Star Wars, National Geographic, el catálogo adulto de Star y todo el deporte en vivo de ESPN.",
    highlights: [
      "Deportes en vivo: Copa Libertadores, Premier League y F1",
      "Franquicias familiares completas en un solo lugar",
      "Series y comedias de Star (Los Simpson, The Bear)",
      "Calidad Dolby Vision y Dolby Atmos en plan Premium",
    ],
    content: [
      "ESPN en vivo y F1",
      "Marvel y Star Wars",
      "The Bear y Only Murders",
      "Pixar y clásicos Disney",
    ],
    devices: "Smart TV, web, Android, iOS, Chromecast, consolas",
    keywords: "disney plus star espn futbol formula 1 f1 libertadores marvel pixar simpson 4k deportes",
    plans: [
      { name: "Pantalla", priceArs: 7999, quality: "4K UHD + HDR", screens: 1, ads: "1 pantalla + ESPN", period: "/mes" },
      { name: "Cuenta Completa", priceArs: 16999, quality: "4K UHD + HDR", screens: 4, ads: "Cuenta completa + ESPN", period: "/mes" },
    ],
  },
  {
    id: "max",
    name: "HBO Max",
    short: "M",
    color: "#8b5cf6",
    category: "video",
    tags: ["video", "4k"],
    rating: 4.8,
    featured: 5,
    has4k: true,
    maxQuality: "4K Dolby Vision",
    maxScreens: 4,
    liveTv: "no",
    liveTvLabel: "No",
    sports: "partial",
    sportsLabel: "Eventos selectos",
    downloads: true,
    url: "https://www.max.com/",
    description:
      "El hogar de HBO, Warner Bros., DC, Discovery y el cine de estreno. Reconocida por tener algunas de las series más premiadas de la televisión.",
    highlights: [
      "Catálogo completo de HBO Originales",
      "Estrenos de Warner Bros. poco después del cine",
      "Documentales de Discovery y contenido infantil",
      "Plan Platino con 4K Dolby Atmos y 4 pantallas",
    ],
    content: [
      "The Last of Us",
      "House of the Dragon",
      "Succession",
      "Harry Potter y DC",
      "Rick and Morty",
    ],
    devices: "Smart TV, web, Android, iOS, PlayStation, Xbox",
    keywords: "hbo max warner dc harry potter last of us house of the dragon 4k series cine",
    plans: [
      { name: "Mensual", priceArs: 4999, quality: "4K UHD + HDR", screens: 4, ads: "Activación por WhatsApp", period: "/mes" },
    ],
  },
  {
    id: "paramount",
    name: "Paramount+",
    short: "P+",
    color: "#0064ff",
    category: "video",
    tags: ["video", "live"],
    rating: 4.2,
    featured: 6,
    has4k: false,
    maxQuality: "Full HD / 4K selecto",
    maxScreens: 2,
    liveTv: "partial",
    liveTvLabel: "Eventos puntuales",
    sports: "partial",
    sportsLabel: "Partidos puntuales",
    downloads: true,
    url: "https://www.paramountplus.com/",
    description:
      "Películas de Paramount Pictures, series de Showtime, contenido de Telefe, Nickelodeon y clásicos como South Park a un precio muy accesible.",
    highlights: [
      "Precio económico frente a otros gigantes",
      "Incluye clásicos de MTV, Comedy Central y Nick",
      "Series locales y novelas de Telefe",
      "Buen catálogo de sagas de acción y nostalgia",
    ],
    content: [
      "Yellowjackets",
      "Tulsa King",
      "South Park",
      "Misión Imposible",
      "Bob Esponja y Paw Patrol",
    ],
    devices: "Smart TV, web, Android, iOS, Chromecast",
    keywords: "paramount plus telefe showtime nickelodeon south park barato peliculas series",
    plans: [
      { name: "Mensual", priceArs: 4999, quality: "Full HD (1080p)", screens: 2, ads: "Sin anuncios · Activación por WhatsApp", period: "/mes" },
    ],
  },
  {
    id: "appletv",
    name: "Apple TV+",
    short: "TV+",
    color: "#e2e8f0",
    category: "video",
    tags: ["video", "4k"],
    rating: 4.7,
    featured: 7,
    has4k: true,
    maxQuality: "4K Dolby Vision",
    maxScreens: 6,
    liveTv: "no",
    liveTvLabel: "No",
    sports: "partial",
    sportsLabel: "MLS (pack aparte)",
    downloads: true,
    url: "https://tv.apple.com/",
    description:
      "Catálogo más chico pero ultra curado: 100% producciones originales con altísima calidad visual, actuaciones de cine y hasta 6 pantallas para compartir en familia.",
    highlights: [
      "Máxima calidad de imagen y sonido en streaming",
      "Sin anuncios y hasta 6 dispositivos en simultáneo",
      "Ciencia ficción, drama y comedias premiadas",
      "Se puede compartir con En Familia de Apple",
    ],
    content: [
      "Severance",
      "Ted Lasso",
      "Silo",
      "The Morning Show",
      "Killers of the Flower Moon",
    ],
    devices: "Apple TV, iPhone, iPad, Mac, Smart TV, web, consolas",
    keywords: "apple tv plus severance ted lasso silo 4k hdr calidad original familia",
    plans: [
      { name: "Mensual", priceArs: 14999, quality: "4K Dolby Vision", screens: 6, ads: "Sin anuncios · Activación por WhatsApp", period: "/mes" },
    ],
  },
  {
    id: "spotify",
    name: "Spotify",
    short: "S",
    color: "#1db954",
    category: "music",
    tags: ["music"],
    rating: 4.9,
    featured: 8,
    has4k: false,
    maxQuality: "Audio 320 kbps",
    maxScreens: 1,
    liveTv: "no",
    liveTvLabel: "No",
    sports: "no",
    sportsLabel: "No",
    downloads: true,
    url: "https://www.spotify.com/ar/",
    description:
      "La app líder de música y podcasts en el mundo. Playlists algorítmicas increíbles, letras sincronizadas, descargas sin conexión y planes para parejas o familias.",
    highlights: [
      "Descubrimiento semanal y playlists personalizadas",
      "Enorme catálogo de podcasts argentinos e internacionales",
      "Modo sin conexión y saltos ilimitados",
      "Spotify Connect para controlar parlantes y PC",
    ],
    content: [
      "Más de 100 millones de canciones",
      "Podcasts y audiolibros",
      "Letras en tiempo real",
      "Sesiones en grupo (Jam)",
    ],
    devices: "Android, iOS, PC, Mac, web, Smart TV, Auto, consolas",
    keywords: "spotify musica podcasts audio playlists de por vida pago unico rock cumbia trap",
    plans: [
      { name: "De por vida", priceArs: 14999, quality: "Audio Muy Alta", screens: 1, ads: "Pago único · Sin anuncios", period: " único" },
    ],
  },
  {
    id: "youtube",
    name: "YouTube Premium",
    short: "YT",
    color: "#ff0033",
    category: "music",
    tags: ["music", "video", "4k"],
    rating: 4.8,
    featured: 9,
    has4k: true,
    maxQuality: "4K 60fps + Music",
    maxScreens: 1,
    liveTv: "partial",
    liveTvLabel: "Streams y radios",
    sports: "no",
    sportsLabel: "No",
    downloads: true,
    url: "https://www.youtube.com/premium",
    description:
      "Elimina todos los anuncios en YouTube, habilita reproducción en segundo plano y descargas, e incluye YouTube Music Premium completo sin pagar doble.",
    highlights: [
      "Cero anuncios en TV, celular y computadora",
      "Incluye YouTube Music Premium gratis",
      "Reproducción en segundo plano con pantalla apagada",
      "Ideal si mirás streaming, podcasts y recitales",
    ],
    content: [
      "Videos sin interrupciones",
      "Recitales, vivos y podcasts",
      "YouTube Music completo",
      "Descargas offline",
    ],
    devices: "Smart TV, web, Android, iOS, consolas, Chromecast",
    keywords: "youtube premium musica sin anuncios video segundo plano 4k podcasts 3 meses a dominio",
    plans: [
      { name: "A dominio (3 Meses)", priceArs: 7999, quality: "1080p Enhanced / 4K", screens: 1, ads: "3 meses · Incluye YT Music", period: "/3 meses" },
    ],
  },
];

const PRESET_COMBOS = {
  cine: {
    label: "Pack Cinéfilo",
    items: [
      { id: "netflix", planIndex: 0 },
      { id: "max", planIndex: 0 },
      { id: "appletv", planIndex: 0 },
    ],
  },
  familia: {
    label: "Familia + Deportes",
    items: [
      { id: "flow", planIndex: 1 },
      { id: "disney", planIndex: 1 },
      { id: "netflix", planIndex: 1 },
    ],
  },
  ahorro: {
    label: "Pack Ahorro",
    items: [
      { id: "prime", planIndex: 0 },
      { id: "paramount", planIndex: 0 },
      { id: "max", planIndex: 0 },
    ],
  },
  musica: {
    label: "Entretenimiento Total",
    items: [
      { id: "netflix", planIndex: 0 },
      { id: "prime", planIndex: 0 },
      { id: "youtube", planIndex: 0 },
      { id: "spotify", planIndex: 0 },
    ],
  },
};

/* Freeze catalog & pricing so scripts/console cannot mutate prices at runtime */
function deepFreeze(obj) {
  if (obj && typeof obj === "object" && !Object.isFrozen(obj)) {
    Object.freeze(obj);
    Object.getOwnPropertyNames(obj).forEach((key) => {
      deepFreeze(obj[key]);
    });
  }
  return obj;
}

deepFreeze(CATEGORY_LABELS);
deepFreeze(SERVICE_LOGOS);
deepFreeze(SERVICES);
deepFreeze(PRESET_COMBOS);
