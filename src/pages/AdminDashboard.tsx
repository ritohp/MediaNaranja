import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Music,
  DollarSign,
  Search,
  Play,
  Pause,
  Loader2,
  AlertTriangle,
  X,
  PlusCircle,
  Heart,
  CheckCircle2,
  ExternalLink,
  Copy,
  Check,
  RefreshCw,
  Shield,
  Unlock,
  Power,
  Activity,
  MessageCircle,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Mail,
  Clock,
  Menu,
  Flame,
  Smartphone,
  Globe,
  Wand2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getSongMasterUrl } from '../services/music';
import AdminStudioPro from '../components/AdminStudioPro';

type TabKey = 'inicio' | 'estudio' | 'trafico' | 'liberar' | 'usuarios' | 'loveflix' | 'sistema';

interface UnlockTarget {
  songId: string | null;
  memoryId: string | null;
  title: string;
  email: string;
  songPaid: boolean;
  memoryPaid: boolean;
}

const PRODUCT_OPTIONS = [
  { id: 'loveflix_full', label: '🎬 Loveflix Completo', defaultAmount: 399, desc: 'Canción MP3 + Loveflix + PDF QR' },
  { id: 'solo_cancion', label: '🎵 Solo Canción MP3', defaultAmount: 249, desc: 'Descarga completa + reproductor' },
  { id: 'loveflix_upgrade', label: '✨ Upgrade Loveflix', defaultAmount: 199, desc: 'Solo mini web (si ya pagó canción)' },
] as const;

const PAYMENT_METHODS = [
  { id: 'efectivo', label: '💵 Efectivo / Local' },
  { id: 'transferencia', label: '🏦 Transferencia SPEI' },
  { id: 'terminal', label: '💳 Tarjeta Terminal' },
  { id: 'cortesia', label: '🎁 Cortesía / Influencer' },
  { id: 'soporte', label: '🛠️ Compensación Soporte' },
] as const;

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('inicio');
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);

  // Core data
  const [profiles, setProfiles] = useState<any[]>([]);
  const [songs, setSongs] = useState<any[]>([]);
  const [memories, setMemories] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [analyticsRows, setAnalyticsRows] = useState<any[]>([]);
  const [analyticsCount, setAnalyticsCount] = useState({ uniqueVisitors: 0, pageViews: 0 });
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [kieBalance, setKieBalance] = useState<{
    credits: number;
    creditsPerGeneration: number;
    estimatedSongsLeft: number;
  } | null>(null);
  const [kieError, setKieError] = useState<string | null>(null);

  // Kill-Switch state
  const [genEnabled, setGenEnabled] = useState(true);
  const [genPauseMessage, setGenPauseMessage] = useState(
    'Estamos recibiendo muchísima demanda navideña 🎄. Tu borrador está guardado; vuelve en unos minutos.'
  );
  const [savingKillSwitch, setSavingKillSwitch] = useState(false);

  // Filters & UI state
  const [searchQuery, setSearchQuery] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'unconfirmed' | 'paid' | 'feedback'>('all');
  const [userDateFilter, setUserDateFilter] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [trafficDateFilter, setTrafficDateFilter] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [trafficChannelFilter, setTrafficChannelFilter] = useState<string>('all');
  const [trafficDeviceFilter, setTrafficDeviceFilter] = useState<'all' | 'Mobile' | 'Desktop'>('all');
  const [trafficCampaignFilter, setTrafficCampaignFilter] = useState<string>('all');
  const [trafficStageFilter, setTrafficStageFilter] = useState<'all' | 'engaged' | 'creating' | 'checkout' | 'purchased'>('all');
  const [unlockFilter, setUnlockFilter] = useState<'pending' | 'all'>('pending');
  const [loveflixFilter, setLoveflixFilter] = useState<'all' | 'paid' | 'pending' | 'christmas'>('all');
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Audio preview player
  const [playingSongId, setPlayingSongId] = useState<string | null>(null);
  const [playingAudioUrl, setPlayingAudioUrl] = useState<string | null>(null);

  // Manual Unlock / Local Sale modal
  const [unlockTarget, setUnlockTarget] = useState<UnlockTarget | null>(null);
  const [unlockProduct, setUnlockProduct] = useState<'loveflix_full' | 'solo_cancion' | 'loveflix_upgrade'>('loveflix_full');
  const [unlockMethod, setUnlockMethod] = useState<string>('efectivo');
  const [unlockAmount, setUnlockAmount] = useState<string>('399');
  const [unlockNotes, setUnlockNotes] = useState<string>('');
  const [unlockSubmitting, setUnlockSubmitting] = useState(false);
  const [unlockSuccessLink, setUnlockSuccessLink] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const fetchAll = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const [
        { data: profData },
        { data: songsData },
        { data: memData },
        { data: payData },
        { data: analyticsData },
        { data: settingsData },
        { data: logsData },
      ] = await Promise.all([
        supabase.rpc('get_admin_profiles_v2'),
        supabase.from('mn_songs').select('*').order('created_at', { ascending: false }).limit(300),
        supabase.from('memories').select('*').order('created_at', { ascending: false }).limit(200),
        supabase.from('mn_payments').select('*').order('created_at', { ascending: false }).limit(300),
        supabase.from('mn_analytics').select('id, visitor_id, session_id, path, device_type, os, browser, referrer, event_type, event_details, created_at').order('created_at', { ascending: false }).limit(1500),
        supabase.from('mn_app_settings').select('*').eq('key', 'music_generation_enabled').maybeSingle(),
        supabase.from('mn_admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(30),
      ]);

      setProfiles(profData || []);
      setSongs(songsData || []);
      setMemories(memData || []);
      setPayments(payData || []);
      setAuditLogs(logsData || []);

      if (analyticsData) {
        setAnalyticsRows(analyticsData);
        const uniqueVisitors = new Set(analyticsData.map((a: any) => a.visitor_id)).size;
        const pageViews = analyticsData.filter((a: any) => a.event_type === 'pageview').length;
        setAnalyticsCount({ uniqueVisitors, pageViews });
      }

      if (settingsData?.value) {
        setGenEnabled(settingsData.value.enabled !== false);
        if (settingsData.value.message) setGenPauseMessage(settingsData.value.message);
      }

      // Live Kie.ai credit balance (admin-only Edge Function endpoint)
      try {
        const { data: kieRes, error: kieErr } = await supabase.functions.invoke('generate-music?action=credits');
        if (kieErr || kieRes?.error || typeof kieRes?.credits !== 'number') {
          setKieError(kieRes?.error || 'No disponible');
        } else {
          setKieBalance({
            credits: kieRes.credits,
            creditsPerGeneration: kieRes.creditsPerGeneration || 12,
            estimatedSongsLeft: kieRes.estimatedSongsLeft ?? Math.floor(kieRes.credits / 12),
          });
          setKieError(null);
        }
      } catch {
        setKieError('Sin conexión con Kie.ai');
      }
    } catch (err) {
      console.error('SuperAdmin fetch error:', err);
      showToast('Error al actualizar datos');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user || session.user.email !== 'ritohp@gmail.com') {
        navigate('/');
        return;
      }
      setChecking(false);
      await fetchAll(false);
    };
    init();
  }, [navigate]);

  // Derived maps & KPIs
  const profileById = useMemo(() => {
    const map = new Map<string, any>();
    profiles.forEach((p) => map.set(p.id, p));
    return map;
  }, [profiles]);

  const memoryBySongId = useMemo(() => {
    const map = new Map<string, any>();
    memories.forEach((m) => {
      if (m.song_id && !map.has(m.song_id)) map.set(m.song_id, m);
    });
    return map;
  }, [memories]);

  const kpis = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const completedPays = payments.filter((p) => p.status === 'completed');
    const totalRevenue = completedPays.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const stripeRevenue = completedPays.filter((p) => p.provider === 'stripe').reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const localRevenue = completedPays.filter((p) => p.provider !== 'stripe').reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const todayRevenue = completedPays
      .filter((p) => (p.created_at || '').startsWith(todayStr))
      .reduce((s, p) => s + (Number(p.amount) || 0), 0);

    const songsToday = songs.filter((s) => (s.created_at || '').startsWith(todayStr)).length;
    const usersToday = profiles.filter((p) => (p.created_at || '').startsWith(todayStr)).length;
    const paidSongsCount = songs.filter((s) => s.is_paid).length;
    const paidMemoriesCount = memories.filter((m) => ['paid', 'in_production', 'shipped', 'delivered'].includes(m.status)).length;

    const tenMinAgo = Date.now() - 10 * 60 * 1000;
    const stuckSongs = songs.filter(
      (s) => s.status === 'generating_music' && new Date(s.created_at).getTime() < tenMinAgo
    );

    const feedbackUsers = profiles.filter((p) => p.feedback_reason);
    const convRate = profiles.length > 0 ? ((paidSongsCount / profiles.length) * 100).toFixed(1) : '0.0';
    const estKieCostTodayMxn = (songsToday * 2).toFixed(0);

    return {
      totalRevenue,
      stripeRevenue,
      localRevenue,
      todayRevenue,
      songsToday,
      usersToday,
      paidSongsCount,
      paidMemoriesCount,
      stuckSongs,
      feedbackUsers,
      convRate,
      estKieCostTodayMxn,
    };
  }, [payments, songs, profiles, memories]);

  // Traffic, Drop-off Funnel & Click Heatmap Analytics (with date-range filter)
  const trafficInsights = useMemo(() => {
    const now = Date.now();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const filteredRows = analyticsRows.filter((r) => {
      if (trafficDateFilter === 'all' || !r.created_at) return true;
      const ms = new Date(r.created_at).getTime();
      if (trafficDateFilter === 'today') return ms >= todayStart.getTime();
      if (trafficDateFilter === '7d') return ms >= now - 7 * 24 * 60 * 60 * 1000;
      if (trafficDateFilter === '30d') return ms >= now - 30 * 24 * 60 * 60 * 1000;
      return true;
    });

    const pageviews = filteredRows.filter((r) => r.event_type === 'pageview');
    const clicks = filteredRows.filter((r) => r.event_type === 'click');
    const scrolls = filteredRows.filter((r) => r.event_type === 'scroll');
    const jsErrors = filteredRows.filter((r) => r.event_type === 'js_error').slice(0, 10);
    const uniqueVisitors = new Set(filteredRows.map((r) => r.visitor_id)).size;
    const mobileCount = pageviews.filter((r) => r.device_type === 'Mobile').length;
    const mobilePct = pageviews.length > 0 ? Math.round((mobileCount / pageviews.length) * 100) : 0;

    // Profundidad de lectura (Scroll Depth 25/50/75/100%) enfocada en /parejas si hay tráfico ahí
    const parejasPageviews = pageviews.filter((r) => (r.path || '').split('?')[0].startsWith('/parejas'));
    const useParejasScope = parejasPageviews.length > 0;
    const scrollScopeLabel = useParejasScope ? '/parejas' : 'todas las páginas';
    const scrollBaseVisitors = new Set(
      (useParejasScope ? parejasPageviews : pageviews).map((r) => r.visitor_id)
    ).size;
    const scopedScrolls = useParejasScope
      ? scrolls.filter((r) => (r.path || '').split('?')[0].startsWith('/parejas'))
      : scrolls;
    const scrollMilestones = [
      { depth: 10, label: '10% · Inició desplazamiento (>80px)' },
      { depth: 25, label: '25% · Pasó portada, demo y mockup' },
      { depth: 50, label: '50% · Llegó a la mitad de la página' },
      { depth: 75, label: '75% · Vio pasos, precios y vales' },
      { depth: 100, label: '100% · Leyó hasta el final' },
    ].map((m) => {
      const visitors = new Set(
        scopedScrolls
          .filter((r) => Number(r.event_details?.depth || 0) >= m.depth)
          .map((r) => r.visitor_id)
      ).size;
      const pct = scrollBaseVisitors > 0 ? Math.min(100, Math.round((visitors / scrollBaseVisitors) * 100)) : 0;
      return { ...m, visitors, pct };
    });

    // 1. Funnel drop-off by route (unique visitors per stage)
    const stages = [
      { key: 'landing', label: '1. Landing (/ o /parejas)', match: (p: string) => p === '/' || p.startsWith('/parejas') || p.startsWith('/regalo-papa') },
      { key: 'crear', label: '2. Personalizador (/crear-cancion)', match: (p: string) => p.startsWith('/crear-cancion') },
      { key: 'cancion', label: '3. Escuchó Muestra (/cancion)', match: (p: string) => p.startsWith('/cancion/') },
      { key: 'loveflix_edit', label: '4. Armó Loveflix (/personalizar)', match: (p: string) => p.startsWith('/personalizar-cuadro') },
      { key: 'loveflix_view', label: '5. Vio Loveflix (/escuchar)', match: (p: string) => p.startsWith('/escuchar/') || p.startsWith('/loveflix/') },
      { key: 'mis_canciones', label: '6. Mis Canciones (/mis-canciones)', match: (p: string) => p.startsWith('/mis-canciones') },
    ];

    const funnelStages = stages.map((st) => {
      const visitors = new Set(
        pageviews
          .filter((r) => st.match((r.path || '').split('?')[0]))
          .map((r) => r.visitor_id)
      ).size;
      return { ...st, visitors };
    });

    const topFunnelMax = Math.max(...funnelStages.map((s) => s.visitors), 1);

    // 2. Click Heatmap (most clicked buttons/links)
    const clickMap = new Map<string, number>();
    clicks.forEach((c) => {
      const label = (c.event_details?.text || 'Botón').trim().slice(0, 42);
      clickMap.set(label, (clickMap.get(label) || 0) + 1);
    });
    const clickHeatmap = Array.from(clickMap.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
    const maxClicks = Math.max(...clickHeatmap.map((c) => c.count), 1);

    // Helper preciso para clasificar origen de tráfico (sin asumir pago sin señales)
    const detectTrafficSource = (rawPath: string, rawRef: string, storedChannel?: string) => {
      if (storedChannel && storedChannel !== 'Desconocido') return storedChannel;
      const path = (rawPath || '').toLowerCase();
      const ref = (rawRef || '').toLowerCase();
      const isPaidUtm = /utm_medium=(cpc|ppc|paid|ads|paid_social|paid_search)/.test(path);

      if (path.includes('gclid=') || path.includes('gbraid=') || path.includes('wbraid=') || (path.includes('utm_source=google') && isPaidUtm)) {
        return 'Google Ads';
      }
      if (path.includes('ttclid=') || (path.includes('utm_source=tiktok') && isPaidUtm)) {
        return 'TikTok Ads';
      }
      if ((path.includes('utm_source=instagram') || path.includes('utm_source=ig')) && (isPaidUtm || path.includes('fbclid='))) {
        return 'Instagram Ads';
      }
      if (path.includes('fbclid=') && ref.includes('instagram')) {
        return 'Instagram Ads';
      }
      if (path.includes('fbclid=') || ((path.includes('utm_source=fb') || path.includes('utm_source=facebook') || path.includes('utm_source=meta')) && isPaidUtm)) {
        return 'Facebook Ads';
      }
      if (ref.includes('google.')) {
        return 'Google Orgánico';
      }
      if (ref.includes('facebook') || ref.includes('fb.com') || ref.includes('instagram') || ref.includes('tiktok') || ref.includes('whatsapp') || ref.includes('wa.me')) {
        return 'Redes Sociales Orgánicas';
      }
      if (ref && ref !== 'direct' && !ref.includes('medianaranja.mx')) {
        return 'Referencia Externa';
      }
      if (!ref || ref === 'direct') {
        return 'Tráfico Directo';
      }
      return 'Desconocido';
    };

    // 3. Traffic Sources (UTM + Click IDs + Referrer)
    const sourceMap = new Map<string, Set<string>>();
    pageviews.forEach((r) => {
      const src = detectTrafficSource(r.path, r.referrer, r.event_details?.channel);
      if (!sourceMap.has(src)) sourceMap.set(src, new Set());
      sourceMap.get(src)!.add(r.visitor_id);
    });
    const sources = Array.from(sourceMap.entries())
      .map(([name, set]) => ({ name, visitors: set.size }))
      .sort((a, b) => b.visitors - a.visitors);

    // Eventos estructurados del embudo (Fase 4)
    const funnelRows = filteredRows.filter((r) => r.event_type === 'funnel');
    const countFunnelVisitors = (evName: string) =>
      new Set(funnelRows.filter((r) => r.event_details?.funnel_event === evName).map((r) => r.visitor_id)).size;
    const funnelMetrics = {
      lyricsGenerated: countFunnelVisitors('lyrics_generated'),
      musicStarted: countFunnelVisitors('music_generation_started'),
      songPlayed: countFunnelVisitors('song_played'),
      beginCheckout: countFunnelVisitors('begin_checkout'),
      purchased: countFunnelVisitors('purchase'),
      giftCreated: countFunnelVisitors('gift_created'),
    };

    // 4. OS breakdown
    const osMap = new Map<string, Set<string>>();
    pageviews.forEach((r) => {
      const os = r.os || 'Otro';
      if (!osMap.has(os)) osMap.set(os, new Set());
      osMap.get(os)!.add(r.visitor_id);
    });
    const osBreakdown = Array.from(osMap.entries())
      .map(([name, set]) => ({ name, visitors: set.size }))
      .sort((a, b) => b.visitors - a.visitors);

    // 5. Unified Unique Visitor Journeys (identity stitching: visitor_id -> email)
    const visitorToEmail = new Map<string, string>();
    analyticsRows.forEach((r) => {
      if (r.visitor_id && r.event_details?.email) {
        visitorToEmail.set(r.visitor_id, r.event_details.email);
      }
    });

    const personMap = new Map<string, any>();
    filteredRows.forEach((r) => {
      const knownEmail = r.event_details?.email || (r.visitor_id ? visitorToEmail.get(r.visitor_id) : null) || null;
      const personKey = knownEmail ? `email:${knownEmail.toLowerCase()}` : `visitor:${r.visitor_id || r.session_id}`;

      if (!personMap.has(personKey)) {
        personMap.set(personKey, {
          id: personKey,
          visitorCode: String(r.visitor_id || r.session_id || '').slice(0, 6),
          email: knownEmail,
          device: `${r.device_type || ''} · ${r.os || ''}`.trim(),
          lastAt: r.created_at,
          firstAt: r.created_at,
          source: 'Directo',
          campaign: null as string | null,
          sessionIds: new Set<string>(),
          maxScroll: 0,
          maxElapsedSec: 0,
          hasSecondSignal: false,
          initialVisibility: 'unknown' as string,
          heroVisible: false,
          ctaVisible: false,
          pageviewCount: 0,
          clicksList: [] as string[],
          jsErrorsList: [] as string[],
          events: [],
        });
      }

      const person = personMap.get(personKey);
      if (!person.email && knownEmail) person.email = knownEmail;
      if (r.session_id) person.sessionIds.add(r.session_id);
      if (r.created_at && new Date(r.created_at).getTime() < new Date(person.firstAt).getTime()) {
        person.firstAt = r.created_at;
      }

      // Prefer non-Direct source if detected on any event of this visitor
      const evSource = detectTrafficSource(r.path, r.referrer, r.event_details?.channel);
      if (evSource !== 'Tráfico Directo' && evSource !== 'Desconocido' && (person.source === 'Directo' || person.source === 'Tráfico Directo')) {
        person.source = evSource;
      }
      if (!person.campaign && r.event_details?.campaign) {
        person.campaign = String(r.event_details.campaign);
      }
      if (!person.campaign && typeof r.path === 'string' && r.path.includes('utm_campaign=')) {
        try {
          const qs = r.path.split('?')[1] || '';
          const camp = new URLSearchParams(qs).get('utm_campaign');
          if (camp) person.campaign = camp;
        } catch {}
      }

      if (r.event_type === 'scroll') {
        person.hasSecondSignal = true;
        const d = Number(r.event_details?.depth || 0);
        if (d > person.maxScroll) person.maxScroll = d;
      } else if (r.event_type === 'heartbeat' || r.event_type === 'session_end') {
        person.hasSecondSignal = true;
        const sec = Number(r.event_details?.elapsed_sec || 0);
        if (sec > person.maxElapsedSec) person.maxElapsedSec = sec;
      } else if (r.event_type === 'milestone') {
        person.hasSecondSignal = true;
        const mName = r.event_details?.name;
        if (mName === 'hero_visible') person.heroVisible = true;
        if (mName === 'cta_visible') person.ctaVisible = true;
      } else {
        if (r.event_type === 'pageview') {
          person.pageviewCount += 1;
          if (person.pageviewCount > 1) person.hasSecondSignal = true;
          if (r.event_details?.visibility && person.initialVisibility === 'unknown') {
            person.initialVisibility = String(r.event_details.visibility);
          }
        } else if (r.event_type === 'click') {
          person.hasSecondSignal = true;
          const lbl = String(r.event_details?.text || 'Botón').trim().slice(0, 36);
          if (lbl) person.clicksList.push(lbl);
        } else if (r.event_type === 'js_error') {
          person.hasSecondSignal = true;
          const msg = String(r.event_details?.message || 'Error JS').slice(0, 90);
          person.jsErrorsList.push(msg);
        }
        person.events.push({
          type: r.event_type,
          path: (r.path || '').split('?')[0],
          text: r.event_details?.text || r.event_details?.message || null,
          at: r.created_at,
        });
      }
    });

    const fiveMinAgo = Date.now() - 5 * 60 * 1000;
    const allSessions = Array.from(personMap.values())
      .map((p) => {
        const lastMs = p.lastAt ? new Date(p.lastAt).getTime() : 0;
        const firstMs = p.firstAt ? new Date(p.firstAt).getTime() : lastMs;
        const diffSec = Math.max(0, Math.round((lastMs - firstMs) / 1000));
        const realSec = Math.max(p.maxElapsedSec || 0, diffSec);

        let durationLabel = 'Sin 2da señal';
        if (p.hasSecondSignal) {
          durationLabel =
            realSec < 3
              ? `${realSec}s`
              : realSec < 60
                ? `${realSec}s`
                : realSec < 3600
                  ? `${Math.floor(realSec / 60)}m ${realSec % 60}s`
                  : '> 1h';
        } else if (p.initialVisibility === 'hidden' || p.initialVisibility === 'prerender') {
          durationLabel = 'Precarga oculta';
        }

        let statusLabel = '❓ Sin 2da señal';
        let statusClass = 'bg-zinc-900 text-zinc-400 border-zinc-800';
        if (p.jsErrorsList.length > 0) {
          statusLabel = '⚠️ Error técnico';
          statusClass = 'bg-red-500/20 text-red-300 border-red-500/40';
        } else if (p.clicksList.length > 0 || p.pageviewCount > 1) {
          statusLabel = '⚡ Interactuando';
          statusClass = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
        } else if (p.maxScroll >= 10 || realSec >= 10) {
          statusLabel = '👀 Leyendo';
          statusClass = 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40';
        } else if (p.heroVisible || p.ctaVisible || realSec >= 3) {
          statusLabel = '✅ Vio portada';
          statusClass = 'bg-amber-500/20 text-amber-300 border-amber-500/40';
        } else if (p.initialVisibility === 'hidden' || p.initialVisibility === 'prerender') {
          statusLabel = '🤖 Precarga / Oculta';
          statusClass = 'bg-purple-500/20 text-purple-300 border-purple-500/40';
        }

        const eventPaths = p.events.map((e: any) => e.path || '');
        const hasCreating = eventPaths.some((pt: string) => pt.startsWith('/crear-cancion'));
        const hasCheckout = p.events.some((e: any) => e.type === 'funnel' && e.text === 'begin_checkout');
        const hasPurchased = p.events.some((e: any) => e.type === 'funnel' && e.text === 'purchase');

        return {
          ...p,
          source: p.source === 'Directo' ? 'Tráfico Directo' : p.source,
          visitCount: Math.max(p.sessionIds.size, 1),
          isOnline: lastMs >= fiveMinAgo,
          durationLabel,
          statusLabel,
          statusClass,
          hasCreating,
          hasCheckout,
          hasPurchased,
        };
      });

    const availableCampaigns = Array.from(
      new Set(allSessions.map((s) => s.campaign).filter(Boolean))
    ) as string[];

    const recentSessions = allSessions
      .filter((s) => {
        if (trafficChannelFilter !== 'all' && s.source !== trafficChannelFilter) return false;
        if (trafficDeviceFilter !== 'all' && !s.device.startsWith(trafficDeviceFilter)) return false;
        if (trafficCampaignFilter !== 'all' && s.campaign !== trafficCampaignFilter) return false;
        if (trafficStageFilter === 'engaged' && !(s.clicksList.length > 0 || s.maxScroll >= 10 || s.hasSecondSignal)) return false;
        if (trafficStageFilter === 'creating' && !s.hasCreating) return false;
        if (trafficStageFilter === 'checkout' && !s.hasCheckout) return false;
        if (trafficStageFilter === 'purchased' && !s.hasPurchased) return false;
        return true;
      })
      .slice(0, 40);

    const onlineNowCount = allSessions.filter((s) => s.isOnline).length;

    return {
      uniqueVisitors,
      totalPageviews: pageviews.length,
      totalClicks: clicks.length,
      mobilePct,
      funnelStages,
      topFunnelMax,
      funnelMetrics,
      availableCampaigns,
      scrollMilestones,
      scrollScopeLabel,
      scrollBaseVisitors,
      jsErrors,
      clickHeatmap,
      maxClicks,
      sources,
      osBreakdown,
      recentSessions,
      onlineNowCount,
    };
  }, [analyticsRows, trafficDateFilter, trafficChannelFilter, trafficDeviceFilter, trafficCampaignFilter, trafficStageFilter]);

  // Actions
  const handlePlaySong = async (song: any) => {
    if (playingSongId === song.id) {
      setPlayingSongId(null);
      setPlayingAudioUrl(null);
      return;
    }
    setBusyId(song.id);
    try {
      let url = song.demo_url || '';
      if (typeof song.audio_url === 'string' && song.audio_url.startsWith('master:')) {
        const signed = await getSongMasterUrl(song.id, 1);
        if (signed) url = signed;
      } else if (song.audio_url) {
        url = song.audio_url;
      }
      if (!url) {
        showToast('Esta canción aún no tiene audio');
        return;
      }
      setPlayingSongId(song.id);
      setPlayingAudioUrl(url);
    } finally {
      setBusyId(null);
    }
  };

  const handleGiftCredit = async (userId: string, currentBalance: number) => {
    setBusyId(userId);
    try {
      const next = (currentBalance || 0) + 1;
      const { error } = await supabase.from('mn_profiles').update({ tokens_balance: next }).eq('id', userId);
      if (error) throw error;
      await supabase.from('mn_admin_audit_logs').insert({
        admin_email: 'ritohp@gmail.com',
        action: 'gift_credit:+1',
        target_user_id: userId,
        notes: `Nuevo saldo: ${next}`,
      });
      setProfiles((prev) => prev.map((p) => (p.id === userId ? { ...p, tokens_balance: next } : p)));
      showToast('✅ +1 crédito agregado al usuario');
    } catch {
      showToast('Error al agregar crédito');
    } finally {
      setBusyId(null);
    }
  };

  const handleResendOtp = async (email: string) => {
    setBusyId(email);
    try {
      const { error } = await supabase.auth.signInWithOtp({ email });
      if (error) throw error;
      showToast(`📩 Código enviado a ${email}`);
    } catch {
      showToast('No se pudo enviar código (espera 60s)');
    } finally {
      setBusyId(null);
    }
  };

  const openUnlockModal = (target: UnlockTarget) => {
    setUnlockTarget(target);
    setUnlockSuccessLink(null);
    const defaultProd = target.memoryId
      ? (target.songPaid ? 'loveflix_upgrade' : 'loveflix_full')
      : 'solo_cancion';
    setUnlockProduct(defaultProd);
    const opt = PRODUCT_OPTIONS.find((o) => o.id === defaultProd);
    setUnlockAmount(String(opt?.defaultAmount ?? 249));
    setUnlockMethod('efectivo');
    setUnlockNotes('');
  };

  const handleConfirmManualUnlock = async () => {
    if (!unlockTarget || unlockSubmitting) return;
    setUnlockSubmitting(true);
    try {
      const numericAmount = unlockMethod === 'cortesia' || unlockMethod === 'soporte' ? 0 : (Number(unlockAmount) || 0);
      const { data, error } = await supabase.rpc('admin_manual_unlock', {
        p_song_id: unlockTarget.songId,
        p_memory_id: unlockTarget.memoryId,
        p_product_type: unlockProduct,
        p_payment_method: unlockMethod,
        p_amount: numericAmount,
        p_notes: unlockNotes || `Liberación manual (${unlockMethod})`,
      });
      if (error) throw error;
      if (!data?.success) throw new Error('No se pudo liberar');

      const link = unlockTarget.memoryId
        ? `${window.location.origin}/escuchar/${unlockTarget.memoryId}`
        : `${window.location.origin}/cancion/${unlockTarget.songId}`;
      setUnlockSuccessLink(link);
      showToast('🎉 Producto liberado y registrado');
      await fetchAll(false);
    } catch (err: any) {
      console.error('Manual unlock error:', err);
      showToast(`Error: ${err?.message || 'no se pudo liberar'}`);
    } finally {
      setUnlockSubmitting(false);
    }
  };

  const handleUpdateMemoryStatus = async (memoryId: string, newStatus: string) => {
    setBusyId(memoryId);
    try {
      const { error } = await supabase.from('memories').update({ status: newStatus }).eq('id', memoryId);
      if (error) throw error;
      setMemories((prev) => prev.map((m) => (m.id === memoryId ? { ...m, status: newStatus } : m)));
      showToast(`Estado actualizado a "${newStatus}"`);
    } catch {
      showToast('Error actualizando estado');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleKillSwitch = async () => {
    setSavingKillSwitch(true);
    try {
      const nextEnabled = !genEnabled;
      const { error } = await supabase
        .from('mn_app_settings')
        .upsert({
          key: 'music_generation_enabled',
          value: { enabled: nextEnabled, message: genPauseMessage },
          updated_at: new Date().toISOString(),
        });
      if (error) throw error;

      await supabase.from('mn_admin_audit_logs').insert({
        admin_email: 'ritohp@gmail.com',
        action: nextEnabled ? 'kill_switch:resumed' : 'kill_switch:paused',
        notes: genPauseMessage,
      });
      setGenEnabled(nextEnabled);
      showToast(nextEnabled ? '🟢 Generaciones musicales REANUDADAS' : '🔴 Generaciones musicales PAUSADAS');
      await fetchAll(false);
    } catch {
      showToast('Error cambiando estado del Kill-Switch');
    } finally {
      setSavingKillSwitch(false);
    }
  };

  const copyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    showToast('Enlace copiado');
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  // Filtered lists
  const q = searchQuery.trim().toLowerCase();

  const filteredUnlockSongs = useMemo(() => {
    return songs.filter((s) => {
      const mem = memoryBySongId.get(s.id);
      const isFullyPaid = s.is_paid && (!mem || ['paid', 'in_production', 'shipped', 'delivered'].includes(mem.status));
      if (unlockFilter === 'pending' && isFullyPaid) return false;
      if (!q) return true;
      const email = (profileById.get(s.user_id)?.email || '').toLowerCase();
      return (
        email.includes(q) ||
        (s.title || '').toLowerCase().includes(q) ||
        (mem?.names || '').toLowerCase().includes(q)
      );
    });
  }, [songs, unlockFilter, q, memoryBySongId, profileById]);

  const filteredUsers = useMemo(() => {
    const now = Date.now();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    return profiles.filter((p) => {
      const userSongs = songs.filter((s) => s.user_id === p.id);
      const hasPaid = userSongs.some((s) => s.is_paid);
      if (userFilter === 'unconfirmed' && p.email_confirmed) return false;
      if (userFilter === 'paid' && !hasPaid) return false;
      if (userFilter === 'feedback' && !p.feedback_reason) return false;

      if (userDateFilter !== 'all' && p.created_at) {
        const createdMs = new Date(p.created_at).getTime();
        if (userDateFilter === 'today' && createdMs < todayStart.getTime()) return false;
        if (userDateFilter === '7d' && createdMs < now - 7 * 24 * 60 * 60 * 1000) return false;
        if (userDateFilter === '30d' && createdMs < now - 30 * 24 * 60 * 60 * 1000) return false;
      }

      if (!q) return true;
      return (p.email || '').toLowerCase().includes(q);
    });
  }, [profiles, songs, userFilter, userDateFilter, q]);

  const filteredMemories = useMemo(() => {
    return memories.filter((m) => {
      const isPaid = ['paid', 'in_production', 'shipped', 'delivered'].includes(m.status);
      if (loveflixFilter === 'paid' && !isPaid) return false;
      if (loveflixFilter === 'pending' && isPaid) return false;
      if (loveflixFilter === 'christmas' && m.theme !== 'christmas') return false;
      if (!q) return true;
      const email = (profileById.get(m.user_id)?.email || '').toLowerCase();
      return (m.names || '').toLowerCase().includes(q) || email.includes(q);
    });
  }, [memories, loveflixFilter, q, profileById]);

  if (checking || loading) {
    return (
      <div className="min-h-screen bg-[#0c0d10] text-white flex flex-col items-center justify-center p-6 gap-3">
        <Loader2 className="animate-spin text-naranja-500" size={32} />
        <p className="text-xs font-bold uppercase tracking-widest text-zinc-400">Cargando SuperAdmin...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0c0d10] text-zinc-100 pt-20 pb-28 md:pb-12">
      {/* Toast flotante */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[120] px-4 py-2.5 rounded-2xl bg-zinc-900 border border-amber-400/50 text-white text-xs font-bold shadow-2xl">
          {toast}
        </div>
      )}

      {/* Menú Desplegable Exclusivo SuperAdmin (Móvil) */}
      {adminMenuOpen && (
        <div className="fixed inset-0 z-[110] md:hidden">
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setAdminMenuOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-72 max-w-[82vw] bg-[#121318] border-r border-zinc-800 p-5 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <Shield size={18} className="text-naranja-400" />
                <span className="font-black text-sm text-white">Menú SuperAdmin</span>
              </div>
              <button
                type="button"
                onClick={() => setAdminMenuOpen(false)}
                className="p-1.5 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-1.5 flex-1">
              {([
                { id: 'inicio', label: 'Inicio & Radar KPIs', icon: Activity },
                { id: 'estudio', label: 'Estudio Pro (Canción & Loveflix)', icon: Wand2 },
                { id: 'trafico', label: 'Tráfico y Mapa de Calor', icon: Flame },
                { id: 'liberar', label: 'Liberar / Cobros Locales', icon: Unlock },
                { id: 'usuarios', label: `Usuarios (${profiles.length})`, icon: Users },
                { id: 'loveflix', label: `Pedidos Loveflix (${memories.length})`, icon: Heart },
                { id: 'sistema', label: 'Sistema, Kill-Switch y Logs', icon: Power },
              ] as const).map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(t.id);
                      setAdminMenuOpen(false);
                    }}
                    className={`w-full px-3.5 py-3 rounded-xl text-left text-xs font-bold flex items-center gap-3 transition cursor-pointer ${
                      active
                        ? 'bg-naranja-500 text-white shadow-lg'
                        : 'bg-zinc-900/70 text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    <Icon size={16} />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-zinc-800 text-[10px] text-zinc-500 font-bold">
              Estado Estudio: {genEnabled ? '🟢 Activo' : '🔴 Pausado'}
            </div>
          </div>
        </div>
      )}

      {/* Barra Superior Compacta SuperAdmin */}
      <div className="bg-[#0c0d10] border-b border-zinc-800 px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setAdminMenuOpen(true)}
              className="md:hidden p-2 rounded-xl bg-zinc-900 border border-zinc-700 text-white hover:border-naranja-500 active:scale-95 transition shrink-0"
              aria-label="Abrir menú SuperAdmin"
            >
              <Menu size={18} />
            </button>
            <div className="hidden md:flex w-9 h-9 rounded-xl bg-gradient-to-br from-naranja-500 to-rose-600 items-center justify-center shrink-0 shadow-lg">
              <Shield size={18} className="text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-black text-white leading-tight truncate">
                SuperAdmin Media Naranja
              </h1>
              <div className="flex items-center gap-1.5 text-[10px] font-bold">
                <span className={`w-2 h-2 rounded-full ${genEnabled ? 'bg-emerald-400' : 'bg-red-500 animate-pulse'}`} />
                <span className={genEnabled ? 'text-emerald-400' : 'text-red-400'}>
                  {genEnabled ? 'Estudio Activo' : 'Generaciones Pausadas'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fetchAll(true)}
            disabled={refreshing}
            className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-white flex items-center gap-1.5 active:scale-95 transition cursor-pointer shrink-0"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin text-naranja-400' : 'text-zinc-300'} />
            <span>Actualizar</span>
          </button>
        </div>

        {/* Pestañas siempre visibles (scroll horizontal en móvil + fila en desktop) */}
        <div className="flex max-w-5xl mx-auto mt-3 gap-2 overflow-x-auto pb-1">
          {([
            { id: 'inicio', label: 'Inicio', icon: Activity },
            { id: 'estudio', label: 'Estudio Pro', icon: Wand2 },
            { id: 'trafico', label: 'Tráfico / Calor', icon: Flame },
            { id: 'liberar', label: 'Liberar / Local', icon: Unlock },
            { id: 'usuarios', label: `Usuarios (${profiles.length})`, icon: Users },
            { id: 'loveflix', label: `Loveflix (${memories.length})`, icon: Heart },
            { id: 'sistema', label: 'Sistema', icon: Power },
          ] as const).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-naranja-500 text-white shadow-lg shadow-naranja-500/20'
                    : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                <Icon size={14} />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Reproductor flotante si está escuchando una canción */}
      {playingAudioUrl && (
        <div className="sticky top-[62px] md:top-[114px] z-20 bg-zinc-900 border-b border-amber-500/30 px-4 py-2.5">
          <div className="max-w-5xl mx-auto flex items-center gap-3">
            <audio src={playingAudioUrl} controls autoPlay className="flex-1 h-8" />
            <button
              onClick={() => { setPlayingSongId(null); setPlayingAudioUrl(null); }}
              className="p-1.5 rounded-lg bg-zinc-800 text-zinc-300 hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Contenido Principal */}
      <main className="max-w-5xl mx-auto px-4 pt-5 space-y-5">
        {/* ================= TAB ESTUDIO PRO (MANUAL KIE.AI + LOVEFLIX) ================= */}
        {activeTab === 'estudio' && (
          <AdminStudioPro
            songs={songs}
            memories={memories}
            onRefresh={() => fetchAll(true)}
            onToast={showToast}
          />
        )}

        {/* ================= TAB 1: INICIO ================= */}
        {activeTab === 'inicio' && (
          <div className="space-y-5">
            {/* Grid 2x2 de KPIs Móvil */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4">
                <div className="flex items-center justify-between text-zinc-400 text-[10px] font-bold uppercase tracking-wider">
                  <span>Ingresos Total</span>
                  <DollarSign size={14} className="text-emerald-400" />
                </div>
                <p className="text-2xl font-black text-white mt-1.5">${kpis.totalRevenue.toLocaleString()}</p>
                <p className="text-[10px] text-zinc-400 mt-1">
                  Stripe ${kpis.stripeRevenue} • Local ${kpis.localRevenue}
                </p>
              </div>

              <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4">
                <div className="flex items-center justify-between text-zinc-400 text-[10px] font-bold uppercase tracking-wider">
                  <span>Hoy (MXN)</span>
                  <Sparkles size={14} className="text-amber-400" />
                </div>
                <p className="text-2xl font-black text-emerald-400 mt-1.5">${kpis.todayRevenue.toLocaleString()}</p>
                <p className="text-[10px] text-zinc-400 mt-1">
                  +{kpis.usersToday} usuarios hoy
                </p>
              </div>

              <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4">
                <div className="flex items-center justify-between text-zinc-400 text-[10px] font-bold uppercase tracking-wider">
                  <span>Canciones Hoy</span>
                  <Music size={14} className="text-naranja-400" />
                </div>
                <p className="text-2xl font-black text-white mt-1.5">{kpis.songsToday}</p>
                <p className="text-[10px] text-zinc-400 mt-1">
                  Costo est. Kie: ~${kpis.estKieCostTodayMxn} MXN
                </p>
              </div>

              <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4">
                <div className="flex items-center justify-between text-zinc-400 text-[10px] font-bold uppercase tracking-wider">
                  <span>Conversión</span>
                  <CheckCircle2 size={14} className="text-rose-400" />
                </div>
                <p className="text-2xl font-black text-white mt-1.5">{kpis.convRate}%</p>
                <p className="text-[10px] text-zinc-400 mt-1">
                  {kpis.paidSongsCount} canciones • {kpis.paidMemoriesCount} Loveflix
                </p>
              </div>
            </div>

            {/* Tarjeta en Vivo: Saldo de Créditos Kie.ai */}
            <div className={`rounded-2xl p-4 border flex items-center justify-between gap-3 ${
              kieBalance && kieBalance.estimatedSongsLeft < 10
                ? 'bg-red-950/50 border-red-500/60'
                : 'bg-gradient-to-r from-zinc-900 via-zinc-900 to-amber-950/30 border-amber-500/30'
            }`}>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  <Music size={12} /> Saldo Real Kie.ai (Suno V5)
                </p>
                {kieBalance ? (
                  <>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-2xl font-black text-white">
                        ~{kieBalance.estimatedSongsLeft.toLocaleString()} canciones
                      </span>
                      <span className="text-xs font-bold text-amber-300">
                        ({kieBalance.credits.toLocaleString()} créditos)
                      </span>
                    </div>
                    <p className="text-[10px] text-zinc-400 mt-0.5">
                      Cálculo: {kieBalance.creditsPerGeneration} créditos por generación (entrega 2 versiones)
                      {kieBalance.estimatedSongsLeft < 10 ? ' • ⚠️ ¡Recarga saldo pronto!' : ''}
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-zinc-400 mt-1">
                    {kieError ? `⚠️ ${kieError}` : 'Consultando saldo en vivo...'}
                  </p>
                )}
              </div>
              <a
                href="https://kie.ai"
                target="_blank"
                rel="noreferrer"
                className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-amber-300 text-[11px] font-black shrink-0 flex items-center gap-1"
              >
                Kie.ai <ExternalLink size={12} />
              </a>
            </div>

            {/* Acceso Rápido Ventas Locales */}
            <button
              type="button"
              onClick={() => setActiveTab('liberar')}
              className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-naranja-500 to-rose-600 text-white font-black text-xs uppercase tracking-widest shadow-xl shadow-naranja-950/50 flex items-center justify-between active:scale-[0.98] transition cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Unlock size={18} />
                Cobro Local / Liberar Canción o Loveflix
              </span>
              <span className="bg-white/20 px-2.5 py-1 rounded-lg text-[10px]">1 clic →</span>
            </button>

            {/* Embudo de Conversión */}
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-3">
              <h2 className="text-xs font-black uppercase tracking-wider text-zinc-300">
                Embudo Comercial Real
              </h2>
              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  { label: 'Visitas', value: analyticsCount.uniqueVisitors, color: 'text-zinc-200' },
                  { label: 'Registros', value: profiles.length, color: 'text-amber-300' },
                  { label: 'Canciones', value: songs.length, color: 'text-naranja-400' },
                  { label: 'Pagadas', value: kpis.paidSongsCount, color: 'text-emerald-400' },
                ].map((step) => (
                  <div key={step.label} className="bg-zinc-950/80 border border-zinc-800 rounded-xl p-2.5">
                    <p className={`text-lg font-black ${step.color}`}>{step.value}</p>
                    <p className="text-[10px] text-zinc-500 font-bold uppercase">{step.label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Alertas: Canciones atascadas */}
            {kpis.stuckSongs.length > 0 && (
              <div className="bg-amber-950/40 border border-amber-500/40 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-amber-300 text-xs font-black uppercase">
                  <AlertTriangle size={15} />
                  <span>{kpis.stuckSongs.length} canciones atascadas (&gt;10 min)</span>
                </div>
                {kpis.stuckSongs.slice(0, 5).map((s) => (
                  <div key={s.id} className="flex items-center justify-between bg-black/40 rounded-xl px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">{s.title || 'Sin título'}</p>
                      <p className="text-[10px] text-zinc-400 truncate">{profileById.get(s.user_id)?.email || s.user_id}</p>
                    </div>
                    <button
                      onClick={() => handleGiftCredit(s.user_id, profileById.get(s.user_id)?.tokens_balance || 0)}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 text-black text-[10px] font-black shrink-0"
                    >
                      +1 Crédito
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Últimos Feedbacks de la encuesta de satisfacción */}
            {kpis.feedbackUsers.length > 0 && (
              <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-2.5">
                <h2 className="text-xs font-black uppercase tracking-wider text-zinc-300">
                  Opiniones de 2da Oportunidad ({kpis.feedbackUsers.length})
                </h2>
                <div className="space-y-2">
                  {kpis.feedbackUsers.slice(0, 5).map((u) => (
                    <div key={u.id} className="bg-zinc-950 rounded-xl p-3 border border-zinc-800 text-xs">
                      <p className="font-bold text-amber-300 truncate">{u.email}</p>
                      <p className="text-zinc-300 mt-0.5">"{u.feedback_reason}"</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 2: TRÁFICO, ABANDONO Y MAPA DE CALOR ================= */}
        {activeTab === 'trafico' && (
          <div className="space-y-5">
            {/* Filtro de Fecha Global para Tráfico, Embudo, Mapa de Calor y Sesiones */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {([
                  { id: 'all', label: 'Todo el historial' },
                  { id: 'today', label: '📅 Hoy' },
                  { id: '7d', label: 'Últimos 7 días' },
                  { id: '30d', label: 'Últimos 30 días' },
                ] as const).map((df) => (
                  <button
                    key={df.id}
                    onClick={() => setTrafficDateFilter(df.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                      trafficDateFilter === df.id
                        ? 'bg-amber-400 text-black shadow'
                        : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-white'
                    }`}
                  >
                    {df.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Filtros Avanzados: Plataforma, Dispositivo, Campaña y Etapa */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              <select
                value={trafficChannelFilter}
                onChange={(e) => setTrafficChannelFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 font-semibold outline-none"
              >
                <option value="all">🌐 Todos los canales</option>
                <option value="Google Ads">Google Ads</option>
                <option value="Google Orgánico">Google Orgánico</option>
                <option value="Facebook Ads">Facebook Ads</option>
                <option value="Instagram Ads">Instagram Ads</option>
                <option value="TikTok Ads">TikTok Ads</option>
                <option value="Redes Sociales Orgánicas">Redes Orgánicas</option>
                <option value="Tráfico Directo">Tráfico Directo</option>
                <option value="Referencia Externa">Referencia Externa</option>
              </select>

              <select
                value={trafficDeviceFilter}
                onChange={(e) => setTrafficDeviceFilter(e.target.value as any)}
                className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 font-semibold outline-none"
              >
                <option value="all">📱 Todos los dispositivos</option>
                <option value="Mobile">Solo Móvil</option>
                <option value="Desktop">Solo Escritorio</option>
              </select>

              <select
                value={trafficCampaignFilter}
                onChange={(e) => setTrafficCampaignFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 font-semibold outline-none"
              >
                <option value="all">🎯 Todas las campañas</option>
                {trafficInsights.availableCampaigns.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>

              <select
                value={trafficStageFilter}
                onChange={(e) => setTrafficStageFilter(e.target.value as any)}
                className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 font-semibold outline-none"
              >
                <option value="all">📍 Todas las etapas</option>
                <option value="engaged">Con interacción / lectura</option>
                <option value="creating">Inició creación</option>
                <option value="checkout">Inició pago</option>
                <option value="purchased">Compra confirmada</option>
              </select>
            </div>

            {/* KPIs de Tráfico */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4">
                <p className="text-[10px] font-bold uppercase text-zinc-400">Visitantes Únicos</p>
                <p className="text-2xl font-black text-white mt-1">{trafficInsights.uniqueVisitors}</p>
                <p className="text-[10px] text-zinc-500 mt-0.5">Últimos 1,500 eventos</p>
              </div>
              <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4">
                <p className="text-[10px] font-bold uppercase text-zinc-400">Páginas Vistas</p>
                <p className="text-2xl font-black text-amber-300 mt-1">{trafficInsights.totalPageviews}</p>
                <p className="text-[10px] text-zinc-500 mt-0.5">Navegaciones totales</p>
              </div>
              <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4">
                <p className="text-[10px] font-bold uppercase text-zinc-400">Clics Clave</p>
                <p className="text-2xl font-black text-naranja-400 mt-1">{trafficInsights.totalClicks}</p>
                <p className="text-[10px] text-zinc-500 mt-0.5">Botones de embudo</p>
              </div>
              <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4">
                <p className="text-[10px] font-bold uppercase text-zinc-400 flex items-center gap-1">
                  <Smartphone size={12} /> Tráfico Móvil
                </p>
                <p className="text-2xl font-black text-emerald-400 mt-1">{trafficInsights.mobilePct}%</p>
                <p className="text-[10px] text-zinc-500 mt-0.5">Desde celular</p>
              </div>
            </div>

            {/* Embudo: ¿Dónde se quedan los usuarios? */}
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-black uppercase tracking-wider text-white">
                  📍 ¿Dónde se quedan? (Embudo por Etapa)
                </h2>
                <span className="text-[10px] text-zinc-500 font-bold">Visitantes únicos</span>
              </div>
              <div className="space-y-3">
                {trafficInsights.funnelStages.map((stage, idx) => {
                  const pct = Math.round((stage.visitors / trafficInsights.topFunnelMax) * 100);
                  const prev = idx > 0 ? trafficInsights.funnelStages[idx - 1].visitors : stage.visitors;
                  const drop = prev > 0 && idx > 0 ? Math.max(0, Math.round(((prev - stage.visitors) / prev) * 100)) : 0;
                  return (
                    <div key={stage.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-zinc-200">{stage.label}</span>
                        <div className="flex items-center gap-2">
                          {idx > 0 && drop > 0 && (
                            <span className="text-[10px] font-bold text-red-400">-{drop}%</span>
                          )}
                          <span className="font-black text-white">{stage.visitors}</span>
                        </div>
                      </div>
                      <div className="w-full h-2.5 bg-zinc-950 rounded-full overflow-hidden border border-zinc-800">
                        <div
                          className="h-full bg-gradient-to-r from-naranja-500 via-rose-500 to-amber-400 rounded-full transition-all"
                          style={{ width: `${Math.max(pct, stage.visitors > 0 ? 4 : 0)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Profundidad de Lectura (Scroll Depth) + Salud JS en WebViews */}
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-xs font-black uppercase tracking-wider text-white">
                  📜 ¿Hasta dónde bajan en {trafficInsights.scrollScopeLabel}?
                </h2>
                <span className="text-[10px] text-zinc-500 font-bold">
                  Base: {trafficInsights.scrollBaseVisitors} visitantes
                </span>
              </div>
              <div className="space-y-2.5">
                {trafficInsights.scrollMilestones.map((m) => (
                  <div key={m.depth} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-zinc-300">{m.label}</span>
                      <span className="font-black text-white">
                        {m.visitors} <span className="text-[10px] text-zinc-400 font-bold">({m.pct}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-2 bg-zinc-950 rounded-full overflow-hidden border border-zinc-800">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 rounded-full transition-all"
                        style={{ width: `${Math.max(m.pct, m.visitors > 0 ? 4 : 0)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-zinc-500">
                Se registra automáticamente desde ahora conforme entren nuevos visitantes de TikTok / redes.
              </p>

              {/* Monitor de Errores JS en Navegadores (TikTok / Instagram / Móvil) */}
              {trafficInsights.jsErrors.length === 0 ? (
                <div className="mt-2 px-3 py-2 rounded-xl bg-emerald-950/30 border border-emerald-500/30 flex items-center justify-between text-[11px]">
                  <span className="text-emerald-300 font-bold flex items-center gap-1.5">
                    <CheckCircle2 size={13} /> 0 pantallas en blanco / errores JS detectados
                  </span>
                  <span className="text-[10px] text-emerald-400/80 font-bold">WebViews OK</span>
                </div>
              ) : (
                <div className="mt-2 p-3 rounded-xl bg-red-950/40 border border-red-500/40 space-y-2">
                  <p className="text-xs font-black text-red-300 flex items-center gap-1.5">
                    <AlertTriangle size={14} /> {trafficInsights.jsErrors.length} errores JS capturados en navegadores
                  </p>
                  {trafficInsights.jsErrors.map((err: any, idx: number) => (
                    <div key={idx} className="text-[10px] bg-black/50 rounded-lg p-2 border border-red-500/20 text-red-200 font-mono break-all">
                      <span className="text-amber-300">{(err.path || '').split('?')[0]}</span> · {err.os || 'OS'}: {err.event_details?.message || 'Error'}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Mapa de Calor de Clics */}
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                  <Flame size={15} className="text-red-500" />
                  Mapa de Calor de Botones (Top Clics)
                </h2>
                <span className="text-[10px] text-zinc-500 font-bold">Intensidad</span>
              </div>
              <div className="space-y-2.5">
                {trafficInsights.clickHeatmap.map((item, i) => {
                  const intensity = Math.round((item.count / trafficInsights.maxClicks) * 100);
                  const heatColor =
                    intensity >= 75
                      ? 'from-red-600 to-orange-500'
                      : intensity >= 40
                        ? 'from-orange-500 to-amber-400'
                        : 'from-amber-400 to-yellow-300';
                  return (
                    <div key={item.label + i} className="bg-zinc-950 border border-zinc-800/80 rounded-xl p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-zinc-200 truncate">{item.label}</span>
                        <span className="px-2 py-0.5 rounded-md bg-red-500/20 text-amber-300 text-[10px] font-black shrink-0">
                          🔥 {item.count} clics
                        </span>
                      </div>
                      <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden">
                        <div
                          className={`h-full bg-gradient-to-r ${heatColor} rounded-full`}
                          style={{ width: `${Math.max(intensity, 8)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                {trafficInsights.clickHeatmap.length === 0 && (
                  <p className="text-xs text-zinc-500 text-center py-4">Aún no hay clics registrados.</p>
                )}
              </div>
            </div>

            {/* Origen de Tráfico + Dispositivos */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-2.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                  <Globe size={14} className="text-sky-400" /> Origen de Visitantes
                </h3>
                {trafficInsights.sources.map((s) => (
                  <div key={s.name} className="flex items-center justify-between text-xs py-1 border-b border-zinc-800/60 last:border-0">
                    <span className="text-zinc-300 font-semibold">{s.name}</span>
                    <span className="font-black text-white">{s.visitors}</span>
                  </div>
                ))}
              </div>

              <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-2.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                  <Smartphone size={14} className="text-emerald-400" /> Sistemas Operativos
                </h3>
                {trafficInsights.osBreakdown.map((o) => (
                  <div key={o.name} className="flex items-center justify-between text-xs py-1 border-b border-zinc-800/60 last:border-0">
                    <span className="text-zinc-300 font-semibold">{o.name}</span>
                    <span className="font-black text-white">{o.visitors}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recorrido Paso a Paso por Usuario Único (con Origen, Estado En Línea e Identidad Unificada) */}
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-xs font-black uppercase tracking-wider text-zinc-300">
                  👣 Visitantes Únicos y su Recorrido ({trafficInsights.recentSessions.length})
                </h2>
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-black flex items-center gap-1.5 ${
                  trafficInsights.onlineNowCount > 0
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-zinc-800 text-zinc-400'
                }`}>
                  <span className={`w-2 h-2 rounded-full ${trafficInsights.onlineNowCount > 0 ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-600'}`} />
                  {trafficInsights.onlineNowCount} en línea ahora
                </span>
              </div>

              <div className="space-y-2.5">
                {trafficInsights.recentSessions.map((sess: any) => {
                  const sessTime = sess.lastAt
                    ? new Date(sess.lastAt).toLocaleString('es-MX', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true,
                      })
                    : '';

                  const sourceBadgeStyle =
                    sess.source === 'Facebook / Meta'
                      ? 'bg-blue-500/20 text-blue-300 border-blue-500/30'
                      : sess.source === 'Instagram'
                        ? 'bg-pink-500/20 text-pink-300 border-pink-500/30'
                        : sess.source === 'TikTok'
                          ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
                          : sess.source === 'WhatsApp'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                            : sess.source === 'Google'
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                              : 'bg-zinc-800 text-zinc-300 border-zinc-700';

                  return (
                    <div
                      key={sess.id}
                      className={`bg-zinc-950 border rounded-xl p-3 space-y-2.5 ${
                        sess.isOnline ? 'border-emerald-500/50 shadow-[0_0_15px_-5px_rgba(16,185,129,0.4)]' : 'border-zinc-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 text-[11px]">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {sess.isOnline && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-black uppercase">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                En línea
                              </span>
                            )}
                            <span className="font-black text-amber-300 truncate">
                              {sess.email ? `👤 ${sess.email}` : `Visitante #${sess.visitorCode}`}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`px-2 py-0.5 rounded-md border text-[9.5px] font-bold ${sourceBadgeStyle}`}>
                              {sess.source}{sess.campaign ? ` · ${sess.campaign}` : ''}
                            </span>
                            <span className={`px-2 py-0.5 rounded-md border text-[9.5px] font-bold ${sess.statusClass}`}>
                              {sess.statusLabel}
                            </span>
                            <span className={`px-2 py-0.5 rounded-md text-[9.5px] font-bold ${
                              sess.visitCount > 1
                                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                                : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                            }`}>
                              {sess.visitCount > 1 ? `🔁 Recurrente (${sess.visitCount} sesiones)` : '✨ Usuario único nuevo'}
                            </span>
                            {sessTime && (
                              <span className="text-[10px] text-zinc-400 flex items-center gap-1">
                                <Clock size={10} className="text-zinc-500" />
                                {sessTime}
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="text-[10px] text-zinc-500 shrink-0">{sess.device}</span>
                      </div>

                      {/* Mediciones individuales del visitante: Scroll, Clics, Tiempo y Vistas */}
                      <div className="bg-zinc-900/70 border border-zinc-800/80 rounded-lg p-2.5 space-y-2">
                        <div className="grid grid-cols-3 gap-2 text-[10px]">
                          <div>
                            <span className="text-zinc-500 block font-bold uppercase text-[9px]">📜 Lectura</span>
                            <span className={`font-black ${sess.maxScroll >= 50 ? 'text-emerald-300' : sess.maxScroll > 0 ? 'text-cyan-300' : 'text-zinc-400'}`}>
                              {sess.maxScroll > 0 ? `${sess.maxScroll}% bajado` : '0% (Portada)'}
                            </span>
                          </div>
                          <div>
                            <span className="text-zinc-500 block font-bold uppercase text-[9px]">👆 Clics</span>
                            <span className={`font-black ${sess.clicksList.length > 0 ? 'text-naranja-300' : 'text-zinc-400'}`}>
                              {sess.clicksList.length} {sess.clicksList.length === 1 ? 'clic' : 'clics'}
                            </span>
                          </div>
                          <div>
                            <span className="text-zinc-500 block font-bold uppercase text-[9px]">⏱️ Actividad</span>
                            <span className="font-black text-zinc-200">
                              {sess.durationLabel} · {sess.pageviewCount} {sess.pageviewCount === 1 ? 'vista' : 'vistas'}
                            </span>
                          </div>
                        </div>

                        {/* Barra visual de profundidad de lectura individual */}
                        <div className="w-full h-1.5 bg-zinc-950 rounded-full overflow-hidden border border-zinc-800">
                          <div
                            className={`h-full rounded-full transition-all ${
                              sess.maxScroll >= 75
                                ? 'bg-gradient-to-r from-emerald-500 to-teal-300'
                                : sess.maxScroll >= 25
                                  ? 'bg-gradient-to-r from-cyan-500 to-sky-300'
                                  : 'bg-zinc-700'
                            }`}
                            style={{ width: `${Math.max(sess.maxScroll, 4)}%` }}
                          />
                        </div>
                      </div>

                      {/* Ruta y Clics Exactos del Visitante */}
                      <div className="flex flex-wrap gap-1.5">
                        {sess.events.slice(0, 10).reverse().map((ev: any, idx: number) => (
                          <span
                            key={idx}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                              ev.type === 'click'
                                ? 'bg-naranja-500/20 text-naranja-300 border border-naranja-500/30'
                                : ev.type === 'js_error'
                                  ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                                  : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
                            }`}
                          >
                            {ev.type === 'click'
                              ? `👆 ${ev.text?.slice(0, 32)}`
                              : ev.type === 'js_error'
                                ? `⚠️ ${ev.text?.slice(0, 32) || 'Error JS'}`
                                : ev.path}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {trafficInsights.recentSessions.length === 0 && (
                  <p className="text-xs text-zinc-500 text-center py-6">Sin visitantes en este rango de fechas.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 3: LIBERAR / VENTAS LOCALES ================= */}
        {activeTab === 'liberar' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por correo, pareja o título..."
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-naranja-500"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setUnlockFilter('pending')}
                  className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
                    unlockFilter === 'pending' ? 'bg-naranja-500 text-white' : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                  }`}
                >
                  Pendientes
                </button>
                <button
                  onClick={() => setUnlockFilter('all')}
                  className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
                    unlockFilter === 'all' ? 'bg-naranja-500 text-white' : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                  }`}
                >
                  Todas
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {filteredUnlockSongs.slice(0, 40).map((s) => {
                const owner = profileById.get(s.user_id);
                const mem = memoryBySongId.get(s.id);
                const memPaid = mem && ['paid', 'in_production', 'shipped', 'delivered'].includes(mem.status);

                return (
                  <div key={s.id} className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-black text-white truncate">{s.title || 'Canción Personalizada'}</p>
                        <p className="text-xs text-zinc-400 truncate">{owner?.email || 'Sin correo'}</p>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                            s.is_paid ? 'bg-emerald-500/20 text-emerald-300' : 'bg-zinc-800 text-zinc-400'
                          }`}>
                            {s.is_paid ? '✓ Canción Pagada' : '🔒 Canción Impaga'}
                          </span>
                          {mem && (
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                              memPaid ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/20 text-amber-300'
                            }`}>
                              {memPaid ? '✓ Loveflix Activo' : '🎬 Loveflix Pendiente'}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handlePlaySong(s)}
                        disabled={busyId === s.id}
                        className="p-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white shrink-0 cursor-pointer"
                        title="Escuchar"
                      >
                        {playingSongId === s.id ? <Pause size={16} /> : <Play size={16} />}
                      </button>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          openUnlockModal({
                            songId: s.id,
                            memoryId: mem?.id || null,
                            title: mem?.names || s.title || 'Canción',
                            email: owner?.email || '',
                            songPaid: !!s.is_paid,
                            memoryPaid: !!memPaid,
                          })
                        }
                        className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer"
                      >
                        <Unlock size={14} />
                        Liberar / Cobro Local
                      </button>
                      {mem && (
                        <a
                          href={`/escuchar/${mem.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1"
                        >
                          <ExternalLink size={14} />
                          Ver
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
              {filteredUnlockSongs.length === 0 && (
                <p className="text-center text-xs text-zinc-500 py-10">No hay resultados con ese filtro.</p>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 3: USUARIOS ================= */}
        {activeTab === 'usuarios' && (
          <div className="space-y-4">
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar usuario por correo..."
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-naranja-500"
              />
            </div>

            {/* Filtro de Fecha de Registro */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {([
                  { id: 'all', label: 'Todas las fechas' },
                  { id: 'today', label: '📅 Hoy' },
                  { id: '7d', label: 'Últimos 7 días' },
                  { id: '30d', label: 'Últimos 30 días' },
                ] as const).map((df) => (
                  <button
                    key={df.id}
                    onClick={() => setUserDateFilter(df.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                      userDateFilter === df.id
                        ? 'bg-amber-400 text-black'
                        : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                    }`}
                  >
                    {df.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] font-black text-zinc-400 shrink-0">
                {filteredUsers.length} usr
              </span>
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {([
                { id: 'all', label: 'Todos' },
                { id: 'paid', label: 'Pagados' },
                { id: 'unconfirmed', label: 'Sin confirmar' },
                { id: 'feedback', label: 'Con feedback' },
              ] as const).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setUserFilter(f.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                    userFilter === f.id ? 'bg-naranja-500 text-white' : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="space-y-2.5">
              {filteredUsers.slice(0, 80).map((u) => {
                const uSongs = songs.filter((s) => s.user_id === u.id);
                const isExpanded = expandedUserId === u.id;
                const hasPaid = uSongs.some((s) => s.is_paid);
                const formattedDate = u.created_at
                  ? new Date(u.created_at).toLocaleString('es-MX', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true,
                    })
                  : 'Sin fecha';

                return (
                  <div key={u.id} className="bg-zinc-900/90 border border-zinc-800 rounded-2xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setExpandedUserId(isExpanded ? null : u.id)}
                      className="w-full p-4 flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">{u.email}</p>
                        <p className="text-[10.5px] text-zinc-400 font-medium mt-0.5 flex items-center gap-1">
                          <Clock size={11} className="text-zinc-500 shrink-0" />
                          <span>{formattedDate}</span>
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            u.email_confirmed ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'
                          }`}>
                            {u.email_confirmed ? '✓ Confirmado' : '⏳ Sin confirmar'}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-zinc-800 text-amber-300 text-[10px] font-bold">
                            Créditos: {u.tokens_balance ?? 0}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 text-[10px] font-bold">
                            🎵 {uSongs.length}
                          </span>
                          {hasPaid && (
                            <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-black">
                              PAGÓ
                            </span>
                          )}
                        </div>
                      </div>
                      {isExpanded ? <ChevronUp size={18} className="text-zinc-500 shrink-0" /> : <ChevronDown size={18} className="text-zinc-500 shrink-0" />}
                    </button>

                    {isExpanded && (
                      <div className="px-4 pb-4 pt-2 border-t border-zinc-800 space-y-3 bg-zinc-950/60">
                        {u.feedback_reason && (
                          <div className="p-2.5 rounded-xl bg-amber-950/40 border border-amber-500/30 text-xs text-amber-200">
                            💬 Feedback: "{u.feedback_reason}"
                          </div>
                        )}

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleGiftCredit(u.id, u.tokens_balance || 0)}
                            disabled={busyId === u.id}
                            className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black flex items-center gap-1.5 cursor-pointer"
                          >
                            <PlusCircle size={14} /> +1 Crédito
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResendOtp(u.email)}
                            disabled={busyId === u.email}
                            className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Mail size={14} /> Enviar OTP
                          </button>
                        </div>

                        {uSongs.length > 0 && (
                          <div className="space-y-2 pt-1">
                            {uSongs.map((s) => {
                              const mem = memoryBySongId.get(s.id);
                              return (
                                <div key={s.id} className="flex items-center justify-between gap-2 bg-zinc-900 rounded-xl p-2.5 border border-zinc-800">
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-white truncate">{s.title || 'Canción'}</p>
                                    <p className="text-[10px] text-zinc-400">
                                      {s.is_paid ? '✅ Pagada' : '🔒 Muestra 90s'} • {s.status}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      onClick={() => handlePlaySong(s)}
                                      className="p-2 rounded-lg bg-zinc-800 text-white cursor-pointer"
                                    >
                                      {playingSongId === s.id ? <Pause size={13} /> : <Play size={13} />}
                                    </button>
                                    <button
                                      onClick={() =>
                                        openUnlockModal({
                                          songId: s.id,
                                          memoryId: mem?.id || null,
                                          title: mem?.names || s.title || 'Canción',
                                          email: u.email,
                                          songPaid: !!s.is_paid,
                                          memoryPaid: !!(mem && ['paid', 'in_production', 'shipped', 'delivered'].includes(mem.status)),
                                        })
                                      }
                                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black cursor-pointer"
                                    >
                                      Liberar
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= TAB 4: LOVEFLIX ================= */}
        {activeTab === 'loveflix' && (
          <div className="space-y-4">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {([
                { id: 'all', label: 'Todos' },
                { id: 'paid', label: 'Activos' },
                { id: 'pending', label: 'Pendientes' },
                { id: 'christmas', label: '🎄 Navidad' },
              ] as const).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setLoveflixFilter(f.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                    loveflixFilter === f.id ? 'bg-red-600 text-white' : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {filteredMemories.map((m) => {
                const owner = profileById.get(m.user_id);
                const vouchersList = Array.isArray(m.vouchers) ? m.vouchers : [];
                const completedVouchers = vouchersList.filter((v: any) => v.completed).length;
                const publicUrl = `${window.location.origin}/escuchar/${m.id}`;

                return (
                  <div key={m.id} className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center gap-3">
                      {m.main_photo_url ? (
                        <img src={m.main_photo_url} alt={m.names} className="w-14 h-16 rounded-xl object-cover border border-zinc-700 shrink-0" />
                      ) : (
                        <div className="w-14 h-16 rounded-xl bg-zinc-800 flex items-center justify-center text-zinc-500 text-xs shrink-0">
                          🎬
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-black text-white truncate">{m.names || 'Sin nombre'}</p>
                          {m.theme === 'christmas' && <span className="text-xs">🎄</span>}
                        </div>
                        <p className="text-xs text-zinc-400 truncate">{owner?.email || 'Sin correo'}</p>
                        <p className="text-[10px] text-amber-300 font-bold mt-1">
                          Vales cumplidos: {completedVouchers}/3
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={m.status || 'pending_payment'}
                        onChange={(e) => handleUpdateMemoryStatus(m.id, e.target.value)}
                        disabled={busyId === m.id}
                        className="flex-1 bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none"
                      >
                        <option value="pending_payment">🔒 Pendiente Pago</option>
                        <option value="paid">✅ Pagado / Activo</option>
                        <option value="in_production">📦 En Producción</option>
                        <option value="shipped">🚚 Enviado</option>
                        <option value="delivered">🎉 Entregado</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => copyText(publicUrl, m.id)}
                        className="px-3 py-2 rounded-xl bg-zinc-800 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === m.id ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                        Link
                      </button>

                      <a
                        href={publicUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <ExternalLink size={13} /> Abrir
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= TAB 5: SISTEMA Y SEGURIDAD ================= */}
        {activeTab === 'sistema' && (
          <div className="space-y-4">
            {/* Kill-Switch de Emergencia */}
            <div className={`rounded-2xl p-5 border space-y-4 ${
              genEnabled ? 'bg-zinc-900/90 border-zinc-800' : 'bg-red-950/40 border-red-500/60'
            }`}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-black text-white flex items-center gap-2">
                    <Power size={16} className={genEnabled ? 'text-emerald-400' : 'text-red-400'} />
                    Interruptor de Emergencia (Kie.ai)
                  </h2>
                  <p className="text-xs text-zinc-400 mt-1">
                    Pausa nuevas generaciones musicales en picos virales sin afectar pagos ni canciones ya creadas.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleToggleKillSwitch}
                  disabled={savingKillSwitch}
                  className={`px-4 py-2.5 rounded-xl font-black text-xs uppercase shrink-0 cursor-pointer transition active:scale-95 ${
                    genEnabled
                      ? 'bg-red-600 hover:bg-red-500 text-white'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-black'
                  }`}
                >
                  {savingKillSwitch ? '...' : genEnabled ? 'Pausar' : 'Reanudar'}
                </button>
              </div>

              <textarea
                value={genPauseMessage}
                onChange={(e) => setGenPauseMessage(e.target.value)}
                rows={2}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs text-zinc-200 outline-none focus:border-naranja-500"
                placeholder="Mensaje que verán los clientes si pausas las generaciones..."
              />
            </div>

            {/* Bitácora de Auditoría */}
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-3">
              <h2 className="text-xs font-black uppercase tracking-wider text-zinc-300 flex items-center gap-2">
                <Clock size={14} className="text-naranja-400" />
                Bitácora de Acciones Admin ({auditLogs.length})
              </h2>
              <div className="space-y-2">
                {auditLogs.map((log) => (
                  <div key={log.id} className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-amber-300">{log.action}</span>
                      <span className="text-[10px] text-zinc-500">
                        {new Date(log.created_at).toLocaleString('es-MX', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-zinc-300">
                      {log.payment_method ? `Método: ${log.payment_method}` : ''}
                      {log.amount !== null && log.amount !== undefined ? ` • $${log.amount} MXN` : ''}
                    </p>
                    {log.notes && <p className="text-[11px] text-zinc-500">{log.notes}</p>}
                  </div>
                ))}
                {auditLogs.length === 0 && (
                  <p className="text-xs text-zinc-500 text-center py-6">Aún no hay acciones registradas.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ================= BARRA INFERIOR FIJA EN MÓVIL ================= */}
      <nav className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-[#121318]/95 backdrop-blur-lg border-t border-zinc-800 px-1.5 py-2">
        <div className="grid grid-cols-5 gap-1">
          {([
            { id: 'inicio', label: 'Inicio', icon: Activity },
            { id: 'trafico', label: 'Tráfico', icon: Flame },
            { id: 'liberar', label: 'Liberar', icon: Unlock },
            { id: 'usuarios', label: 'Usuarios', icon: Users },
            { id: 'loveflix', label: 'Loveflix', icon: Heart },
          ] as const).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition cursor-pointer ${
                  active ? 'text-naranja-400 bg-naranja-500/10' : 'text-zinc-500'
                }`}
              >
                <Icon size={18} />
                <span className="text-[10px] font-bold mt-0.5">{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* ================= MODAL LIBERACIÓN MANUAL / VENTA LOCAL ================= */}
      {unlockTarget && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-t-3xl sm:rounded-3xl w-full max-w-md p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-white">Liberar Producto / Cobro Local</h3>
                <p className="text-xs text-zinc-400 truncate max-w-[260px]">
                  {unlockTarget.title} • {unlockTarget.email}
                </p>
              </div>
              <button
                onClick={() => setUnlockTarget(null)}
                className="p-2 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {unlockSuccessLink ? (
              <div className="space-y-4 py-3 text-center">
                <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 size={32} />
                </div>
                <div>
                  <h4 className="text-lg font-black text-white">¡Producto Liberado!</h4>
                  <p className="text-xs text-zinc-400 mt-1">
                    La venta quedó registrada y el cliente ya puede disfrutar su regalo completo.
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(unlockSuccessLink, 'modal-link')}
                    className="w-full py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-black uppercase flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Copy size={14} /> Copiar Enlace del Regalo
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(`¡Hola! Tu regalo de Media Naranja ya está desbloqueado y listo para disfrutar 🎵✨: ${unlockSuccessLink}`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase flex items-center justify-center gap-2"
                  >
                    <MessageCircle size={14} /> Enviar por WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => setUnlockTarget(null)}
                    className="w-full py-2.5 text-xs font-bold text-zinc-400 hover:text-white"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                    1. ¿Qué producto vas a liberar?
                  </label>
                  <div className="space-y-2">
                    {PRODUCT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setUnlockProduct(opt.id);
                          if (unlockMethod !== 'cortesia' && unlockMethod !== 'soporte') {
                            setUnlockAmount(String(opt.defaultAmount));
                          }
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                          unlockProduct === opt.id
                            ? 'bg-naranja-500/15 border-naranja-500 text-white'
                            : 'bg-zinc-900 border-zinc-800 text-zinc-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black">{opt.label}</span>
                          <span className="text-xs font-black text-amber-300">${opt.defaultAmount}</span>
                        </div>
                        <p className="text-[10px] text-zinc-400 mt-0.5">{opt.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                    2. Método de cobro
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {PAYMENT_METHODS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setUnlockMethod(m.id);
                          if (m.id === 'cortesia' || m.id === 'soporte') {
                            setUnlockAmount('0');
                          } else {
                            const p = PRODUCT_OPTIONS.find((o) => o.id === unlockProduct);
                            setUnlockAmount(String(p?.defaultAmount ?? 249));
                          }
                        }}
                        className={`px-3 py-2.5 rounded-xl border text-[11px] font-bold text-left cursor-pointer ${
                          unlockMethod === m.id
                            ? 'bg-emerald-500/15 border-emerald-500 text-emerald-200'
                            : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block mb-1">
                      Monto (MXN)
                    </label>
                    <input
                      type="number"
                      value={unlockAmount}
                      onChange={(e) => setUnlockAmount(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm font-black text-white outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block mb-1">
                      Nota (opcional)
                    </label>
                    <input
                      type="text"
                      value={unlockNotes}
                      onChange={(e) => setUnlockNotes(e.target.value)}
                      placeholder="Ej. Pagó en efectivo"
                      className="w-full px-3 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-white outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleConfirmManualUnlock}
                  disabled={unlockSubmitting}
                  className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-widest shadow-lg flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {unlockSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Unlock size={16} />}
                  {unlockSubmitting ? 'Liberando...' : 'Confirmar y Liberar Ahora'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
