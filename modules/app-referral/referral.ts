// T-033 : regles partagees des liens de telechargement par commercial (sans acces base).

export const PLAY_STORE_PACKAGE = "com.zangochap.zangochap";
export const APP_STORE_URL = "https://apps.apple.com/ci/app/zangochap/id6737241287";
export const PLAY_STORE_BASE_URL = `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE}`;

/** Chemin public du lien court : https://zangochap.in/app/<CODE>. */
export const REFERRAL_PATH = "/app";

/** Roles qui recoivent un lien personnel. */
export const REFERRAL_OWNER_ROLES = ["COMMERCIAL"];

const CODE_PATTERN = /^[A-Z]{3}[0-9]{2,4}$/;

/** Code saisi ou lu dans une URL : majuscules, sans espaces ; null s'il n'a pas la bonne forme. */
export function normalizeReferralCode(value: unknown): string | null {
  const code = String(value ?? "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  return CODE_PATTERN.test(code) ? code : null;
}

/** Trois lettres tirees du nom (sans accents) + chiffres, ex. « Awa Kone » -> AWA12. */
export function referralCodeCandidate(name: string, digits = 2) {
  const letters = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
  const prefix = (letters + "ZCX").slice(0, 3);
  const max = 10 ** digits;
  const min = 10 ** (digits - 1);
  return `${prefix}${Math.floor(min + Math.random() * (max - min))}`;
}

/** Parametre « referrer » transmis a Google Play puis relu par l'application (Install Referrer). */
export function playStoreReferrer(code: string) {
  return `utm_source=zangochap&utm_medium=commercial&utm_campaign=${code}`;
}

export function playStoreUrl(code?: string | null) {
  return code ? `${PLAY_STORE_BASE_URL}&referrer=${encodeURIComponent(playStoreReferrer(code))}` : PLAY_STORE_BASE_URL;
}

/** Retrouve le code dans la chaine Install Referrer (« utm_campaign=AWA12 », ou le code seul). */
export function codeFromInstallReferrer(referrer: unknown): string | null {
  const raw = String(referrer ?? "").trim();
  if (!raw) return null;
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    // Chaine deja decodee ou mal formee : on la lit telle quelle.
  }
  const params = new URLSearchParams(decoded);
  return normalizeReferralCode(params.get("utm_campaign")) || normalizeReferralCode(decoded);
}

export type ReferralPlatform = "android" | "ios" | "other";

export function platformFromUserAgent(userAgent: string | null | undefined): ReferralPlatform {
  const ua = String(userAgent || "");
  if (/android/i.test(ua)) return "android";
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && /mobile/i.test(ua))) return "ios";
  return "other";
}

/** Apercus de lien (WhatsApp, Facebook...) et robots : pas un clic de client. */
export function isBotUserAgent(userAgent: string | null | undefined) {
  const ua = String(userAgent || "");
  if (!ua) return true;
  return /bot|crawl|spider|slurp|facebookexternalhit|facebot|whatsapp|telegram|twitterbot|slackbot|discord|linkedin|skype|preview|headless|curl|wget|python|node-fetch|axios/i.test(ua);
}

export function referralUrl(origin: string, code: string) {
  return `${origin.replace(/\/$/, "")}${REFERRAL_PATH}/${code}`;
}
