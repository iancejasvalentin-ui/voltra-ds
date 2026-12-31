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
const RESELLER_MIN_QTY = 5; // Compra mínima mayorista por plataforma

/* Datos de cobro Naranja X (reemplazá por tu Alias / CVU / Titular real) */
const PAYMENT_CONFIG = Object.freeze({
  provider: "Cualquier banco o billetera (recibe Naranja X)",
  alias: "ianvalenn",
  cvu: "4530000800016262644762",
  holder: "Valentin Ian Cejas",
  cardNote: "¿Preferís pagar con tarjeta o QR? Pedinos el link de pago por WhatsApp.",
});

const EXCHANGE_RATE_ARS_PER_USD = 1200; // Tipo de cambio de referencia solo para conversión visual
const VOLTRA_COIN_ARS = 1000; // 1 Voltra Moneda (VM) = $1.000 ARS

function arsToVm(ars) {
  return Math.round((Number(ars) || 0) / 500) / 2;
}

function formatVm(ars) {
  const vm = arsToVm(ars);
  return `${vm.toLocaleString("es-AR", { minimumFractionDigits: 0, maximumFractionDigits: 1 })} VM`;
}

function formatVmExact(ars) {
  const vm = Math.round((Number(ars) || 0) / 10) / 100;
  return `${vm.toLocaleString("es-AR", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} VM`;
}

const SERVICE_LOGOS = {
  flow: "logos/flow.svg",
  netflix: "logos/netflix.svg",
  prime: "logos/prime.svg",
  disney: "logos/disney.svg",
  max: "logos/max.svg",
  paramount: "logos/paramount.svg",
  appletv: "logos/appletv.svg",
  spotify: "logos/spotify.svg",
  youtube: "logos/youtube.svg",
};

function getServiceLogo(id, fallback = "V") {
  const src = SERVICE_LOGOS[id];
  if (!src) return fallback;
  return `<img class="real-logo real-logo-${id}" src="${src}" alt="" loading="lazy" decoding="async" />`;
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
      { name: "Pantalla", priceArs: 11999, resellerPriceArs: 9499, quality: "4K UHD + HDR", screens: 1, ads: "1 pantalla", period: "/mes" },
      { name: "Cuenta Completa", priceArs: 14499, resellerPriceArs: 11499, quality: "4K UHD + HDR", screens: 4, ads: "Cuenta completa", period: "/mes" },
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
      { name: "1 Mes (Pack Fútbol)", priceArs: 9999, resellerPriceArs: 7999, quality: "Full HD / 4K", screens: 1, ads: "1 pantalla · Pack Fútbol · Incluye prueba", period: "/mes" },
      { name: "3 Meses (Pack Fútbol)", priceArs: 14999, resellerPriceArs: 11999, quality: "Full HD / 4K", screens: 4, ads: "4 dispositivos · Pack Fútbol · Incluye prueba", period: "/3 meses" },
      { name: "6 Meses (Pack Fútbol)", priceArs: 24999, resellerPriceArs: 19999, quality: "Full HD / 4K", screens: 4, ads: "4 dispositivos · Pack Fútbol · Incluye prueba", period: "/6 meses" },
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
      { name: "Cuenta Completa", priceArs: 9999, resellerPriceArs: 7999, quality: "4K UHD + HDR", screens: 3, ads: "Cuenta completa", period: "/mes" },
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
      { name: "Pantalla", priceArs: 7999, resellerPriceArs: 6499, quality: "4K UHD + HDR", screens: 1, ads: "1 pantalla + ESPN", period: "/mes" },
      { name: "Cuenta Completa", priceArs: 16999, resellerPriceArs: 13499, quality: "4K UHD + HDR", screens: 4, ads: "Cuenta completa + ESPN", period: "/mes" },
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
      { name: "Mensual", priceArs: 4999, resellerPriceArs: 3999, quality: "4K UHD + HDR", screens: 4, ads: "Activación por WhatsApp", period: "/mes" },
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
      { name: "Mensual", priceArs: 4999, resellerPriceArs: 3999, quality: "Full HD (1080p)", screens: 2, ads: "Sin anuncios · Activación por WhatsApp", period: "/mes" },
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
      { name: "Mensual", priceArs: 14999, resellerPriceArs: 11999, quality: "4K Dolby Vision", screens: 6, ads: "Sin anuncios · Activación por WhatsApp", period: "/mes" },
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
      { name: "De por vida", priceArs: 14999, resellerPriceArs: 11999, quality: "Audio Muy Alta", screens: 1, ads: "Pago único · Sin anuncios", period: " único" },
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
      { name: "A dominio (3 Meses)", priceArs: 7999, resellerPriceArs: 6499, quality: "1080p Enhanced / 4K", screens: 1, ads: "3 meses · Incluye YT Music", period: "/3 meses" },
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
