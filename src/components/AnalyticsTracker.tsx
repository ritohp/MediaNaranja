import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { captureAttribution, trackFunnelEvent } from '../lib/tracking';

const META_PIXEL_ID = import.meta.env.VITE_META_PIXEL_ID;
const TIKTOK_PIXEL_ID = import.meta.env.VITE_TIKTOK_PIXEL_ID;
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Declare global types for tracking scripts
declare global {
  interface Window {
    fbq?: any;
    ttq?: any;
    gtag?: (...args: any[]) => void;
    dataLayer?: any[];
  }
}

const initMetaPixel = (pixelId: string) => {
  if (window.fbq) return;
  (function(f,b,e,v,n,t,s) {
    if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};
    if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
    n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];
    s.parentNode.insertBefore(t,s)
  })(window, document,'script','https://connect.facebook.net/en_US/fbevents.js');
  window.fbq('init', pixelId);
};

const initTikTokPixel = (pixelId: string) => {
  if (window.ttq) return;
  (function (w, d, t) {
    w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};var a=d.createElement("script");a.type="text/javascript",a.async=!0,a.src=r+"?sdkid="+e+"&lib="+t;var c=d.getElementsByTagName("script")[0];c.parentNode.insertBefore(a,c)};
    ttq.load(pixelId);
  })(window, document, 'ttq');
};

const getDeviceInfo = () => {
  const ua = navigator.userAgent || '';
  let os = 'Unknown';
  let browser = 'Unknown';
  const deviceType = /Mobile|Android|iP(hone|od)|IEMobile|BlackBerry|Kindle/i.test(ua) ? 'Mobile' : 'Desktop';

  if (/Windows/.test(ua)) os = 'Windows';
  else if (/iPhone|iPad|iPod/.test(ua)) os = 'iOS';
  else if (/Mac OS X/.test(ua)) os = 'Mac OS';
  else if (/Android/.test(ua)) os = 'Android';
  else if (/Linux/.test(ua)) os = 'Linux';

  if (/BytedanceWebview|musical_ly|TikTok/i.test(ua)) browser = 'TikTok WebView';
  else if (/FBAN|FBAV|Instagram/i.test(ua)) browser = 'Meta WebView';
  else if (/Chrome/.test(ua) && !/Edge|OPR|Edg/.test(ua)) browser = 'Chrome';
  else if (/Safari/.test(ua) && !/Chrome|Edg/.test(ua)) browser = 'Safari';
  else if (/Firefox/.test(ua)) browser = 'Firefox';
  else if (/Edg/.test(ua)) browser = 'Edge';

  return { os, browser, deviceType };
};

const safeUuid = () => {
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

// Cachear email de sesión en memoria para no bloquear clics/pageviews esperando getSession()
let cachedUserEmail: string | null = null;
let authListenerInitialized = false;

const ensureAuthEmailCache = () => {
  if (authListenerInitialized) return;
  authListenerInitialized = true;
  try {
    supabase.auth.getSession().then(({ data }) => {
      cachedUserEmail = data?.session?.user?.email || null;
    }).catch(() => {});
    supabase.auth.onAuthStateChange((event, session) => {
      cachedUserEmail = session?.user?.email || null;
      if (event === 'SIGNED_IN' && session?.user) {
        trackFunnelEvent('login', { method: 'auth_session' }, { dedupeKey: `login:${session.user.id}` });
      }
    });
  } catch {}
};

// Envío con keepalive para pagehide / cierre de WebView (TikTok/iOS/Android)
const sendKeepaliveAnalytics = (payload: Record<string, any>) => {
  try {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    fetch(`${SUPABASE_URL}/rest/v1/mn_analytics`, {
      method: 'POST',
      keepalive: true,
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(payload),
    }).catch(() => {});
  } catch {}
};

let hasTrackedInitialMetaPageView = false;
let hasTrackedInitialTikTokPageView = false;

export default function AnalyticsTracker() {
  const location = useLocation();

  useEffect(() => {
    ensureAuthEmailCache();

    let isIgnored = false;
    try {
      if (location.search.includes('ignore_me=true')) {
        localStorage.setItem('mn_ignore_analytics', 'true');
      }
      isIgnored = localStorage.getItem('mn_ignore_analytics') === 'true';
    } catch {}

    if (location.pathname.startsWith('/admin') || isIgnored) {
      return;
    }

    try {
      if (META_PIXEL_ID) initMetaPixel(META_PIXEL_ID);
      if (TIKTOK_PIXEL_ID) initTikTokPixel(TIKTOK_PIXEL_ID);
    } catch {}

    let visitorId: string | null = null;
    try {
      visitorId = localStorage.getItem('mn_visitor_id');
      if (!visitorId) {
        visitorId = safeUuid();
        localStorage.setItem('mn_visitor_id', visitorId);
      }
    } catch {
      visitorId = safeUuid();
    }

    let sessionId: string | null = null;
    try {
      sessionId = sessionStorage.getItem('mn_session_id');
      if (!sessionId) {
        sessionId = safeUuid();
        sessionStorage.setItem('mn_session_id', sessionId);
      }
    } catch {
      sessionId = safeUuid();
    }

    const { os, browser, deviceType } = getDeviceInfo();
    const attr = captureAttribution(location.pathname, location.search);
    const referrer = document.referrer || 'Direct';
    const fullPath = location.pathname + location.search;
    const mountedAt = Date.now();
    const initialVisibility = typeof document !== 'undefined' ? document.visibilityState : 'unknown';
    const viewport = typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'unknown';
    const channel = attr?.last_touch?.channel || 'Desconocido';
    const firstChannel = attr?.first_touch?.channel || channel;
    const campaign = attr?.last_touch?.utm_campaign || null;
    const adMeta = {
      ...(attr?.last_touch?.ad_device ? { ad_device: attr.last_touch.ad_device } : {}),
      ...(attr?.last_touch?.matchtype ? { matchtype: attr.last_touch.matchtype } : {}),
      ...(attr?.last_touch?.network ? { network: attr.last_touch.network } : {}),
      ...(attr?.last_touch?.campaignid ? { campaignid: attr.last_touch.campaignid } : {}),
    };

    const insertEvent = (event_type: string, event_details: Record<string, any> = {}, includeUa = false) => {
      try {
        const row: Record<string, any> = {
          visitor_id: visitorId,
          session_id: sessionId,
          path: fullPath,
          device_type: deviceType,
          os,
          browser,
          referrer,
          event_type,
          event_details: cachedUserEmail ? { ...event_details, email: cachedUserEmail } : event_details,
        };
        if (includeUa) row.user_agent = navigator.userAgent;
        supabase.from('mn_analytics').insert(row).then(() => {}, () => {});
      } catch {}
    };

    // 1. Pageview inmediato con atribución persistida, visibilidad y viewport real
    insertEvent(
      'pageview',
      {
        visibility: initialVisibility,
        viewport,
        channel,
        first_channel: firstChannel,
        ...(campaign ? { campaign } : {}),
        ...adMeta,
      },
      true
    );

    // Eventos estructurados de embudo por ruta (sin PII y deduplicados)
    trackFunnelEvent('page_view', { page_path: location.pathname }, { dedupeKey: `pv:${location.pathname}`, skipInternalDb: true });
    if (location.pathname === '/' || location.pathname.startsWith('/parejas') || location.pathname.startsWith('/regalo-papa')) {
      trackFunnelEvent('landing_view', { page_path: location.pathname }, { dedupeKey: `landing:${location.pathname}` });
    } else if (location.pathname.startsWith('/crear-cancion')) {
      trackFunnelEvent('start_creation', { page_path: location.pathname }, { dedupeKey: 'start_creation' });
    } else if (location.pathname.startsWith('/escuchar/') && location.search.includes('preview_demo=1')) {
      trackFunnelEvent('view_demo', { page_path: location.pathname }, { dedupeKey: `view_demo:${location.pathname}` });
    }

    try {
      if (window.fbq) {
        if (hasTrackedInitialMetaPageView) {
          window.fbq('track', 'PageView');
        } else {
          hasTrackedInitialMetaPageView = true;
        }
      }
      if (window.ttq) {
        if (hasTrackedInitialTikTokPageView) {
          window.ttq.page();
        } else {
          hasTrackedInitialTikTokPageView = true;
        }
        if (location.pathname.startsWith('/crear-cancion')) {
          window.ttq.track('ViewContent', {
            content_type: 'product',
            content_id: 'crear-cancion',
            content_name: 'Personalizador Cancion Media Naranja',
            value: 399,
            currency: 'MXN',
          });
        }
      }
    } catch {}

    // 2. Heartbeats de permanencia real (solo si la página está realmente visible)
    const heartbeatTimers: number[] = [];
    [3, 10, 30].forEach((sec) => {
      const id = window.setTimeout(() => {
        if (document.visibilityState === 'visible') {
          insertEvent('heartbeat', { elapsed_sec: sec });
        }
      }, sec * 1000);
      heartbeatTimers.push(id);
    });

    // 3. Cierre / cambio de app (pagehide + visibilitychange -> hidden) con fetch keepalive
    let endSent = false;
    const sendSessionEnd = () => {
      if (endSent) return;
      const elapsedSec = Math.max(0, Math.round((Date.now() - mountedAt) / 1000));
      if (elapsedSec < 1 && initialVisibility !== 'visible') return;
      endSent = true;
      sendKeepaliveAnalytics({
        visitor_id: visitorId,
        session_id: sessionId,
        path: fullPath,
        device_type: deviceType,
        os,
        browser,
        referrer,
        event_type: 'session_end',
        event_details: {
          elapsed_sec: elapsedSec,
          ...(cachedUserEmail ? { email: cachedUserEmail } : {}),
        },
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        sendSessionEnd();
      }
    };

    // 4. Profundidad de lectura temprana + completa (first_scroll >80px + 10%, 25%, 50%, 75%, 100%)
    const firedDepths = new Set<number>();
    let firstScrollSent = false;
    const handleScroll = () => {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      if (!firstScrollSent && y >= 80) {
        firstScrollSent = true;
        insertEvent('scroll', { depth: 10, px: Math.round(y) });
      }
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 100) return;
      const pct = Math.round((y / docHeight) * 100);
      [25, 50, 75, 100].forEach((milestone) => {
        if (pct >= milestone && !firedDepths.has(milestone)) {
          firedDepths.add(milestone);
          insertEvent('scroll', { depth: milestone });
        }
      });
    };

    // 5. Visibilidad real de Hero y CTA (IntersectionObserver tolerante a React.lazy)
    const firedMilestones = new Set<string>();
    let observer: IntersectionObserver | null = null;
    let observeAttempts = 0;
    const observedEls = new Set<Element>();

    const attachObservers = () => {
      if (typeof IntersectionObserver === 'undefined') return;
      if (!observer) {
        observer = new IntersectionObserver(
          (entries) => {
            if (document.visibilityState !== 'visible') return;
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                const name = entry.target.getAttribute('data-observe');
                if (name && !firedMilestones.has(name)) {
                  firedMilestones.add(name);
                  insertEvent('milestone', {
                    name,
                    elapsed_ms: Date.now() - mountedAt,
                  });
                  if (name === 'hero_visible' && window.ttq) {
                    try {
                      window.ttq.track('ViewContent', {
                        content_type: 'product',
                        content_id: 'parejas-loveflix',
                        content_name: 'Loveflix Navidad Parejas',
                        value: 399,
                        currency: 'MXN',
                      });
                    } catch {}
                  }
                }
              }
            });
          },
          { threshold: 0.25 }
        );
      }
      document.querySelectorAll('[data-observe]').forEach((el) => {
        if (!observedEls.has(el)) {
          observedEls.add(el);
          observer!.observe(el);
        }
      });
    };

    const observeInterval = window.setInterval(() => {
      attachObservers();
      observeAttempts += 1;
      if (observeAttempts >= 12 || firedMilestones.size >= 2) {
        window.clearInterval(observeInterval);
      }
    }, 350);
    attachObservers();

    // 6. Captura de errores JS en WebViews
    let errorSent = false;
    const handleRuntimeError = (event: ErrorEvent) => {
      if (errorSent) return;
      errorSent = true;
      insertEvent('js_error', {
        message: String(event.message || 'Unknown error').slice(0, 180),
        source: String(event.filename || '').slice(0, 120),
      });
    };

    // 7. Clics clave sin bloquear en getSession()
    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const clickable = target?.closest?.('button, a, [role="button"]');
      if (!clickable) return;

      const trackedLabel = clickable.getAttribute('data-track');
      const ariaLabel = clickable.getAttribute('aria-label');
      const text = (trackedLabel || clickable.textContent?.trim() || ariaLabel || 'Icon/Image').substring(0, 50);
      const type = clickable.tagName.toLowerCase();

      const importantKeywords = [
        'desbloquear', 'siguiente', 'completar', 'comprar', 'empezar', 'crear',
        'registrar', 'entrar', 'continuar', 'generar', 'componer', 'escuchar',
        'reproducir', 'abrir sobre', 'loveflix', 'vale', 'rascar', 'pausar', 'oír', 'ver'
      ];
      const isImportant = !!trackedLabel || importantKeywords.some(kw => text.toLowerCase().includes(kw));
      if (!isImportant) return;

      insertEvent('click', { element: type, text });

      try {
        const lowerText = text.toLowerCase();
        if (lowerText.includes('registrar') || lowerText.includes('crear cuenta')) {
          if (window.fbq) window.fbq('track', 'CompleteRegistration');
          if (window.ttq) window.ttq.track('CompleteRegistration');
          if (window.dataLayer) window.dataLayer.push({ event: 'sign_up', method: 'email_otp' });
        } else if (lowerText.includes('desbloquear') || lowerText.includes('comprar') || lowerText.includes('pagar')) {
          if (window.fbq) window.fbq('track', 'AddPaymentInfo');
          if (window.dataLayer) window.dataLayer.push({ event: 'add_payment_info', value: 399, currency: 'MXN' });
          if (window.ttq) {
            window.ttq.track('AddToCart', {
              content_type: 'product',
              content_id: 'loveflix-paquete',
              content_name: text,
              value: 399,
              currency: 'MXN',
            });
            window.ttq.track('AddPaymentInfo', {
              content_type: 'product',
              value: 399,
              currency: 'MXN',
            });
          }
        } else if (lowerText.includes('crear') || lowerText.includes('empezar')) {
          if (window.dataLayer) window.dataLayer.push({ event: 'add_to_cart', value: 399, currency: 'MXN', item_name: text });
          if (window.ttq) {
            window.ttq.track('AddToCart', {
              content_type: 'product',
              content_id: 'crear-cancion',
              content_name: text,
              value: 399,
              currency: 'MXN',
            });
          }
        } else if (lowerText.includes('continuar') || lowerText.includes('siguiente') || lowerText.includes('generar') || lowerText.includes('componer')) {
          if (window.fbq) window.fbq('track', 'InitiateCheckout');
          if (window.dataLayer) window.dataLayer.push({ event: 'begin_checkout', value: 399, currency: 'MXN' });
          if (window.ttq) {
            window.ttq.track('InitiateCheckout', {
              content_type: 'product',
              value: 399,
              currency: 'MXN',
            });
          }
        }
      } catch {}
    };

    document.addEventListener('click', handleGlobalClick);
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('error', handleRuntimeError);
    window.addEventListener('pagehide', sendSessionEnd);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      heartbeatTimers.forEach((id) => window.clearTimeout(id));
      window.clearInterval(observeInterval);
      if (observer) observer.disconnect();
      document.removeEventListener('click', handleGlobalClick);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('error', handleRuntimeError);
      window.removeEventListener('pagehide', sendSessionEnd);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [location.pathname, location.search]);

  return null;
}
