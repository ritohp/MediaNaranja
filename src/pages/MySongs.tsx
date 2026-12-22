import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Music, Calendar, Clock, Play, Download, ExternalLink, Heart, ChevronRight, Music2, Lock, RefreshCw, Scroll, Eye } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getStripeCheckoutUrl, recordPendingCheckout } from '../config/payments';
import { getSongMasterUrl } from '../services/music';


interface Song {
  id: string;
  title: string;
  lyrics: string;
  audio_url: string | null;
  demo_url: string | null;
  status: string;
  created_at: string;
  form_data: any;
  style_prompt: string;
  is_paid: boolean;
}

export default function MySongs() {
  const [songs, setSongs] = useState<Song[]>([]);
  const [songMemories, setSongMemories] = useState<{[key: string]: any}>({});
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [showDemoModal, setShowDemoModal] = useState<string | null>(null);
  const [selectedVersions, setSelectedVersions] = useState<{[key: string]: number}>({});
  const [unlockingSongId, setUnlockingSongId] = useState<string | null>(null);
  const [unlockingStatus, setUnlockingStatus] = useState<'checking' | 'success' | 'failed'>('checking');
  const [signedUrls, setSignedUrls] = useState<{ [key: string]: string }>({});

  const resolveMasterDownload = async (song: Song, version: 1 | 2) => {
    const raw = version === 2
      ? (song.form_data?.version2?.audio_url || '')
      : (song.audio_url || '');
    if (typeof raw === 'string' && raw.startsWith('master:')) {
      const cacheKey = `${song.id}_v${version}`;
      const url = signedUrls[cacheKey] || await getSongMasterUrl(song.id, version);
      if (url) {
        setSignedUrls(prev => ({ ...prev, [cacheKey]: url }));
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        alert('No se pudo obtener el enlace seguro de descarga. Intenta de nuevo.');
      }
      return;
    }
    if (raw) {
      window.open(raw, '_blank', 'noopener,noreferrer');
    }
  };

  useEffect(() => {
    const loadSignedMasters = async () => {
      const isAdminUser = user?.email === 'ritohp@gmail.com';
      for (const s of songs) {
        if (!s.is_paid && !isAdminUser) continue;
        const v: 1 | 2 = selectedVersions[s.id] === 2 ? 2 : 1;
        const raw = v === 2 ? s.form_data?.version2?.audio_url : s.audio_url;
        const cacheKey = `${s.id}_v${v}`;
        if (typeof raw === 'string' && raw.startsWith('master:') && !signedUrls[cacheKey]) {
          const signed = await getSongMasterUrl(s.id, v);
          if (signed) {
            setSignedUrls(prev => ({ ...prev, [cacheKey]: signed }));
          }
        }
      }
    };
    if (songs.length > 0) loadSignedMasters();
  }, [songs, selectedVersions, user]);

  const isLoveSong = (song: any): boolean => {
    if (!song) return false;
    const formData = song.form_data || {};
    const rel = (formData.relacion || '').toLowerCase();
    const cat = (formData.category || '').toLowerCase();
    const flow = (formData.landing_flow || '').toLowerCase();

    // Si explícitamente pertenece a otra categoría familiar o de amistad, NO es de pareja
    if (['mama', 'papa', 'hijo', 'amigos'].includes(cat) || ['mama', 'papa', 'hijo', 'amigos'].includes(flow)) {
      return false;
    }

    // Si explícitamente es de pareja
    if (cat === 'pareja' || cat === 'parejas' || cat === 'amor') return true;
    if (flow === 'parejas' || flow === 'pareja') return true;
    if (rel === 'pareja' || rel.includes('novi') || rel.includes('espos') || rel.includes('marid') || rel.includes('pareja')) return true;

    // Si no tiene categoría explícita, buscar términos estrictamente de pareja
    const allText = [
      song.title,
      formData.initialContext,
      formData.specificDetails,
      formData.comoSeConocieron,
      formData.momentosImportantes,
      formData.anecdota,
      formData.apodos,
      formData.fechaEspecial
    ].filter(Boolean).join(' ').toLowerCase();

    const strictLoveKeywords = [
      'novio', 'novia', 'esposo', 'esposa', 'mi pareja', 'nuestro aniversario',
      'aniversario de novios', 'boda', 'casamos', 'san valentín', 'pedir matrimonio',
      'matrimonio', 'enamorados', 'amor de mi vida'
    ];

    return strictLoveKeywords.some(kw => allText.includes(kw));
  };

  const handleVersionSelect = async (songId: string, version: number, currentFormData: any) => {
    setSelectedVersions(prev => ({ ...prev, [songId]: version }));
    try {
      await supabase
        .from('mn_songs')
        .update({ 
          form_data: { 
            ...currentFormData, 
            selected_version: version 
          } 
        })
        .eq('id', songId);
      
      // Update local state to reflect new form_data
      setSongs(current => current.map(s => 
        s.id === songId 
          ? { ...s, form_data: { ...s.form_data, selected_version: version } } 
          : s
      ));
    } catch (err) {
      console.error("Error saving selected version", err);
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchSongs(session.user.id);
      } else {
        setLoading(false);
      }
    });

    const params = new URLSearchParams(window.location.search);
    let refId = params.get('client_reference_id');
    const sessionId = params.get('session_id');

    let pendingCheckout: any = null;
    if (!refId && !sessionId) {
      try {
        const raw = sessionStorage.getItem('mn_pending_checkout') || localStorage.getItem('mn_pending_checkout');
        if (raw) {
          const parsed = JSON.parse(raw);
          // Si el checkout se inició en los últimos 20 minutos
          if (Date.now() - parsed.timestamp < 20 * 60 * 1000) {
            pendingCheckout = parsed;
            refId = parsed.referenceId;
          }
        }
      } catch (e) {
        console.warn("Error reading pending checkout:", e);
      }
    }

    if (sessionId || refId || pendingCheckout) {
      setUnlockingSongId(refId || 'detecting');
      setUnlockingStatus('checking');

      let attempts = 0;
      const interval = setInterval(async () => {
        attempts++;

        // A. Verificar si refId corresponde a un recuerdo (Loveflix)
        if (refId) {
          try {
            const { data: mem } = await supabase
              .from('memories')
              .select('id, song_id, status')
              .eq('id', refId)
              .maybeSingle();

            if (mem && (mem.status === 'paid' || mem.status === 'in_production' || mem.status === 'shipped')) {
              clearInterval(interval);
              setUnlockingStatus('success');
              localStorage.removeItem('mn_pending_checkout');
              sessionStorage.removeItem('mn_pending_checkout');

              if (window.fbq) window.fbq('track', 'Purchase', { value: 399.00, currency: 'MXN' });
              if (window.dataLayer) window.dataLayer.push({ event: 'purchase', value: 399.00, currency: 'MXN', item_id: 'loveflix-navidad', transaction_id: mem.id });
              if (window.gtag) {
                window.gtag('event', 'conversion', {
                  send_to: 'AW-18649480624/OrbJCJbx6NEdELD74bxF',
                  value: 399.0,
                  currency: 'MXN',
                  transaction_id: mem.id,
                });
              }
              if (window.ttq) {
                window.ttq.track('Purchase', { content_type: 'product', content_id: 'loveflix-navidad', value: 399.00, currency: 'MXN' });
                window.ttq.track('CompletePayment', { content_type: 'product', content_id: 'loveflix-navidad', value: 399.00, currency: 'MXN' });
              }

              setTimeout(() => {
                window.location.href = `/escuchar/${mem.id}`;
              }, 1500);
              return;
            }
          } catch (e) {
            console.warn("Polling memory check:", e);
          }

          // B. Verificar en mn_songs
          try {
            const { data: songData } = await supabase
              .from('mn_songs')
              .select('id, is_paid')
              .eq('id', refId)
              .maybeSingle();

            if (songData && songData.is_paid) {
              clearInterval(interval);
              setUnlockingStatus('success');
              localStorage.removeItem('mn_pending_checkout');
              sessionStorage.removeItem('mn_pending_checkout');

              if (window.fbq) window.fbq('track', 'Purchase', { value: 249.00, currency: 'MXN' });
              if (window.dataLayer) window.dataLayer.push({ event: 'purchase', value: 249.00, currency: 'MXN', item_id: 'cancion-personalizada', transaction_id: songData.id });
              if (window.gtag) {
                window.gtag('event', 'conversion', {
                  send_to: 'AW-18649480624/OrbJCJbx6NEdELD74bxF',
                  value: 249.0,
                  currency: 'MXN',
                  transaction_id: songData.id,
                });
              }
              if (window.ttq) {
                window.ttq.track('Purchase', { content_type: 'product', content_id: 'cancion-personalizada', value: 249.00, currency: 'MXN' });
                window.ttq.track('CompletePayment', { content_type: 'product', content_id: 'cancion-personalizada', value: 249.00, currency: 'MXN' });
              }

              // Si tiene un recuerdo asociado a esta canción, llevarlo a la experiencia Loveflix
              const { data: assocMem } = await supabase
                .from('memories')
                .select('id')
                .eq('song_id', songData.id)
                .maybeSingle();

              setTimeout(() => {
                if (assocMem) {
                  window.location.href = `/escuchar/${assocMem.id}`;
                } else {
                  window.location.href = `/cancion/${songData.id}`;
                }
              }, 1500);
              return;
            }
          } catch (e) {
            console.warn("Polling song check:", e);
          }
        }

        // C. Si viene con sessionId de Stripe
        if (sessionId) {
          try {
            const { data: payment } = await supabase
              .from('mn_payments')
              .select('song_id, status')
              .eq('external_id', sessionId)
              .maybeSingle();

            if (payment && payment.status === 'completed') {
              clearInterval(interval);
              setUnlockingStatus('success');
              localStorage.removeItem('mn_pending_checkout');
              sessionStorage.removeItem('mn_pending_checkout');

              const targetId = payment.song_id || refId;
              let dest = targetId ? `/cancion/${targetId}` : '/mis-canciones';
              if (targetId) {
                const { data: mem } = await supabase.from('memories').select('id').eq('song_id', targetId).maybeSingle();
                if (mem) dest = `/escuchar/${mem.id}`;
              }

              setTimeout(() => {
                window.location.href = dest;
              }, 1500);
              return;
            }
          } catch (e) {
            console.warn("Polling payment check:", e);
          }
        }

        if (attempts >= 10) {
          clearInterval(interval);
          setUnlockingStatus('failed');
          localStorage.removeItem('mn_pending_checkout');
          sessionStorage.removeItem('mn_pending_checkout');
        }
      }, 1500);

      return () => clearInterval(interval);
    }
  }, []);

  const fetchSongs = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('mn_songs')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setSongs(data || []);

      // Cargar recuerdos/Loveflix vinculados a las canciones del usuario
      try {
        const { data: mems } = await supabase
          .from('memories')
          .select('id, song_id, status, created_at')
          .eq('user_id', userId)
          .order('created_at', { ascending: false });

        if (mems) {
          const map: { [songId: string]: any } = {};
          mems.forEach((m) => {
            if (m.song_id && !map[m.song_id]) {
              map[m.song_id] = m;
            }
          });
          setSongMemories(map);
        }
      } catch (memErr) {
        console.warn("Error fetching memories for songs:", memErr);
      }

      // Recuperación automática para canciones "atrapadas" en grabación
      const { checkMusicStatus } = await import('../services/music');
      
      data?.forEach(async (song) => {
        if (song.status === 'generating_music' && song.task_id) {
          const response = await checkMusicStatus(song.task_id);
          const sunoData = response?.data?.response?.sunoData || response?.response?.sunoData;
          
          if (sunoData && sunoData.length > 0 && sunoData[0].audioUrl) {
            const song1 = sunoData[0];
            const song2 = sunoData.length > 1 ? sunoData[1] : null;
            const audioUrl = song1.audioUrl;
            
            // --- Aplicar tratamiento de audio si no existe demo ---
            try {
              const { data: treatmentData } = await supabase.functions.invoke('process-audio', {
                body: { originalUrl: audioUrl, songId: song.id, taskId: song.task_id }
              });
              const demoUrl = treatmentData?.demoUrl || audioUrl;

              let finalUrl2 = null;
              if (song2 && song2.audioUrl) {
                 try {
                    const { data: treatmentData2 } = await supabase.functions.invoke('process-audio', {
                      body: { originalUrl: song2.audioUrl, songId: song.id, taskId: song.task_id }
                    });
                    finalUrl2 = treatmentData2?.demoUrl || song2.audioUrl;
                 } catch (e) {
                    finalUrl2 = song2.audioUrl;
                 }
              }

              const updatedFormData = {
                ...(song.form_data || {}),
                version2: (song2 && song2.audioUrl) ? { audio_url: song2.audioUrl, demo_url: finalUrl2 } : null
              };

              setSongs(current => current.map(s => s.id === song.id ? { ...s, audio_url: audioUrl, demo_url: demoUrl, form_data: updatedFormData, status: 'completed' } : s));
              await supabase.from('mn_songs').update({ audio_url: audioUrl, demo_url: demoUrl, form_data: updatedFormData, status: 'completed' }).eq('id', song.id);
            } catch (err) {
              setSongs(current => current.map(s => s.id === song.id ? { ...s, audio_url: audioUrl, status: 'completed' } : s));
              await supabase.from('mn_songs').update({ audio_url: audioUrl, status: 'completed' }).eq('id', song.id);
            }
          }
        }
      });

    } catch (error) {
      console.error('Error fetching songs:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <span className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">Completada</span>;
      case 'generating_music':
        return <span className="bg-naranja-100 text-naranja-600 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider animate-pulse">Grabando...</span>;
      default:
        return <span className="bg-blush-100 text-blush-500 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">Borrador</span>;
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-500">
        <div className="relative mb-6">
          <img 
            src="/mascota_loading.png" 
            alt="Naranjín" 
            className="w-40 h-40 object-contain animate-pulse mx-auto" 
          />
          <div className="absolute inset-0 border-4 border-dashed border-naranja-500/20 rounded-full animate-spin-slow pointer-events-none"></div>
        </div>
        <h2 className="text-xl font-serif font-bold text-blush-800 mb-2">Cargando tus Creaciones...</h2>
        <p className="text-ink-600/60 max-w-sm text-xs">
          Naranjín está buscando en la base de datos tus historias musicales.
        </p>
        <style>{`
          @keyframes spinSlow {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          .animate-spin-slow {
            animation: spinSlow 12s linear infinite;
          }
        `}</style>
      </div>
    );
  }
  const reportAudioIssue = async (songId: string) => {
    try {
      const song = songs.find(s => s.id === songId);
      if (!song) return;
      
      const newFormData = { ...song.form_data, audio_issue_reported: true };
      await supabase.from('mn_songs').update({ form_data: newFormData }).eq('id', songId);
      alert('Hemos recibido tu reporte. Nuestro equipo técnico revisará el audio y nos pondremos en contacto contigo a la brevedad.');
      if (user) fetchSongs(user.id);
    } catch (e) {
      console.error(e);
      alert('Error al enviar el reporte. Por favor intenta de nuevo.');
    }
  };

  if (!user) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-6">
        <div className="w-20 h-20 bg-blush-50 text-blush-400 rounded-full flex items-center justify-center mb-6">
          <Music2 size={40} />
        </div>
        <h2 className="text-3xl font-serif text-blush-800 mb-4">Inicia sesión</h2>
        <p className="text-ink-600/70 max-w-sm mx-auto mb-8 font-light">Debes entrar a tu cuenta para ver tu historial de canciones mágicas.</p>
        <Link to="/" className="px-8 py-4 bg-naranja-500 text-white rounded-xl font-bold tracking-widest hover:bg-naranja-600 transition shadow-lg">IR AL INICIO</Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-6 py-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
        <div>
          <h1 className="text-4xl md:text-5xl font-serif text-blush-800 mb-4 tracking-tight">Mis <span className="text-naranja-500 italic">Creaciones</span></h1>
          <p className="text-ink-600/70 text-lg font-light max-w-2xl">Aquí guardamos cada historia que has convertido en música. <Heart size={18} className="inline text-naranja-500" /></p>
        </div>
        <Link 
          to="/crear-cancion" 
          onClick={() => localStorage.removeItem('mn_draft_song')}
          className="bg-white border-2 border-naranja-500 text-naranja-600 px-6 py-3 rounded-xl font-bold text-sm tracking-widest hover:bg-naranja-500 hover:text-white transition-all shadow-sm flex items-center gap-2"
        >
          NUEVA CANCIÓN <ChevronRight size={16} />
        </Link>
      </div>

      {/* Modal Premium de Final de Demo */}
      {showDemoModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 animate-in fade-in zoom-in duration-300">
          <div className="absolute inset-0 bg-ink-950/40 backdrop-blur-md" onClick={() => setShowDemoModal(null)}></div>
          <div className="bg-white rounded-[3rem] p-10 md:p-14 max-w-lg w-full shadow-2xl relative z-10 border border-naranja-100 text-center space-y-6">
            <div className="bg-naranja-50 text-naranja-500 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-2">
              <Music2 size={40} />
            </div>
            <h3 className="text-2xl md:text-3xl font-serif text-blush-800 font-bold">¡Has escuchado el adelanto! ✨</h3>
            <p className="text-ink-600 text-xs md:text-sm leading-relaxed">
              Has escuchado la muestra de 1.5 minutos de tu canción personalizada. Elige la mejor forma de conservarla:
            </p>

            <div className="space-y-3 text-left">
              {/* OPCIÓN 1: NETFLIX DE AMOR / LOVEFLIX */}
              <div
                onClick={() => {
                  const sId = showDemoModal;
                  setShowDemoModal(null);
                  if (sId && songMemories[sId]) {
                    window.location.href = `/escuchar/${songMemories[sId].id}`;
                  } else {
                    window.location.href = `/personalizar-cuadro?songId=${sId}`;
                  }
                }}
                className="p-4 rounded-2xl bg-gradient-to-r from-red-950 via-zinc-900 to-black text-white border-2 border-red-500 shadow-xl cursor-pointer hover:scale-[1.01] transition-all"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="px-2 py-0.5 bg-red-600 text-white rounded text-[9px] font-black uppercase tracking-wider">
                    ⭐ MÁS ELEGIDO (RECOMENDADO)
                  </span>
                  <span className="text-sm font-black text-red-400">$399 MXN</span>
                </div>
                <h4 className="font-bold text-sm text-white flex items-center gap-2">
                  🎬 {showDemoModal && songMemories[showDemoModal] ? "Ver tu Netflix de Amor" : "Crear tu Netflix de Amor"}
                </h4>
                <p className="text-[11px] text-zinc-300 mt-1 leading-snug">
                  Canción completa MP3 + Mini web interactiva con fotos, dedicatoria de voz y QR activo + Lámina PDF 300 DPI.
                </p>
              </div>

              {/* OPCIÓN 2: SOLO CANCIÓN 249 */}
              <div
                onClick={() => {
                  const sId = showDemoModal;
                  setShowDemoModal(null);
                  if (sId) {
                    recordPendingCheckout('solo_cancion', sId, { songId: sId });
                    window.location.href = getStripeCheckoutUrl('solo_cancion', sId);
                  }
                }}
                className="p-4 rounded-2xl bg-white border border-gray-200 hover:border-gray-400 cursor-pointer hover:scale-[1.01] transition-all"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                    🎵 Solo Canción MP3
                  </span>
                  <span className="text-sm font-black text-gray-900">$249 MXN</span>
                </div>
                <p className="text-[11px] text-gray-500 leading-snug">
                  Descarga directa de tu canción completa en MP3 de máxima calidad y reproductor digital privado.
                </p>
              </div>
            </div>

            <button 
              onClick={() => setShowDemoModal(null)}
              className="text-ink-400 text-xs font-bold uppercase tracking-widest hover:text-naranja-500 transition-all underline"
            >
              CERRAR
            </button>
          </div>
        </div>
      )}

      {unlockingSongId && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-6 animate-in fade-in zoom-in duration-300">
          <div className="absolute inset-0 bg-ink-950/60 backdrop-blur-md"></div>
          <div className="bg-white rounded-[3rem] p-10 md:p-14 max-w-lg w-full shadow-2xl relative z-10 border border-emerald-100 text-center space-y-6">
            {unlockingStatus === 'checking' && (
              <>
                <div className="bg-emerald-50 text-emerald-500 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-2">
                  <RefreshCw size={40} className="animate-spin" />
                </div>
                <h3 className="text-3xl font-serif text-emerald-800">Procesando tu pago...</h3>
                <p className="text-ink-600 leading-relaxed">
                  Estamos liberando tu canción completa, póster PDF de alta calidad y la mini web personalizada. Esto tomará solo unos segundos.
                </p>
              </>
            )}
            {unlockingStatus === 'success' && (
              <>
                <div className="bg-emerald-100 text-emerald-600 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-2 animate-bounce">
                  <Heart size={40} className="fill-current text-emerald-500" />
                </div>
                <h3 className="text-3xl font-serif text-emerald-800">¡Pago Exitoso! 🎉</h3>
                <p className="text-ink-600 leading-relaxed font-medium">
                  ¡Tu regalo ha sido completamente desbloqueado! Redirigiéndote a tu canción...
                </p>
              </>
            )}
            {unlockingStatus === 'failed' && (
              <>
                <div className="bg-red-50 text-red-500 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-2">
                  <Lock size={40} />
                </div>
                <h3 className="text-3xl font-serif text-red-800">Verificación pendiente</h3>
                <p className="text-ink-600 leading-relaxed">
                  El pago aún está procesándose en Stripe o la conexión tardó de más. Si ya pagaste, la canción se desbloqueará sola en unos minutos.
                </p>
                <div className="flex flex-col gap-2 pt-2">
                  {unlockingSongId !== 'detecting' && (
                    <button 
                      onClick={() => window.location.href = `/cancion/${unlockingSongId}`}
                      className="w-full py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-bold text-sm tracking-widest transition-all"
                    >
                      IR A LA CANCIÓN
                    </button>
                  )}
                  <button 
                    onClick={() => {
                      setUnlockingSongId(null);
                      const url = new URL(window.location.href);
                      url.searchParams.delete('client_reference_id');
                      url.searchParams.delete('session_id');
                      window.history.replaceState({}, '', url.toString());
                    }}
                    className="text-ink-400 text-xs font-bold uppercase tracking-widest hover:text-naranja-500 transition-all py-2"
                  >
                    VER MIS CANCIONES
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {songs.length === 0 ? (
        <div className="bg-white rounded-[2.5rem] p-16 text-center shadow-xl border border-blush-50">
          <div className="w-24 h-24 bg-naranja-50 text-naranja-400 rounded-full flex items-center justify-center mx-auto mb-8">
            <Music size={48} />
          </div>
          <h3 className="text-2xl font-serif text-blush-800 mb-4">Aún no tienes canciones</h3>
          <p className="text-ink-600/70 max-w-md mx-auto mb-10 font-light">El taller está listo y esperando por tu próxima gran historia de amor.</p>
          <Link 
            to="/crear-cancion" 
            onClick={() => localStorage.removeItem('mn_draft_song')}
            className="inline-flex items-center gap-3 px-10 py-5 bg-gradient-to-r from-naranja-500 to-naranja-600 text-white rounded-2xl font-bold text-lg tracking-widest hover:brightness-110 transition-all shadow-xl"
          >
            EMPEZAR AHORA
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {songs.map((song) => (
            <div key={song.id} className="group relative bg-white rounded-[2rem] overflow-hidden shadow-lg transition-all duration-500 hover:shadow-2xl hover:-translate-y-2 border border-blush-50 flex flex-col">
              <div className="absolute top-4 right-4 z-10 flex gap-2 items-center">
                {isLoveSong(song) && (
                  <span className="bg-red-50 text-red-600 border border-red-200 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 shadow-sm">
                    ❤️ Pareja
                  </span>
                )}
                {getStatusBadge(song.status)}
                {song.status === 'completed' && (
                  (song.is_paid || user?.email === 'ritohp@gmail.com') ? (
                    <span className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">Liberada</span>
                  ) : (
                    <span className="bg-naranja-100 text-naranja-600 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">Demo</span>
                  )
                )}
              </div>
              
              <div className="p-8 flex-1">
                <div className="flex items-center gap-3 text-blush-400 mb-4">
                  <Calendar size={14} />
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em]">{new Date(song.created_at).toLocaleDateString('es-ES', { day: '2-digit', month: 'long' })}</span>
                </div>
                
                <h3 className="text-2xl font-serif text-blush-800 mb-3 line-clamp-2 leading-tight group-hover:text-naranja-500 transition-colors">
                  {song.title || `Canción para ${song.form_data?.nombreDestinatario || 'Alguien Especial'}`}
                </h3>
                
                <div className="flex items-center gap-2 mb-6">
                  <div className="w-6 h-6 rounded-full bg-blush-50 flex items-center justify-center text-blush-400">
                    <Music size={12} />
                  </div>
                  <span className="text-xs text-ink-500/80 font-medium capitalize">{song.style_prompt || 'Estilo Personalizado'}</span>
                </div>

                <div className="space-y-4">
                  {song.audio_url || song.demo_url ? (
                    <div className="space-y-6">
                      {/* Selector de Versiones si existe v2 */}
                      {song.form_data?.version2 && (
                        <div className="flex p-1 bg-blush-50/50 rounded-xl w-full max-w-xs mx-auto">
                          <button 
                            onClick={() => handleVersionSelect(song.id, 1, song.form_data)}
                            className={`flex-1 py-2 px-4 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${(!selectedVersions[song.id] || selectedVersions[song.id] === 1) ? 'bg-white text-naranja-500 shadow-sm' : 'text-blush-400 hover:text-blush-600'}`}
                          >
                            Opción 1
                          </button>
                          <button 
                            onClick={() => handleVersionSelect(song.id, 2, song.form_data)}
                            className={`flex-1 py-2 px-4 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${selectedVersions[song.id] === 2 ? 'bg-white text-blush-500 shadow-sm' : 'text-blush-400 hover:text-blush-600'}`}
                          >
                            Opción 2
                          </button>
                        </div>
                      )}

                      <div className="bg-gradient-to-b from-white to-blush-50/30 rounded-3xl p-6 border border-blush-100 shadow-sm relative overflow-hidden group/player">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-naranja-100/20 rounded-full blur-3xl -mr-16 -mt-16 group-hover/player:bg-naranja-200/30 transition-colors duration-700"></div>
                        
                        <div className="relative z-10">
                          <audio 
                            key={(() => {
                              const v: 1 | 2 = selectedVersions[song.id] === 2 ? 2 : 1;
                              const isUnlocked = song.is_paid || user?.email === 'ritohp@gmail.com';
                              const cacheKey = `${song.id}_v${v}`;
                              if (isUnlocked && signedUrls[cacheKey]) return signedUrls[cacheKey];
                              return v === 1 ? (song.demo_url || song.audio_url || song.id) : (song.form_data?.version2?.demo_url || song.form_data?.version2?.audio_url || song.id);
                            })()}
                            src={
                              (() => {
                                const v: 1 | 2 = selectedVersions[song.id] === 2 ? 2 : 1;
                                const isUnlocked = song.is_paid || user?.email === 'ritohp@gmail.com';
                                const cacheKey = `${song.id}_v${v}`;
                                const masterRaw = v === 1 ? (song.audio_url || '') : (song.form_data?.version2?.audio_url || '');
                                const previewRaw = v === 1 ? (song.demo_url || '') : (song.form_data?.version2?.demo_url || '');
                                const raw = isUnlocked
                                  ? (signedUrls[cacheKey] || (!masterRaw.startsWith('master:') && masterRaw) || previewRaw)
                                  : previewRaw;
                                if (!raw || raw.startsWith('master:') || raw.includes('tempfile.aiquickdraw.com') || raw.includes('cloudinary.com/demo')) {
                                  return '/audio/love_song_sample.mp3';
                                }
                                return raw;
                              })()
                            }
                            controls 
                            controlsList="nodownload"
                            preload="auto"
                            referrerPolicy="no-referrer"
                            onContextMenu={(e) => e.preventDefault()}
                            onTimeUpdate={(e) => {
                              if (!song.is_paid && e.currentTarget.currentTime >= 90) {
                                e.currentTarget.pause();
                                e.currentTarget.currentTime = 0;
                                setShowDemoModal(song.id);
                              }
                            }}
                            onError={(e) => {
                              const target = e.currentTarget;
                              if (!target.src.endsWith('/audio/love_song_sample.mp3')) {
                                target.src = '/audio/love_song_sample.mp3';
                                target.load();
                              }
                            }}
                            className="w-full mb-2 custom-audio-player"
                          >
                            Tu navegador no soporta el reproductor de audio.
                          </audio>

                          <div className="flex justify-center mb-4">
                            <button 
                              onClick={() => reportAudioIssue(song.id)}
                              disabled={song.form_data?.audio_issue_reported}
                              className={`text-[9px] font-black uppercase flex items-center gap-1 transition-opacity ${song.form_data?.audio_issue_reported ? 'text-amber-500 opacity-100' : 'text-naranja-500 opacity-60 hover:opacity-100 hover:underline'}`}
                            >
                              {song.form_data?.audio_issue_reported ? (
                                <><Clock size={10} /> Reporte enviado - Te contactaremos</>
                              ) : (
                                <><ExternalLink size={10} /> ¿Problemas con el audio? Repórtalo aquí</>
                              )}
                            </button>
                          </div>
                          
                          <div className="flex items-center justify-between">
                            {!song.is_paid ? (
                              <span className="text-[10px] font-bold text-naranja-600 uppercase tracking-widest bg-white px-3 py-1 rounded-full border border-naranja-100 italic">
                                {(!selectedVersions[song.id] || selectedVersions[song.id] === 1) ? 'Muestra de 1.5 Minutos' : 'Muestra Alternativa'}
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold text-green-600 uppercase tracking-widest bg-green-50 px-3 py-1 rounded-full border border-green-100">
                                ✓ Pista Completa
                              </span>
                            )}
                            
                            {song.is_paid && (
                              <button
                                type="button"
                                onClick={() => resolveMasterDownload(song, selectedVersions[song.id] === 2 ? 2 : 1)}
                                className="text-[10px] flex items-center gap-1 font-bold text-naranja-600 uppercase tracking-widest bg-white px-3 py-1 rounded-full border border-naranja-100 hover:bg-naranja-50 transition shadow-sm"
                              >
                                <Download size={12} /> Descargar
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="py-12 bg-gray-50 rounded-3xl border border-dashed border-gray-200 flex flex-col items-center justify-center text-gray-400 gap-3">
                      {(song.status === 'draft' || song.status === 'lyrics_ready') ? (
                        <>
                          <RefreshCw className="text-gray-300" />
                          <p className="text-[10px] font-bold uppercase tracking-widest italic mb-2">
                            {song.status === 'draft' ? 'Borrador Guardado' : 'Falta generar el audio'}
                          </p>
                          <button 
                            onClick={() => {
                              const draft = {
                                ...song.form_data,
                                lyrics: song.lyrics,
                                step: 2, 
                                currentSongId: song.id 
                              };
                              localStorage.setItem('mn_draft_song', JSON.stringify(draft));
                              window.location.href = '/crear-cancion';
                            }}
                            className="px-6 py-2 bg-white text-naranja-500 border border-naranja-200 rounded-xl font-bold text-xs hover:bg-naranja-50 transition-all uppercase tracking-widest flex items-center justify-center gap-2 shadow-sm"
                          >
                            Continuar Creación
                          </button>
                        </>
                      ) : (
                        <>
                          <Clock className="animate-pulse" />
                          <p className="text-[10px] font-bold uppercase tracking-widest italic">Componiendo tu historia...</p>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="px-8 pb-8 pt-2 flex flex-col gap-2.5">
                
                {/* CASO 1: CANCIÓN YA PAGADA O ADMIN */}
                {(song.is_paid || user?.email === 'ritohp@gmail.com') ? (
                  <>
                    {/* Botón Descarga MP3 */}
                    {(song.audio_url || song.form_data?.version2?.audio_url) && (
                      <button
                        type="button"
                        onClick={() => resolveMasterDownload(song, selectedVersions[song.id] === 2 ? 2 : 1)}
                        className="w-full py-3 bg-[#1C2A39] text-white rounded-xl font-bold text-xs hover:bg-[#2A3F54] transition-all uppercase tracking-widest flex items-center justify-center gap-2 shadow-sm"
                      >
                        <Download size={14} /> Descargar Canción (MP3)
                      </button>
                    )}

                    {/* Botón Loveflix / Netflix de amor - SOLO PARA PAREJAS */}
                    {isLoveSong(song) && (
                      songMemories[song.id] ? (
                        <Link
                          to={`/escuchar/${songMemories[song.id].id}`}
                          className="w-full py-3 bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-700 hover:to-rose-700 text-white rounded-xl font-bold text-xs transition-all uppercase tracking-widest flex items-center justify-center gap-2 shadow-sm shadow-red-200"
                        >
                          <Eye size={14} /> Ver tu Netflix de Amor
                        </Link>
                      ) : (
                        <Link
                          to={`/personalizar-cuadro?songId=${song.id}`}
                          className="w-full py-3 bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-700 hover:to-rose-700 text-white rounded-xl font-bold text-xs transition-all uppercase tracking-widest flex items-center justify-center gap-2 shadow-sm shadow-red-200"
                        >
                          <Heart size={14} fill="currentColor" /> Crear tu Netflix de Amor ($199 MXN)
                        </Link>
                      )
                    )}

                    {/* Botón Ver Canción */}
                    <Link 
                      to={`/cancion/${song.id}`}
                      className="w-full py-2.5 bg-gray-50 text-gray-700 border border-gray-200 hover:bg-gray-100 rounded-xl font-bold text-xs transition-all uppercase tracking-widest flex items-center justify-center gap-2"
                    >
                      Ver Reproductor Privado
                    </Link>
                  </>
                ) : (
                  /* CASO 2: CANCIÓN AÚN NO PAGADA (DEMO) */
                  <>
                    {/* SI ES DE PAREJA: Ofrecer paquete completo ($399 MXN) y solo canción ($249 MXN) */}
                    {isLoveSong(song) ? (
                      <>
                        {songMemories[song.id] ? (
                          <Link
                            to={`/escuchar/${songMemories[song.id].id}`}
                            className="w-full py-3.5 bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-700 hover:to-rose-700 text-white rounded-xl font-bold text-xs transition-all uppercase tracking-widest flex items-center justify-center gap-2 shadow-md shadow-red-200"
                          >
                            <Eye size={14} /> Ver tu Netflix de Amor
                          </Link>
                        ) : (
                          <Link
                            to={`/personalizar-cuadro?songId=${song.id}`}
                            className="w-full py-3.5 bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-700 hover:to-rose-700 text-white rounded-xl font-bold text-xs transition-all uppercase tracking-widest flex items-center justify-center gap-2 shadow-md shadow-red-200"
                          >
                            <Heart size={14} fill="currentColor" /> Crear tu Netflix de Amor ($399 MXN)
                          </Link>
                        )}

                        <button 
                          onClick={() => {
                            recordPendingCheckout('solo_cancion', song.id, { songId: song.id });
                            window.location.href = getStripeCheckoutUrl('solo_cancion', song.id);
                          }}
                          className="w-full py-2.5 bg-white text-gray-700 border border-gray-300 hover:border-gray-500 rounded-xl font-bold text-xs transition-all uppercase tracking-widest flex items-center justify-center gap-2"
                        >
                          <Lock size={12} className="opacity-60" /> Solo Canción MP3 ($249 MXN)
                        </button>
                      </>
                    ) : (
                      /* SI NO ES DE PAREJA (ej: mamá, papá, etc.): Desbloqueo regular de canción */
                      <button 
                        onClick={() => {
                          recordPendingCheckout('solo_cancion', song.id, { songId: song.id });
                          window.location.href = getStripeCheckoutUrl('solo_cancion', song.id);
                        }}
                        className="w-full py-3.5 bg-naranja-500 hover:bg-naranja-600 text-white rounded-xl font-bold text-xs transition-all uppercase tracking-widest flex items-center justify-center gap-2 shadow-md shadow-naranja-200"
                      >
                        <Lock size={14} /> Desbloquear Canción ($249 MXN)
                      </button>
                    )}
                  </>
                )}

                {/* Modificar Letra / Datos */}
                <button 
                  onClick={() => {
                    const draft = {
                      ...song.form_data,
                      lyrics: song.lyrics,
                      step: 2,
                      currentSongId: song.status === 'draft' ? song.id : null
                    };
                    localStorage.setItem('mn_draft_song', JSON.stringify(draft));
                    window.location.href = '/crear-cancion';
                  }}
                  className="w-full py-2 text-ink-400 hover:text-ink-700 text-[11px] font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5"
                >
                  <RefreshCw size={12} /> Ver Letra / Modificar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
