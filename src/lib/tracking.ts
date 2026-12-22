import { supabase } from './supabase';

export const GOOGLE_ADS_CONVERSION_ID = 'AW-18649480624';
export const GOOGLE_ADS_PURCHASE_SEND_TO = 'AW-18649480624/OrbJCJbx6NEdELD74bxF';

export type AcquisitionChannel =
  | 'Google Ads'
  | 'Google Orgánico'
  | 'Facebook Ads'
  | 'Instagram Ads'
  | 'TikTok Ads'
  | 'Redes Sociales Orgánicas'
  | 'Tráfico Directo'
  | 'Referencia Externa'
  | 'Desconocido';

export interface AttributionSnapshot {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  gclid: string | null;
  gbraid: string | null;
  wbraid: string | null;
  fbclid: string | null;
  ttclid: string | null;
  ad_device: string | null;
  matchtype: string | null;
  network: string | null;
  campaignid: string | null;
  referrer: string | null;
  landing_path: string;
  channel: AcquisitionChannel;
  captured_at: string;
}

export interface StoredAttribution {
  first_touch: AttributionSnapshot;
  last_touch: AttributionSnapshot;
}

export type FunnelEventName =
  | 'page_view'
  | 'landing_view'
  | 'view_demo'
  | 'start_creation'
  | 'first_question_answered'
  | 'questionnaire_completed'
  | 'lyrics_generated'
  | 'lyrics_edited'
  | 'music_generation_started'
  | 'music_generation_completed'
  | 'song_played'
  | 'song_preview_completed'
  | 'sign_up'
  | 'login'
  | 'begin_checkout'
  | 'payment_failed'
  | 'purchase'
  | 'gift_created'
  | 'gift_downloaded'
  | 'gift_shared';

export interface VerifiedPurchasePayload {
  transaction_id: string;
  value: number;
  currency: string;
  item_id: string;
  item_name: string;
  provider?: string;
}

const ATTRIBUTION_STORAGE_KEY = 'mn_attribution_v1';
const TRACKED_PURCHASES_KEY = 'mn_tracked_tx_ids_v1';

// Claves prohibidas para garantizar 0% PII hacia Google/Meta/TikTok
const FORBIDDEN_PII_KEYS = new Set([
  'email', 'phone', 'telefono', 'lyrics', 'letra', 'story', 'historia',
  'answers', 'respuestas', 'photo', 'foto', 'audio', 'token', 'password',
  'names', 'nombres', 'recipient_name', 'author_name', 'address', 'direccion',
]);

// Deduplicación en memoria para evitar dobles disparos de React Strict Mode
const firedSessionKeys = new Set<string>();

export const safeUuid = (): string => {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {}
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

export const getOrCreateVisitorId = (): string => {
  try {
    let id = localStorage.getItem('mn_visitor_id');
    if (!id) {
      id = safeUuid();
      localStorage.setItem('mn_visitor_id', id);
    }
    return id;
  } catch {
    return safeUuid();
  }
};

export const getOrCreateSessionId = (): string => {
  try {
    let id = sessionStorage.getItem('mn_session_id');
    if (!id) {
      id = safeUuid();
      sessionStorage.setItem('mn_session_id', id);
    }
    return id;
  } catch {
    return safeUuid();
  }
};

export const getDeviceMetadata = () => {
  const ua = typeof navigator !== 'undefined' ? (navigator.userAgent || '') : '';
  let os = 'Unknown';
  let browser = 'Unknown';
  const deviceType = /Mobile|Android|iP(hone|od)|IEMobile|BlackBerry|Kindle/i.test(ua) ? 'Mobile' : 'Desktop';

  if (/Windows/.test(ua)) os = 'Windows';
  else if (/iPhone|iPad|iPod/.test(ua)) os = 'iOS';
  else if (/Mac OS X/.test(ua)) os = 'Mac OS';
  else if (/Android/.test(ua)) os = 'Android';
  else if (/Linux/.test(ua)) os = 'Linux';

  if (/BytedanceWebview|musical_ly|TikTok/i.test(ua)) browser = 'TikTok WebView';
  else if (/Instagram/i.test(ua)) browser = 'Instagram WebView';
  else if (/FBAN|FBAV/i.test(ua)) browser = 'Facebook WebView';
  else if (/Chrome/.test(ua) && !/Edge|OPR|Edg/.test(ua)) browser = 'Chrome';
  else if (/Safari/.test(ua) && !/Chrome|Edg/.test(ua)) browser = 'Safari';
  else if (/Firefox/.test(ua)) browser = 'Firefox';
  else if (/Edg/.test(ua)) browser = 'Edge';

  return { os, browser, deviceType };
};

export const classifyChannel = (params: {
  utm_source?: string | null;
  utm_medium?: string | null;
  gclid?: string | null;
  gbraid?: string | null;
  wbraid?: string | null;
  fbclid?: string | null;
  ttclid?: string | null;
  referrer?: string | null;
}): AcquisitionChannel => {
  const src = (params.utm_source || '').toLowerCase();
  const med = (params.utm_medium || '').toLowerCase();
  const ref = (params.referrer || '').toLowerCase();
  const isPaidMedium = /cpc|ppc|paid|ads|display|retargeting|sponsored/.test(med);

  // 1. Google Ads (señales inequívocas)
  if (params.gclid || params.gbraid || params.wbraid || (src.includes('google') && isPaidMedium)) {
    return 'Google Ads';
  }
  // 2. TikTok Ads
  if (params.ttclid || (src.includes('tiktok') && isPaidMedium)) {
    return 'TikTok Ads';
  }
  // 3. Instagram Ads
  if ((src.includes('instagram') || src === 'ig') && (isPaidMedium || !!params.fbclid)) {
    return 'Instagram Ads';
  }
  if (params.fbclid && ref.includes('instagram')) {
    return 'Instagram Ads';
  }
  // 4. Facebook Ads
  if (params.fbclid || ((src.includes('facebook') || src === 'fb' || src === 'meta') && isPaidMedium)) {
    return 'Facebook Ads';
  }
  // 5. Google Orgánico
  if (ref.includes('google.') && !params.gclid && !isPaidMedium) {
    return 'Google Orgánico';
  }
  // 6. Redes Sociales Orgánicas (sin señales de pago)
  if (
    ref.includes('facebook') ||
    ref.includes('fb.com') ||
    ref.includes('instagram') ||
    ref.includes('tiktok') ||
    ref.includes('whatsapp') ||
    ref.includes('wa.me') ||
    ref.includes('t.co') ||
    ref.includes('youtube') ||
    /facebook|instagram|tiktok|whatsapp/.test(src)
  ) {
    return 'Redes Sociales Orgánicas';
  }
  // 7. Referencia Externa
  if (ref && ref !== 'direct' && !ref.includes('medianaranja.mx')) {
    return 'Referencia Externa';
  }
  // 8. Tráfico Directo (sin referrer externo ni parámetros)
  if (!ref || ref === 'direct') {
    return 'Tráfico Directo';
  }
  return 'Desconocido';
};

export const captureAttribution = (pathname: string, search: string): StoredAttribution | null => {
  try {
    const qs = new URLSearchParams(search || '');
    const getParam = (k: string) => {
      const v = qs.get(k);
      return v && v.trim() ? v.trim().slice(0, 180) : null;
    };

    const refRaw = typeof document !== 'undefined' ? document.referrer || '' : '';
    const externalRef = refRaw && !refRaw.toLowerCase().includes('medianaranja.mx') ? refRaw.slice(0, 220) : null;

    const current: AttributionSnapshot = {
      utm_source: getParam('utm_source'),
      utm_medium: getParam('utm_medium'),
      utm_campaign: getParam('utm_campaign'),
      utm_content: getParam('utm_content'),
      utm_term: getParam('utm_term'),
      gclid: getParam('gclid'),
      gbraid: getParam('gbraid'),
      wbraid: getParam('wbraid'),
      fbclid: getParam('fbclid'),
      ttclid: getParam('ttclid'),
      ad_device: getParam('device'),
      matchtype: getParam('matchtype'),
      network: getParam('network'),
      campaignid: getParam('campaignid'),
      referrer: externalRef,
      landing_path: pathname,
      channel: 'Desconocido',
      captured_at: new Date().toISOString(),
    };
    current.channel = classifyChannel(current);

    let existing: StoredAttribution | null = null;
    try {
      const raw = localStorage.getItem(ATTRIBUTION_STORAGE_KEY);
      if (raw) existing = JSON.parse(raw);
    } catch {}

    const hasNewExternalSignal = Boolean(
      current.gclid ||
      current.gbraid ||
      current.wbraid ||
      current.fbclid ||
      current.ttclid ||
      current.utm_source ||
      current.utm_campaign ||
      current.campaignid ||
      current.referrer
    );

    const updated: StoredAttribution = existing
      ? {
          first_touch: existing.first_touch,
          last_touch: hasNewExternalSignal ? current : existing.last_touch,
        }
      : {
          first_touch: current,
          last_touch: current,
        };

    try {
      localStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(updated));
    } catch {}

    return updated;
  } catch {
    return null;
  }
};

export const getStoredAttribution = (): StoredAttribution | null => {
  try {
    const raw = localStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const sanitizeParams = (params: Record<string, any> = {}): Record<string, any> => {
  const clean: Record<string, any> = {};
  for (const [k, v] of Object.entries(params)) {
    if (FORBIDDEN_PII_KEYS.has(k.toLowerCase())) continue;
    if (v === undefined || v === null) continue;
    if (typeof v === 'string') {
      clean[k] = v.slice(0, 120);
    } else if (typeof v === 'number' || typeof v === 'boolean') {
      clean[k] = v;
    }
  }
  return clean;
};

/**
 * Emisor unificado del embudo (0% PII, tolerante a bloqueadores, deduplicable).
 */
export const trackFunnelEvent = (
  eventName: FunnelEventName,
  params: Record<string, any> = {},
  options?: { dedupeKey?: string; skipInternalDb?: boolean }
) => {
  try {
    if (options?.dedupeKey) {
      if (firedSessionKeys.has(options.dedupeKey)) return;
      firedSessionKeys.add(options.dedupeKey);
    }

    const safeParams = sanitizeParams(params);
    const attr = getStoredAttribution();
    const channel = attr?.last_touch?.channel || 'Desconocido';
    const campaign = attr?.last_touch?.utm_campaign || null;

    // 1. Google Tag Manager / GA4 dataLayer (sin PII)
    try {
      const w = window as any;
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({
        event: eventName,
        acquisition_channel: channel,
        ...(campaign ? { acquisition_campaign: campaign } : {}),
        ...safeParams,
      });
    } catch {}

    // 2. Mapeo limpio a Meta Pixel y TikTok Pixel (solo eventos estándar clave)
    try {
      const w = window as any;
      if (eventName === 'sign_up') {
        if (w.fbq) w.fbq('track', 'CompleteRegistration');
        if (w.ttq) w.ttq.track('CompleteRegistration');
      } else if (eventName === 'begin_checkout') {
        const val = typeof safeParams.value === 'number' ? safeParams.value : 399;
        if (w.fbq) w.fbq('track', 'InitiateCheckout', { value: val, currency: 'MXN' });
        if (w.ttq) w.ttq.track('InitiateCheckout', { content_type: 'product', value: val, currency: 'MXN' });
      } else if (eventName === 'start_creation' || eventName === 'view_demo') {
        if (w.ttq) {
          w.ttq.track('ViewContent', {
            content_type: 'product',
            content_id: eventName,
            value: 399,
            currency: 'MXN',
          });
        }
      }
    } catch {}

    // 3. Registro interno en Supabase `mn_analytics` para el Panel Admin
    if (!options?.skipInternalDb) {
      try {
        const path = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/';
        if (path.startsWith('/admin')) return;
        const { os, browser, deviceType } = getDeviceMetadata();
        supabase
          .from('mn_analytics')
          .insert({
            visitor_id: getOrCreateVisitorId(),
            session_id: getOrCreateSessionId(),
            path,
            device_type: deviceType,
            os,
            browser,
            referrer: attr?.last_touch?.referrer || 'Direct',
            event_type: 'funnel',
            event_details: {
              funnel_event: eventName,
              channel,
              first_channel: attr?.first_touch?.channel || channel,
              ...(campaign ? { campaign } : {}),
              ...safeParams,
            },
          })
          .then(() => {}, () => {});
      } catch {}
    }
  } catch {}
};

const hasLocallyTrackedTx = (txId: string): boolean => {
  if (firedSessionKeys.has(`tx:${txId}`)) return true;
  try {
    const raw = localStorage.getItem(TRACKED_PURCHASES_KEY);
    if (!raw) return false;
    const list: string[] = JSON.parse(raw);
    return Array.isArray(list) && list.includes(txId);
  } catch {
    return false;
  }
};

const markLocallyTrackedTx = (txId: string) => {
  firedSessionKeys.add(`tx:${txId}`);
  try {
    const raw = localStorage.getItem(TRACKED_PURCHASES_KEY);
    const list: string[] = raw ? JSON.parse(raw) : [];
    if (!list.includes(txId)) {
      const next = [...list.slice(-49), txId];
      localStorage.setItem(TRACKED_PURCHASES_KEY, JSON.stringify(next));
    }
  } catch {}
};

/**
 * Emite la conversión principal de COMPRA verificada en servidor.
 * - Deduplicada en servidor (`mn_payments.conversion_tracked_at`) y en cliente (`localStorage`).
 * - Envía conversión de Google Ads únicamente por `gtag` directo (evitando duplicado con GTM).
 * - Envía evento estándar `purchase` al `dataLayer` (para GA4) con `ecommerce.items`.
 */
export const trackVerifiedPurchase = (tx: VerifiedPurchasePayload) => {
  try {
    if (!tx?.transaction_id) return;
    if (hasLocallyTrackedTx(tx.transaction_id)) return;
    markLocallyTrackedTx(tx.transaction_id);

    const paidValue = Number(tx.value);
    const safeValue = Number.isFinite(paidValue) && paidValue >= 0 ? paidValue : 0;
    const currency = (tx.currency || 'MXN').toUpperCase();
    const w = window as any;

    // 1. Conversión Principal de Google Ads (solo si el importe pagado es > 0 para no contaminar ROAS con pruebas de $0)
    if (safeValue > 0 && typeof w.gtag === 'function') {
      try {
        w.gtag('event', 'conversion', {
          send_to: GOOGLE_ADS_PURCHASE_SEND_TO,
          value: safeValue,
          currency,
          transaction_id: tx.transaction_id,
        });
      } catch {}
    }

    // 2. Evento ecommerce GA4 / GTM dataLayer (sin PII)
    try {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ ecommerce: null }); // Limpieza recomendada por Google
      w.dataLayer.push({
        event: 'purchase',
        ecommerce: {
          transaction_id: tx.transaction_id,
          value: safeValue,
          currency,
          items: [
            {
              item_id: tx.item_id,
              item_name: tx.item_name,
              price: safeValue,
              quantity: 1,
            },
          ],
        },
      });
    } catch {}

    // 3. Meta Pixel & TikTok Pixel (solo si safeValue > 0, con transaction_id)
    if (safeValue > 0) {
      try {
        if (w.fbq) {
          w.fbq('track', 'Purchase', { value: safeValue, currency }, { eventID: tx.transaction_id });
        }
        if (w.ttq) {
          w.ttq.track('Purchase', {
            content_type: 'product',
            content_id: tx.item_id,
            content_name: tx.item_name,
            value: safeValue,
            currency,
          });
        }
      } catch {}
    }

    // 4. Registro interno en `mn_analytics` (embudo + ingresos verificados)
    trackFunnelEvent(
      'purchase',
      {
        transaction_id: tx.transaction_id,
        value: safeValue,
        currency,
        item_id: tx.item_id,
        provider: tx.provider || 'stripe',
      },
      { dedupeKey: `funnel_purchase:${tx.transaction_id}` }
    );
  } catch {}
};
