import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { 
  Play, Pause, Heart, Sparkles, Volume2, Music, Share2, 
  Copy, Check, X, ChevronLeft, ChevronRight, Lock, 
  ArrowLeft, ShieldCheck, Gift, CheckCircle2, ShoppingBag, Eye, Edit3,
  MapPin, Loader2, Phone, Download, Camera, Snowflake
} from 'lucide-react';
import jsPDF from 'jspdf';
import { supabase } from '../lib/supabase';
import { getStripeCheckoutUrl, recordPendingCheckout } from '../config/payments';
import { getSongMasterUrl } from '../services/music';
import { trackFunnelEvent } from '../lib/tracking';
import { createDefaultVouchers } from '../config/loveflixThemes';
import type { LoveflixTheme, LoveflixVoucher } from '../config/loveflixThemes';
import SnowCanvas from '../components/SnowCanvas';

export default function PublicGiftPlayer() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const isExplicitDemo = searchParams.get('demo') === 'true';
  const isShowcaseDemo = searchParams.get('preview_demo') === '1';

  const [memory, setMemory] = useState<any>(null);
  const [song, setSong] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // Audio state - Canción
  const [isPlayingSong, setIsPlayingSong] = useState(false);
  const [isAudioBuffering, setIsAudioBuffering] = useState(false);
  const [songProgress, setSongProgress] = useState(0);
  const [songCurrentTime, setSongCurrentTime] = useState(0);
  const [songDuration, setSongDuration] = useState(0);
  const songAudioRef = useRef<HTMLAudioElement | null>(null);

  // Audio state - Nota de Voz
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);
  const [voiceProgress, setVoiceProgress] = useState(0);
  const [voiceCurrentTime, setVoiceCurrentTime] = useState(0);
  const [voiceDuration, setVoiceDuration] = useState(0);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);

  // Modal Lightbox para fotos
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Carrusel móvil para fotos
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);

  // Modal de desbloqueo / límite de 1 minuto
  const [showUnlockModal, setShowUnlockModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isInMyList, setIsInMyList] = useState(true);
  const [liked, setLiked] = useState(false);

  // Sección de Compra Post-Demo: 2 Paquetes Activos
  const [selectedProduct, setSelectedProduct] = useState<'digital_poster' | 'solo_cancion'>('digital_poster');
  const [showBoxComingSoonModal, setShowBoxComingSoonModal] = useState(false);
  const [shippingAddress, setShippingAddress] = useState({
    street: '',
    colony: '',
    city: '',
    state: '',
    zipCode: '',
    references: ''
  });
  const [phone, setPhone] = useState('');
  const [isUpdatingOrder, setIsUpdatingOrder] = useState(false);
  const [orderSavedSuccess, setOrderSavedSuccess] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  // Pantalla de Apertura: Sobre con Sello de Cera
  const [envelopeOpened, setEnvelopeOpened] = useState(false);
  const [envelopeOpening, setEnvelopeOpening] = useState(false);

  // 3 Vales Interactivos (Rasca/Revela + Álbum Vivo sin login)
  const [vouchers, setVouchers] = useState<LoveflixVoucher[]>([]);
  const [uploadingVoucherId, setUploadingVoucherId] = useState<string | null>(null);
  const [voucherFeedback, setVoucherFeedback] = useState<string | null>(null);
  const [isTogglingTheme, setIsTogglingTheme] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setCurrentUser(user);
    });

    if (id) {
      loadGiftData(id);
    }
  }, [id]);

  const loadGiftData = async (memoryId: string) => {
    try {
      setLoading(true);
      const [memRes, songRes] = await Promise.all([
        supabase.rpc('get_public_memory', { p_memory_id: memoryId }),
        supabase.rpc('get_public_memory_song', { p_memory_id: memoryId }),
      ]);

      if (memRes.error) throw memRes.error;
      const memData = Array.isArray(memRes.data) ? memRes.data[0] : memRes.data;
      if (!memData) {
        setMemory(null);
        return;
      }

      setMemory(memData);
      if (Array.isArray(memData.vouchers) && memData.vouchers.length > 0) {
        setVouchers(memData.vouchers);
      } else {
        setVouchers(createDefaultVouchers());
      }
      if (memData.shipping_address) {
        try {
          const parsed = typeof memData.shipping_address === 'string'
            ? JSON.parse(memData.shipping_address)
            : memData.shipping_address;
          setShippingAddress(prev => ({ ...prev, ...parsed }));
        } catch (e) {
          console.warn("Could not parse shipping address:", e);
        }
      }
      if (memData.phone) setPhone(memData.phone);
      if (memData.product_type) setSelectedProduct(memData.product_type);

      if (memData?.song_id && songRes.data) {
        const rpcSong = Array.isArray(songRes.data) ? songRes.data[0] : songRes.data;
        if (rpcSong) {
          setSong({
            ...rpcSong,
            form_data: {
              selected_version: rpcSong.selected_version || 1,
              version2: (rpcSong.version2_audio_url || rpcSong.version2_demo_url)
                ? { audio_url: rpcSong.version2_audio_url, demo_url: rpcSong.version2_demo_url }
                : null,
            },
          });
        }
      }

      // Auto-sincronizar en segundo plano si el creador es admin
      if (currentUser?.email === 'ritohp@gmail.com' && memData.status !== 'paid') {
        supabase.from('memories').update({ status: 'paid' }).eq('id', memData.id).then(() => {}, () => {});
        memData.status = 'paid';
        if (memData.song_id) {
          supabase.from('mn_songs').update({ is_paid: true }).eq('id', memData.song_id).then(() => {}, () => {});
        }
      }
    } catch (err) {
      console.error("Error loading gift player:", err);
    } finally {
      setLoading(false);
    }
  };

  // Determinar si la serie Loveflix está pagada
  const isMemoryPaid = 
    memory?.status === 'paid' || 
    memory?.status === 'in_production' || 
    memory?.status === 'shipped' || 
    memory?.status === 'delivered' || 
    currentUser?.email === 'ritohp@gmail.com';

  // Determinar si el usuario ya pagó la canción por separado (Upgrade Flow: +$199 MXN)
  const isSongPaidOnly = !isMemoryPaid && (song?.is_paid === true);

  const isPaid = isMemoryPaid;
  const isDemoMode = isExplicitDemo || !isMemoryPaid;

  const isCreator = currentUser && (
    currentUser.id === memory?.user_id || 
    currentUser.email === 'ritohp@gmail.com'
  );

  const theme: LoveflixTheme = memory?.theme === 'christmas' ? 'christmas' : 'classic';
  const isChristmas = theme === 'christmas';

  // Iniciar vacío para no descargar el fallback de 8.7MB antes de resolver la canción real
  const [songAudioUrl, setSongAudioUrl] = useState<string>('');
  const voiceAudioUrl = memory?.voice_note_url || '';

  useEffect(() => {
    let cancelled = false;
    const resolveAudio = async () => {
      if (!song) return;
      const selectedVersion: 1 | 2 = song?.form_data?.selected_version === 2 ? 2 : 1;
      const canPlayFull = isPaid || song?.is_paid === true;

      const masterCandidate = selectedVersion === 2
        ? (song?.form_data?.version2?.audio_url || song?.audio_url || '')
        : (song?.audio_url || song?.form_data?.version2?.audio_url || '');

      const previewCandidate = selectedVersion === 2
        ? (song?.form_data?.version2?.demo_url || song?.demo_url || '')
        : (song?.demo_url || song?.form_data?.version2?.demo_url || '');

      // If paid and master is stored in private bucket, fetch short-lived signed URL
      if (canPlayFull && typeof masterCandidate === 'string' && masterCandidate.startsWith('master:')) {
        const signed = await getSongMasterUrl(song.id, selectedVersion, memory?.id);
        if (!cancelled && signed) {
          setSongAudioUrl(signed);
          return;
        }
      }

      const candidate = canPlayFull
        ? ((!masterCandidate?.startsWith('master:') && masterCandidate) || previewCandidate)
        : previewCandidate;

      if (!cancelled) {
        if (candidate && !candidate.startsWith('master:') && !candidate.includes('tempfile.aiquickdraw.com') && !candidate.includes('cloudinary.com/demo')) {
          setSongAudioUrl(candidate);
        } else {
          setSongAudioUrl('/audio/love_song_sample.mp3');
        }
      }
    };
    resolveAudio();
    return () => { cancelled = true; };
  }, [song, isPaid, memory?.id]);

  // Manejo de scroll en carrusel móvil
  const handleCarouselScroll = () => {
    if (!carouselRef.current) return;
    const { scrollLeft, clientWidth } = carouselRef.current;
    const itemWidth = clientWidth * 0.65;
    const newIdx = Math.round(scrollLeft / (itemWidth || 1));
    setActiveSlide(Math.min(Math.max(newIdx, 0), galleryList.length - 1));
  };

  const scrollToSlide = (idx: number) => {
    if (!carouselRef.current) return;
    const children = carouselRef.current.children;
    if (children[idx]) {
      (children[idx] as HTMLElement).scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest'
      });
      setActiveSlide(idx);
    }
  };

  // Abrir sobre con sello de cera y disparar la canción en automático (optimizado para iOS WebKit y Android)
  const handleOpenEnvelope = () => {
    if (envelopeOpening) return;
    setEnvelopeOpening(true);

    // En iPhone Safari/Chrome el gesto del usuario desbloquea audio; lanzamos play() sin bloquear el cierre visual del sobre
    const audio = songAudioRef.current;
    if (audio) {
      setIsAudioBuffering(true);
      const p = audio.play();
      if (p !== undefined) {
        p.then(() => {
          setIsPlayingSong(true);
          setIsAudioBuffering(false);
        }).catch(() => {
          setIsPlayingSong(false);
          setIsAudioBuffering(false);
        });
      }
    }

    // Desmontaje limpio tras 280ms para evitar capas fantasma en WebKit iOS
    window.setTimeout(() => {
      setEnvelopeOpened(true);
    }, 280);
  };

  // Alternar entre Modo Clásico y Especial de Navidad en 1 clic (solo creador)
  const handleToggleChristmasTheme = async () => {
    if (!memory?.id || isTogglingTheme) return;
    const nextTheme: LoveflixTheme = isChristmas ? 'classic' : 'christmas';
    setIsTogglingTheme(true);
    setMemory((prev: any) => ({ ...prev, theme: nextTheme }));
    try {
      await supabase
        .from('memories')
        .update({ theme: nextTheme })
        .eq('id', memory.id);
    } catch (err) {
      console.error('Error updating theme:', err);
    } finally {
      setIsTogglingTheme(false);
    }
  };

  // Comprimir imagen en cliente para subida rápida desde móvil
  const compressVoucherImage = (file: File): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
      reader.onload = (e) => {
        const img = new Image();
        img.onerror = () => reject(new Error('Formato de imagen inválido'));
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let { width, height } = img;
          const MAX = 1200;
          if (width > height && width > MAX) {
            height *= MAX / width;
            width = MAX;
          } else if (height > MAX) {
            width *= MAX / height;
            height = MAX;
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return reject(new Error('Error procesando imagen'));
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error('Error comprimiendo imagen'))),
            'image/jpeg',
            0.84
          );
        };
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    });
  };

  // Revelar un vale al tocarlo
  const handleRevealVoucher = async (voucherId: string) => {
    setVouchers((prev) =>
      prev.map((v) => (v.id === voucherId ? { ...v, revealed: true } : v))
    );

    if (isPaid && memory?.id) {
      try {
        await supabase.rpc('update_memory_voucher', {
          p_memory_id: memory.id,
          p_voucher_id: voucherId,
          p_revealed: true,
        });
      } catch (err) {
        console.warn('Error syncing revealed voucher:', err);
      }
    }
  };

  // Subir foto de recuerdo "✓ Cumplido" sin requerir login (solo recuerdos pagados)
  const handleUploadVoucherPhoto = async (
    voucherId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!isPaid) {
      const checkoutEl = document.getElementById('checkout-section');
      if (checkoutEl) {
        checkoutEl.scrollIntoView({ behavior: 'smooth' });
      } else {
        setShowUnlockModal(true);
      }
      return;
    }

    if (!memory?.id) return;
    setUploadingVoucherId(voucherId);
    setVoucherFeedback(null);

    try {
      const compressedBlob = await compressVoucherImage(file);
      const storagePath = `voucher-proofs/${memory.id}/${voucherId}_${Date.now()}.jpg`;

      const { error: uploadErr } = await supabase.storage
        .from('memories')
        .upload(storagePath, compressedBlob, {
          contentType: 'image/jpeg',
          upsert: true,
        });

      if (uploadErr) throw uploadErr;

      const { data: pubData } = supabase.storage
        .from('memories')
        .getPublicUrl(storagePath);

      const photoUrl = pubData.publicUrl;

      const { data: updatedVouchers, error: rpcErr } = await supabase.rpc(
        'update_memory_voucher',
        {
          p_memory_id: memory.id,
          p_voucher_id: voucherId,
          p_revealed: true,
          p_completed: true,
          p_photo_url: photoUrl,
        }
      );

      if (rpcErr) throw rpcErr;

      if (Array.isArray(updatedVouchers) && updatedVouchers.length > 0) {
        setVouchers(updatedVouchers);
      } else {
        const today = new Date().toISOString().slice(0, 10);
        setVouchers((prev) =>
          prev.map((v) =>
            v.id === voucherId
              ? { ...v, revealed: true, completed: true, photo_url: photoUrl, completed_at: today }
              : v
          )
        );
      }

      setVoucherFeedback('¡Promesa sellada como cumplida en su álbum de recuerdos! ✨');
      setTimeout(() => setVoucherFeedback(null), 4000);
    } catch (err: any) {
      console.error('Voucher photo upload error:', err);
      alert('No se pudo guardar la foto del recuerdo: ' + (err.message || 'Intenta de nuevo'));
    } finally {
      setUploadingVoucherId(null);
    }
  };

  // Controles de Canción
  const togglePlaySong = () => {
    if (!songAudioRef.current) return;

    if (isPlayingSong) {
      songAudioRef.current.pause();
      setIsPlayingSong(false);
    } else {
      // Pausar nota de voz si estaba sonando para que no se encimen
      if (voiceAudioRef.current && isPlayingVoice) {
        voiceAudioRef.current.pause();
        setIsPlayingVoice(false);
      }
      songAudioRef.current.play().catch(console.error);
      setIsPlayingSong(true);
      trackFunnelEvent('song_played', { source: 'loveflix' }, { dedupeKey: `song_played:${memory?.id || 'mem'}` });
    }
  };

  // Controles de Nota de Voz
  const togglePlayVoice = () => {
    if (!voiceAudioRef.current) return;

    if (isPlayingVoice) {
      voiceAudioRef.current.pause();
      setIsPlayingVoice(false);
    } else {
      // Pausar canción de fondo si estaba sonando
      if (songAudioRef.current && isPlayingSong) {
        songAudioRef.current.pause();
        setIsPlayingSong(false);
      }
      voiceAudioRef.current.play().catch(console.error);
      setIsPlayingVoice(true);
    }
  };

  // Actualización de tiempo y límite de 60 segundos en demo
  const handleSongTimeUpdate = () => {
    if (!songAudioRef.current) return;
    const cur = songAudioRef.current.currentTime;
    const dur = isDemoMode ? Math.min(60, songAudioRef.current.duration || 60) : (songAudioRef.current.duration || 0);

    // Límite estricto de 60 segundos en demo
    if (isDemoMode && cur >= 60) {
      songAudioRef.current.pause();
      songAudioRef.current.currentTime = 60;
      setIsPlayingSong(false);
      setShowUnlockModal(true);
      trackFunnelEvent('song_preview_completed', { source: 'loveflix' }, { dedupeKey: `preview_done:${memory?.id || 'mem'}` });
      return;
    }

    setSongCurrentTime(cur);
    setSongProgress(dur > 0 ? (cur / dur) * 100 : 0);
  };

  const copyShareLink = () => {
    navigator.clipboard.writeText(window.location.href);
    trackFunnelEvent('gift_shared', { method: 'copy_link' }, { dedupeKey: `share:${memory?.id || 'mem'}` });
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs)) return "0:00";
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const galleryList = (memory?.gallery_photos_urls || []).filter(Boolean);

  // Guardar y Confirmar Pedido de Caja Musical MDF
  const handleOrderPhysicalBox = async () => {
    if (!shippingAddress.street || !shippingAddress.zipCode || !phone) {
      alert("Por favor completa los campos obligatorios de entrega: Calle, Código Postal y Teléfono.");
      return;
    }

    setIsUpdatingOrder(true);
    try {
      const { error } = await supabase.from('memories').update({
        product_type: 'physical_box',
        shipping_address: JSON.stringify(shippingAddress),
        phone: phone,
      }).eq('id', memory.id);

      if (error) throw error;
      setOrderSavedSuccess(true);

      const message = encodeURIComponent(
        `¡Hola Media Naranja! Quiero confirmar mi pedido de Caja Musical MDF para ${memory.names || 'mi pareja'}.\n\n` +
        `📦 Producto: Caja Musical MDF Personalizada ($899 MXN)\n` +
        `📍 Dirección de entrega: ${shippingAddress.street}, Col. ${shippingAddress.colony || ''}, C.P. ${shippingAddress.zipCode}, ${shippingAddress.city || ''}, ${shippingAddress.state || ''}\n` +
        `📞 Teléfono de contacto: ${phone}\n` +
        `🔗 Ver Serie Loveflix: ${window.location.origin}/escuchar/${memory.id}\n` +
        `🆔 ID de Pedido: ${memory.id}`
      );
      window.open(`https://wa.me/5215512345678?text=${message}`, '_blank');
    } catch (err: any) {
      alert("Error al guardar pedido: " + err.message);
    } finally {
      setIsUpdatingOrder(false);
    }
  };

  // Redirigir a compra de Experiencia Loveflix Digital ($399 MXN) o Upgrade ($199 MXN)
  const handleOrderDigitalLoveflix = async () => {
    setIsUpdatingOrder(true);
    try {
      if (memory?.id) {
        await supabase.from('memories').update({
          product_type: 'digital_poster',
          status: 'pending_payment',
        }).eq('id', memory.id);
      }

      const productType = isSongPaidOnly ? 'loveflix_upgrade' : 'loveflix_full';
      const referenceId = memory?.id || song?.id;
      recordPendingCheckout(productType, referenceId, { memoryId: memory?.id, songId: song?.id });
      const stripeUrl = getStripeCheckoutUrl(productType, referenceId);
      window.location.href = stripeUrl;
    } catch (err: any) {
      console.error("Error al registrar intención de compra:", err);
      const productType = isSongPaidOnly ? 'loveflix_upgrade' : 'loveflix_full';
      const referenceId = memory?.id || song?.id;
      recordPendingCheckout(productType, referenceId, { memoryId: memory?.id, songId: song?.id });
      window.location.href = getStripeCheckoutUrl(productType, referenceId);
    } finally {
      setIsUpdatingOrder(false);
    }
  };

  // Redirigir a compra de Solo Canción MP3 ($249 MXN)
  const handleOrderSoloCancion = () => {
    const referenceId = song?.id || memory?.song_id || memory?.id;
    recordPendingCheckout('solo_cancion', referenceId, { memoryId: memory?.id, songId: song?.id });
    window.location.href = getStripeCheckoutUrl('solo_cancion', referenceId);
  };

  // Descargar Lámina en PDF de Alta Resolución (300 DPI) para Imprimir
  const handleDownloadPdf = async () => {
    if (!isPaid) {
      const checkoutEl = document.getElementById('checkout-section');
      if (checkoutEl) {
        checkoutEl.scrollIntoView({ behavior: 'smooth' });
      } else {
        setShowUnlockModal(true);
      }
      return;
    }

    setIsDownloadingPdf(true);
    try {
      let masterUrl = memory?.full_design_url || memory?.main_photo_url;
      if (!masterUrl) {
        throw new Error("No se encontró el arte maestro de la lámina para exportar.");
      }

      if (masterUrl.startsWith('data:')) {
        const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
        pdf.addImage(masterUrl, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
        const cleanName = (memory?.names || 'Amor').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
        pdf.save(`MediaNaranja_Lamina_${cleanName}.pdf`);
        setIsDownloadingPdf(false);
        return;
      }

      const response = await fetch(masterUrl);
      if (!response.ok) throw new Error("No se pudo descargar la imagen maestra.");
      const blob = await response.blob();
      const reader = new FileReader();

      reader.onloadend = () => {
        const base64data = reader.result as string;
        const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
        pdf.addImage(base64data, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
        const cleanName = (memory?.names || 'Amor').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
        pdf.save(`MediaNaranja_Lamina_${cleanName}.pdf`);
        setIsDownloadingPdf(false);
      };
      reader.onerror = () => {
        setIsDownloadingPdf(false);
        alert("Error al procesar la imagen de la lámina.");
      };
      reader.readAsDataURL(blob);
    } catch (err: any) {
      console.error("PDF download error:", err);
      setIsDownloadingPdf(false);
      alert("Hubo un detalle al generar el PDF: " + err.message);
    }
  };

  // Descargar Canción MP3 Completa
  const handleDownloadMp3 = () => {
    const audioUrl = song?.audio_url || song?.demo_url || songAudioUrl;
    if (!audioUrl) {
      alert("Audio no disponible para descarga.");
      return;
    }
    const cleanTitle = (song?.title || memory?.names || 'Cancion_Personalizada').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
    const a = document.createElement('a');
    a.href = audioUrl;
    a.download = `${cleanTitle}.mp3`;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Enviar mensaje de dedicatoria romántica por WhatsApp
  const handleShareWhatsApp = () => {
    const giftUrl = `${window.location.origin}/escuchar/${memory.id}`;
    const text = encodeURIComponent(
      `Mi amor, preparé una sorpresa única para ti... Nuestra propia serie en Loveflix con nuestra canción personalizada y nuestros recuerdos. Toca aquí para verla: ${giftUrl} ❤️✨`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  // Loading
  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] text-white flex flex-col items-center justify-center p-6 text-center">
        <div className="relative mb-6">
          <img 
            src="/mascota_loading.png" 
            alt="Naranjín" 
            className="w-40 h-40 object-contain animate-pulse mx-auto" 
          />
          <div className="absolute inset-0 border-4 border-dashed border-red-600/30 rounded-full animate-spin-slow pointer-events-none"></div>
        </div>
        <h2 className="text-2xl font-serif font-bold text-white mb-2">Abriendo tu Serie Loveflix...</h2>
        <p className="text-zinc-400 max-w-sm text-sm">
          Cargando los mejores momentos y la música de tu historia.
        </p>
      </div>
    );
  }

  // Not Found
  if (!memory) {
    return (
      <div className="min-h-screen bg-[#050505] text-white flex flex-col items-center justify-center p-6 text-center">
        <h2 className="text-2xl font-serif font-bold mb-3">Regalo no encontrado</h2>
        <p className="text-zinc-400 text-sm mb-6">El enlace no parece estar disponible o ha sido eliminado.</p>
        <Link to="/" className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider">
          Ir a Media Naranja
        </Link>
      </div>
    );
  }

  // PANTALLA DE BLOQUEO DE PRIVACIDAD: SOLO EL CREADOR PUEDE VER UN REGALO NO PAGADO
  if (!isPaid && !isCreator) {
    return (
      <div className="min-h-screen bg-[#080808] text-white flex flex-col items-center justify-center p-6 text-center relative overflow-hidden">
        {/* Fondo con foto difuminada para ambientación */}
        {memory.main_photo_url && (
          <div 
            className="absolute inset-0 bg-cover bg-center filter blur-3xl opacity-20 scale-110 pointer-events-none"
            style={{ backgroundImage: `url(${memory.main_photo_url})` }}
          ></div>
        )}

        <div className="relative z-10 max-w-md w-full bg-zinc-900/90 border border-zinc-800 rounded-3xl p-8 backdrop-blur-xl shadow-2xl space-y-6">
          <div className="w-16 h-16 rounded-full bg-red-950/80 border border-red-600/50 text-red-500 flex items-center justify-center mx-auto shadow-lg shadow-red-950/50">
            <Lock size={28} />
          </div>

          <div className="space-y-2">
            <span className="text-[#E50914] text-3xl font-normal leading-none font-bebas block tracking-wider">
              LOVEFLIX
            </span>
            <h2 className="text-2xl font-serif font-bold text-white">
              Esta sorpresa de amor está en preparación...
            </h2>
            <p className="text-zinc-400 text-xs sm:text-sm leading-relaxed pt-1">
              Alguien muy especial está personalizando este regalo inédito en Media Naranja para revivir una gran historia.
            </p>
          </div>

          <div className="bg-black/60 rounded-2xl p-4 border border-zinc-800 text-xs text-zinc-300 space-y-1 text-left">
            <p className="font-bold text-white flex items-center gap-1.5">
              <span>🎁</span> ¿Eres el creador de este regalo?
            </p>
            <p className="text-[11px] text-zinc-400">
              Inicia sesión con tu cuenta para ver el demo interactivo y activar el código QR para tu pareja.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <Link
              to="/personalizar-cuadro"
              className="w-full py-3.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-black uppercase tracking-wider block transition-all shadow-lg shadow-red-950/50"
            >
              Iniciar Sesión como Creador
            </Link>

            <Link
              to="/crear-cancion"
              className="w-full py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-bold block transition-all"
            >
              Crear mi propia canción de amor
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen text-white font-sans selection:bg-red-900 pb-28 relative transition-colors duration-500 ${
        isChristmas ? '' : 'bg-[#080808]'
      }`}
      style={
        isChristmas
          ? {
              backgroundColor: '#0c0508',
              backgroundImage:
                'radial-gradient(ellipse 80% 40% at 50% 0%, rgba(245,158,11,0.18), transparent 70%), radial-gradient(circle at 10% 35%, rgba(185,28,28,0.22), transparent 55%), radial-gradient(circle at 90% 75%, rgba(6,95,70,0.18), transparent 55%), linear-gradient(180deg, #21060b 0%, #10060a 50%, #06090e 100%)',
            }
          : undefined
      }
    >
      {/* Franja discreta de retorno SOLO cuando el visitante entra al ejemplo real desde /parejas */}
      {isShowcaseDemo && (
        <div className="fixed top-0 inset-x-0 z-[95] bg-[#140509]/95 backdrop-blur-md border-b border-amber-400/35 px-3 py-2 flex items-center justify-between gap-2 shadow-xl">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-xs">👀</span>
            <span className="text-[11px] font-bold text-amber-200 truncate">
              Ejemplo real · Así verá su regalo
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/crear-cancion?category=pareja')}
            data-track="Demo Bar: Crear el mío gratis"
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-red-600 text-white text-[11px] font-black uppercase tracking-wider shrink-0 shadow-md active:scale-95 transition cursor-pointer"
          >
            ✨ Crear el mío gratis →
          </button>
        </div>
      )}
      {/* Tipografías y animaciones */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Dancing+Script:wght@700&display=swap');
        .font-script { font-family: 'Dancing Script', cursive; }
        .font-bebas { font-family: 'Bebas Neue', cursive; letter-spacing: 2.5px; }
        .netflix-gradient-bottom { background: linear-gradient(to top, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.74) 24%, rgba(0,0,0,0.16) 44%, transparent 60%); }
        .netflix-gradient-top { background: linear-gradient(to bottom, rgba(0,0,0,0.55) 0%, transparent 100%); }
        @keyframes eqPulse {
          0%, 100% { height: 4px; }
          50% { height: 16px; }
        }
        .eq-bar-1 { animation: eqPulse 0.7s ease-in-out infinite; }
        .eq-bar-2 { animation: eqPulse 0.7s ease-in-out 0.2s infinite; }
        .eq-bar-3 { animation: eqPulse 0.7s ease-in-out 0.4s infinite; }
        @keyframes bulbTwinkle {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.45; transform: scale(0.88); }
        }
        .christmas-bulb {
          animation: bulbTwinkle 2s ease-in-out infinite;
          will-change: opacity, transform;
        }
        @keyframes waxPulse {
          0%, 100% { transform: scale3d(1,1,1); box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.5); }
          50% { transform: scale3d(1.05,1.05,1); box-shadow: 0 0 0 14px rgba(245, 158, 11, 0); }
        }
        .wax-seal-pulse {
          animation: waxPulse 2.2s ease-in-out infinite;
          will-change: transform;
        }
      `}</style>

      {/* NIEVE NAVIDEÑA EN CANVAS 2D (60 FPS EN IPHONE Y ANDROID, 1 SOLA CAPA GPU) */}
      <SnowCanvas active={isChristmas} zIndex={95} />

      {/* PANTALLA DE APERTURA: SOBRE CON SELLO DE CERA (OPTIMIZADO PARA IPHONE Y ANDROID) */}
      {!envelopeOpened && (
        <div
          className={`fixed inset-0 z-[90] flex flex-col items-center justify-center p-6 text-center transition-opacity duration-300 ${
            envelopeOpening ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
          style={{
            willChange: 'opacity',
            background: isChristmas
              ? 'radial-gradient(circle at 50% 25%, rgba(180,83,9,0.28), transparent 60%), linear-gradient(180deg, #1f0509 0%, #0d0407 60%, #050507 100%)'
              : 'radial-gradient(circle at 50% 25%, rgba(185,28,28,0.22), transparent 60%), linear-gradient(180deg, #160407 0%, #080808 60%, #000000 100%)',
          }}
        >
          {/* Fondo ambiental ligero sin blur-3xl para evitar freeze en iOS WebKit */}
          {memory.main_photo_url && (
            <div
              className="absolute inset-0 bg-cover bg-center opacity-15 pointer-events-none"
              style={{ backgroundImage: `url(${memory.main_photo_url})` }}
            />
          )}

          <div className="relative z-10 max-w-md w-full space-y-6">
            {/* Insignia superior */}
            <div className="space-y-1.5">
              <span className="text-[#E50914] text-3xl font-bebas tracking-widest block drop-shadow">
                LOVEFLIX
              </span>
              {isChristmas && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-200 text-[10px] font-black uppercase tracking-[0.2em]">
                  <Snowflake size={12} /> Especial de Navidad 2026
                </span>
              )}
            </div>

            {/* SOBRE ELEGANTE CON SELLO DE CERA */}
            <button
              type="button"
              onClick={handleOpenEnvelope}
              className={`w-full relative rounded-3xl p-8 sm:p-10 border-2 shadow-[0_30px_80px_-15px_rgba(0,0,0,0.95)] overflow-hidden transition-transform active:scale-95 cursor-pointer group ${
                isChristmas
                  ? 'bg-gradient-to-br from-[#6b0f1a] via-[#4a0811] to-[#290409] border-amber-400/60'
                  : 'bg-gradient-to-br from-[#23070b] via-[#140407] to-[#0d0d0d] border-red-600/50'
              }`}
            >
              {/* Solapa triangular decorativa del sobre */}
              <div
                className="absolute top-0 inset-x-0 h-24 pointer-events-none opacity-35"
                style={{
                  background: isChristmas
                    ? 'linear-gradient(155deg, transparent 49%, rgba(251,191,36,0.35) 50%, transparent 51%), linear-gradient(205deg, transparent 49%, rgba(251,191,36,0.35) 50%, transparent 51%)'
                    : 'linear-gradient(155deg, transparent 49%, rgba(229,9,20,0.35) 50%, transparent 51%), linear-gradient(205deg, transparent 49%, rgba(229,9,20,0.35) 50%, transparent 51%)',
                }}
              />

              <div className="relative z-10 flex flex-col items-center space-y-5">
                <p className={`text-[11px] font-black uppercase tracking-[0.25em] ${
                  isChristmas ? 'text-amber-300' : 'text-red-400'
                }`}>
                  {isChristmas ? '🎁 Tienes un regalo especial de Navidad' : '💌 Tienes una sorpresa muy especial'}
                </p>

                <div className="space-y-1">
                  <p className="text-xs text-white/70">Para:</p>
                  <h2 className="text-4xl sm:text-5xl font-script text-white drop-shadow-lg">
                    {memory.recipient_name || memory.names || 'Mi Amor'}
                  </h2>
                  {memory.author_name && (
                    <p className="text-xs text-white/75 pt-1">
                      Con todo mi amor, <strong className="text-white">{memory.author_name}</strong>
                    </p>
                  )}
                </div>

                {/* SELLO DE CERA INTERACTIVO */}
                <div className="pt-2">
                  <div className={`w-20 h-20 rounded-full flex flex-col items-center justify-center border-4 shadow-2xl wax-seal-pulse transition-transform group-hover:scale-110 ${
                    isChristmas
                      ? 'bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 border-amber-200/80 text-red-950'
                      : 'bg-gradient-to-br from-red-500 via-red-700 to-red-950 border-amber-300/70 text-amber-100'
                  }`}>
                    <Heart size={26} fill="currentColor" />
                    <span className="text-[8px] font-black uppercase tracking-widest mt-0.5">Abrir</span>
                  </div>
                </div>

                <p className="text-[11px] text-white/80 font-medium flex items-center gap-1.5 pt-1">
                  <Volume2 size={13} className="text-amber-300" />
                  <span>Toca el sello de cera para abrir y escuchar tu canción</span>
                </p>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* BARRA SUPERIOR PARA EL CREADOR */}
      {isCreator && (
        <aside aria-label="Controles del Creador" className="sticky top-0 inset-x-0 z-50 bg-gradient-to-r from-red-950 via-zinc-950 to-red-950 border-b border-red-800/80 px-4 py-2.5 shadow-2xl flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <Link
              to="/mis-canciones"
              className="px-3 py-1.5 bg-zinc-900/90 hover:bg-zinc-800 text-white rounded-lg font-bold text-[11px] flex items-center gap-1.5 transition-all shadow-sm border border-zinc-700/80 hover:border-zinc-500"
            >
              <ArrowLeft size={13} />
              <span>Mis Canciones</span>
            </Link>
            {isDemoMode ? (
              <span className="font-bold text-amber-300 hidden sm:flex items-center gap-1.5 ml-2">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping inline-block"></span>
                Demo Interactivo (Vista Previa)
              </span>
            ) : (
              <span className="font-bold text-emerald-400 hidden sm:flex items-center gap-1.5 ml-2">
                <CheckCircle2 size={13} />
                Netflix de Amor Activo
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleChristmasTheme}
              disabled={isTogglingTheme}
              className={`px-3 py-1.5 rounded-lg font-bold text-[11px] flex items-center gap-1.5 transition-all cursor-pointer border ${
                isChristmas
                  ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border-amber-400/60 shadow-sm shadow-amber-950'
                  : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border-zinc-700'
              }`}
              title="Cambiar entre Estilo Clásico y Especial de Navidad"
            >
              <span>{isChristmas ? '🎄 Navidad: ON' : '🎄 Activar Navidad'}</span>
            </button>

            <button
              onClick={() => navigate(`/personalizar-cuadro/${memory.id}`)}
              className="px-3.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg font-bold text-[11px] flex items-center gap-1.5 transition-all cursor-pointer border border-zinc-700 hover:border-zinc-500"
            >
              <Edit3 size={13} />
              <span>Editar Plantilla</span>
            </button>

            {isPaid ? (
              <button
                onClick={handleDownloadPdf}
                disabled={isDownloadingPdf}
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold text-[11px] uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-emerald-950 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              >
                {isDownloadingPdf ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                <span>{isDownloadingPdf ? "Generando..." : "Lámina PDF"}</span>
              </button>
            ) : (
              <button
                onClick={() => {
                  const checkoutEl = document.getElementById('checkout-section');
                  if (checkoutEl) {
                    checkoutEl.scrollIntoView({ behavior: 'smooth' });
                  } else {
                    setShowUnlockModal(true);
                  }
                }}
                className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg font-black text-[11px] uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-red-950 transition-all active:scale-95 cursor-pointer"
              >
                <Gift size={13} />
                <span>Confirmar Pedido y Activar QR</span>
              </button>
            )}
          </div>
        </aside>
      )}

      {/* GUIRNALDA DE LUCES NAVIDEÑAS CÁLIDAS (SOLO MODO NAVIDAD) */}
      {isChristmas && (
        <div aria-hidden="true" className="relative z-30 w-full overflow-hidden pt-2 pb-1">
          <div className="max-w-3xl mx-auto flex items-center justify-around px-2">
            {Array.from({ length: 14 }).map((_, i) => {
              const colors = [
                'bg-amber-300 shadow-[0_0_14px_4px_rgba(252,211,77,0.85)]',
                'bg-red-500 shadow-[0_0_14px_4px_rgba(239,68,68,0.85)]',
                'bg-emerald-400 shadow-[0_0_14px_4px_rgba(52,211,153,0.8)]',
                'bg-yellow-200 shadow-[0_0_14px_4px_rgba(254,240,138,0.9)]',
              ];
              return (
                <div key={i} className="flex flex-col items-center">
                  <div className="w-px h-2 bg-amber-900/80" />
                  <span
                    className={`w-2.5 h-3.5 rounded-full christmas-bulb ${colors[i % colors.length]}`}
                    style={{ animationDelay: `${(i % 4) * 0.45}s` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="text-center mt-2">
            <span className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-gradient-to-r from-red-950/90 via-amber-950/70 to-red-950/90 border border-amber-400/50 text-amber-200 text-[10px] sm:text-[11px] font-black uppercase tracking-[0.25em] shadow-lg">
              <span>🎄</span>
              <span>Feliz Navidad • Resumen de Nuestro 2026</span>
              <span>✨</span>
            </span>
          </div>
        </div>
      )}

      {/* CONTENEDOR PRINCIPAL: PÓSTER CINEMÁTICO VERTICAL LOVEFLIX */}
      {/* Mantiene la proporción alargada 1:1.414 idéntica a la plantilla de impresión para que las fotos verticales luzcan perfectas */}
      <section aria-label="Afiche Loveflix" className="relative z-10 w-full max-w-[560px] mx-auto px-3 sm:px-0 pt-3 sm:pt-5">
        <div className={`relative w-full aspect-[1/1.56] sm:aspect-[1/1.48] bg-black rounded-3xl overflow-hidden group ${
          isChristmas
            ? 'border-2 border-amber-400/70 ring-4 ring-red-900/40 shadow-[0_25px_70px_-10px_rgba(245,158,11,0.35)]'
            : 'border border-zinc-800/80 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9)]'
        }`}>
          
          {/* FOTO PRINCIPAL VERTICAL DE FONDO (encuadre superior para lucir rostros sin texto encima) */}
          <div className="absolute inset-0">
            {memory.main_photo_url ? (
              <img 
                src={memory.main_photo_url} 
                alt={memory.names} 
                className="w-full h-full object-cover object-[50%_18%]"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-b from-zinc-800 to-zinc-950 flex items-center justify-center text-zinc-600 font-bold uppercase tracking-widest text-xs">
                Serie Original Loveflix
              </div>
            )}

            {/* Degradados cinemáticos estilo Netflix (parte superior despejada para rostros) */}
            <div className="absolute inset-0 netflix-gradient-bottom"></div>
            <div className="absolute top-0 inset-x-0 h-20 netflix-gradient-top"></div>
          </div>

          {/* CABECERA LOVEFLIX DENTRO DEL AFICHE (ALINEADA EXACTA A LOS BORDES DE LA FOTO) */}
          <header className="absolute top-0 inset-x-0 h-16 flex items-center justify-between px-5 sm:px-7 z-30">
            <div className="flex items-center gap-3 sm:gap-4">
              <span className="text-[#E50914] text-3xl sm:text-4xl font-normal leading-none font-bebas select-none drop-shadow">
                LOVEFLIX
              </span>
              <div className="hidden sm:flex items-center gap-2.5 text-[10px] font-bold text-white/80">
                <span>Inicio</span>
                <span>Series</span>
                <span>Películas</span>
                <span>Tendencias</span>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <button
                onClick={copyShareLink}
                className="px-2.5 sm:px-3 py-1 bg-black/50 hover:bg-black/70 backdrop-blur-md border border-white/20 text-white rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                title="Copiar enlace del regalo"
              >
                {copied ? <Check size={13} className="text-emerald-400" /> : <Share2 size={13} />}
                <span className="hidden xs:inline">{copied ? "¡Listo!" : "Compartir"}</span>
              </button>

              <div className="w-7 h-7 rounded-sm bg-[#E50914] border border-white/20 overflow-hidden flex items-center justify-center shrink-0">
                {memory.main_photo_url ? (
                  <img src={memory.main_photo_url} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-[10px] text-white">☺</span>
                )}
              </div>
            </div>
          </header>

          {/* CONTENIDO INFERIOR DEL AFICHE (compacto abajo para liberar los rostros) */}
          <div className="absolute inset-x-4 sm:inset-x-7 bottom-3.5 sm:bottom-5 z-20 flex flex-col justify-end space-y-1.5 sm:space-y-2">
            
            {/* BADGE N PAREJAS / ESPECIAL NAVIDAD */}
            <div className="flex items-center gap-2">
              <span className="bg-[#E50914] text-white font-black text-[9px] px-1.5 py-0.5 rounded-xs shadow-md leading-none">
                N
              </span>
              <span className={`font-black text-[9px] sm:text-[10px] tracking-[0.22em] uppercase drop-shadow ${
                isChristmas ? 'text-amber-300' : 'text-white/95'
              }`}>
                {isChristmas ? '🎄 ESPECIAL DE NAVIDAD • 2026' : 'PAREJAS • SERIE ORIGINAL'}
              </span>
            </div>

            {/* NOMBRES DE LOS PROTAGONISTAS */}
            <h1 className="text-3xl sm:text-5xl md:text-[54px] font-script text-white drop-shadow-2xl leading-none py-0.5">
              {memory.names || "Nuestra Historia de Amor"}
            </h1>

            {/* FILA DE BADGES ESTILO NETFLIX */}
            <div className="flex flex-wrap items-center gap-2 text-[10px] sm:text-[11px] font-bold">
              <span className="text-emerald-400 font-extrabold drop-shadow">
                Juntos Desde {memory.date_text || "Siempre"}
              </span>
              <span className="bg-emerald-600 text-white px-1 py-0.2 rounded-[2px] text-[9px] font-black">
                L
              </span>
              <span className="text-white/85 drop-shadow">1° Gran Amor</span>
              <span className="border border-white/50 px-1 py-0.2 rounded-[2px] text-[8px] font-bold text-white/80">
                HD 4K
              </span>
              <div className="flex items-center gap-1">
                <span className="bg-[#E50914] text-white font-black text-[8px] px-1 py-0.5 rounded-[2px] tracking-tighter">
                  TOP 10
                </span>
                <span className="text-white font-bold text-[10px] drop-shadow">
                  Las Mejores Parejas Del Mundo
                </span>
              </div>
            </div>

            {/* SINOPSIS */}
            {memory.synopsis && (
              <p className="text-[11px] sm:text-xs text-white/90 font-normal leading-snug drop-shadow line-clamp-2 sm:line-clamp-3">
                "{memory.synopsis}"
              </p>
            )}

            {/* BOTONES INTERACTIVOS */}
            <div className="pt-1 flex flex-wrap items-center gap-2 sm:gap-2.5">
              {/* BOTÓN PLAY INTERACTIVO DINÁMICO */}
              <button
                onClick={togglePlaySong}
                className={`px-4 sm:px-5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-xl transition-all active:scale-95 cursor-pointer ${
                  isChristmas
                    ? 'bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 hover:brightness-110 text-red-950 shadow-amber-950/60'
                    : 'bg-white hover:bg-zinc-200 text-black'
                }`}
              >
                {isAudioBuffering ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Cargando...</span>
                  </>
                ) : isPlayingSong ? (
                  <>
                    <Pause size={16} fill="currentColor" />
                    <span>Pausar</span>
                    <div className="flex items-end gap-0.5 h-3.5 ml-0.5">
                      <span className="w-0.5 bg-black rounded-full eq-bar-1"></span>
                      <span className="w-0.5 bg-black rounded-full eq-bar-2"></span>
                      <span className="w-0.5 bg-black rounded-full eq-bar-3"></span>
                    </div>
                  </>
                ) : (
                  <>
                    <Play size={16} fill="currentColor" />
                    <span>{songCurrentTime > 0 ? "Reanudar" : "Reproducir"}</span>
                  </>
                )}
              </button>

              {/* BOTÓN DEDICATORIA DE VOZ */}
              {voiceAudioUrl && (
                <button
                  onClick={togglePlayVoice}
                  className={`px-3.5 sm:px-4 py-2.5 rounded-xl font-bold text-[11px] uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95 ${
                    isPlayingVoice 
                      ? 'bg-amber-400 text-black shadow-lg shadow-amber-950' 
                      : 'bg-black/60 hover:bg-black/80 text-amber-300 border border-amber-500/40 backdrop-blur-md'
                  }`}
                >
                  <Volume2 size={15} />
                  <span>{isPlayingVoice ? "Pausar Voz" : "🎙️ Nota de Voz"}</span>
                </button>
              )}

              {/* BOTONES SECUNDARIOS */}
              <button
                onClick={() => setIsInMyList(!isInMyList)}
                className="w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 border border-white/30 flex items-center justify-center text-white transition-all text-xs"
                title="Mi Lista"
              >
                {isInMyList ? <Check size={15} className="text-emerald-400" /> : "+"}
              </button>

              <button
                onClick={() => setLiked(!liked)}
                className={`w-9 h-9 rounded-full border flex items-center justify-center transition-all text-xs ${
                  liked 
                    ? 'bg-red-600/30 border-red-500 text-red-500' 
                    : 'bg-black/60 hover:bg-black/80 border-white/30 text-white'
                }`}
                title="Me gusta"
              >
                <Heart size={15} fill={liked ? "currentColor" : "none"} />
              </button>

              {/* BADGE DEMO */}
              {isDemoMode && (
                <div className="px-2.5 py-1 bg-amber-500/20 border border-amber-500/40 rounded-full text-[9px] text-amber-300 font-bold flex items-center gap-1 ml-auto">
                  <span>⏳ Demo 1 min</span>
                </div>
              )}
            </div>

            {/* BARRA DE PROGRESO DE LA CANCIÓN */}
            {songAudioUrl && (
              <div className="pt-1 w-full space-y-1">
                <div 
                  className="w-full bg-white/20 hover:bg-white/30 h-1.5 rounded-full overflow-hidden cursor-pointer transition-colors"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const clickX = e.clientX - rect.left;
                    const maxSec = isDemoMode ? 60 : (songAudioRef.current?.duration || 1);
                    const targetSec = (clickX / rect.width) * maxSec;
                    if (songAudioRef.current) {
                      songAudioRef.current.currentTime = targetSec;
                    }
                  }}
                >
                  <div 
                    className="bg-red-600 h-full rounded-full transition-all"
                    style={{ width: `${songProgress}%` }}
                  ></div>
                </div>
                <div className="flex justify-between text-[9px] font-mono text-white/70">
                  <span>{formatTime(songCurrentTime)}</span>
                  <span>{isDemoMode ? "1:00 (Muestra)" : formatTime(songDuration || 180)}</span>
                </div>
              </div>
            )}

          </div>
        </div>
      </section>

      {/* REPRODUCTOR DE AUDIO OCULTO - CANCIÓN */}
      <audio
        ref={songAudioRef}
        key={songAudioUrl}
        src={songAudioUrl || '/audio/love_song_sample.mp3'}
        preload="metadata"
        playsInline
        referrerPolicy="no-referrer"
        onPlaying={() => {
          setIsAudioBuffering(false);
          setIsPlayingSong(true);
        }}
        onWaiting={() => setIsAudioBuffering(true)}
        onError={() => {
          setIsAudioBuffering(false);
          console.warn("Audio load error, fallback to /audio/love_song_sample.mp3");
          if (songAudioUrl !== '/audio/love_song_sample.mp3') {
            setSongAudioUrl('/audio/love_song_sample.mp3');
          }
        }}
        onCanPlay={() => {
          if (songAudioRef.current) {
            const dur = songAudioRef.current.duration;
            if (!isNaN(dur) && dur > 0) setSongDuration(dur);
          }
        }}
        onLoadedMetadata={() => {
          if (songAudioRef.current) {
            const dur = songAudioRef.current.duration;
            if (!isNaN(dur) && dur > 0) setSongDuration(dur);
          }
        }}
        onTimeUpdate={handleSongTimeUpdate}
        onEnded={() => setIsPlayingSong(false)}
      />

      {/* REPRODUCTOR DE AUDIO OCULTO - NOTA DE VOZ */}
      <audio
        ref={voiceAudioRef}
        src={voiceAudioUrl}
        preload="auto"
        onTimeUpdate={() => {
          if (voiceAudioRef.current) {
            setVoiceCurrentTime(voiceAudioRef.current.currentTime);
            setVoiceProgress((voiceAudioRef.current.currentTime / (voiceAudioRef.current.duration || 1)) * 100);
          }
        }}
        onLoadedMetadata={() => {
          if (voiceAudioRef.current) {
            setVoiceDuration(voiceAudioRef.current.duration || 0);
          }
        }}
        onEnded={() => setIsPlayingVoice(false)}
      />

      {/* CONTENIDO PRINCIPAL: GALERÍA DE MEJORES MOMENTOS + DETALLES + CHECKOUT */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-10 mt-10">

        {/* SECCIÓN: NUESTROS MEJORES MOMENTOS (5 FOTOS AMPLIABLES) */}
        {galleryList.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-white flex items-center gap-2">
                <Sparkles size={16} className={isChristmas ? 'text-amber-400' : 'text-red-500'} />
                {isChristmas ? 'Nuestros Momentos Favoritos del 2026' : 'Nuestros Mejores Momentos'}
              </h2>
              <span className="text-xs text-zinc-400 hidden sm:inline">
                Toca cualquier foto para ampliarla
              </span>
              <span className="text-[11px] text-zinc-400 sm:hidden">
                Desliza para ver momentos →
              </span>
            </div>

            {/* VISTA 1: CARRUSEL EN MÓVIL (< md) */}
            <div className="md:hidden relative">
              <div 
                ref={carouselRef}
                onScroll={handleCarouselScroll}
                className="flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-3 pt-1 px-4 -mx-4 scrollbar-none scroll-smooth"
              >
                {galleryList.map((photoUrl: string, idx: number) => (
                  <div
                    key={idx}
                    onClick={() => setLightboxIndex(idx)}
                    className="snap-center shrink-0 w-[64vw] max-w-[220px] aspect-[3/4] bg-zinc-900 rounded-2xl overflow-hidden border border-zinc-800 hover:border-red-600/80 cursor-pointer shadow-2xl relative group transition-all active:scale-95"
                  >
                    <img 
                      src={photoUrl} 
                      alt={`Momento ${idx + 1}`} 
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent flex flex-col justify-end p-3.5">
                      <span className="bg-red-600/90 text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-full w-max mb-1">
                        Momento #{idx + 1}
                      </span>
                      <p className="text-[11px] font-bold text-white flex items-center justify-between">
                        <span>{memory.names}</span>
                        <Eye size={13} className="text-white/80" />
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* INDICADORES DE PUNTOS DEL CARRUSEL EN MÓVIL */}
              <div className="flex items-center justify-center gap-2 pt-2">
                {galleryList.map((_, dotIdx) => (
                  <button
                    key={dotIdx}
                    onClick={() => scrollToSlide(dotIdx)}
                    className={`h-1.5 rounded-full transition-all ${
                      activeSlide === dotIdx 
                        ? 'w-6 bg-red-600' 
                        : 'w-1.5 bg-zinc-700 hover:bg-zinc-500'
                    }`}
                    aria-label={`Ver momento ${dotIdx + 1}`}
                  />
                ))}
              </div>
            </div>

            {/* VISTA 2: GRILLA DE 5 FOTOS EN ESCRITORIO (md y superior) */}
            <div className="hidden md:grid md:grid-cols-5 gap-3">
              {galleryList.map((photoUrl: string, idx: number) => (
                <div
                  key={idx}
                  onClick={() => setLightboxIndex(idx)}
                  className="aspect-[3/4] bg-zinc-900 rounded-xl overflow-hidden border border-zinc-800 hover:border-red-600/80 cursor-pointer shadow-lg relative group transition-all transform hover:-translate-y-1"
                >
                  <img 
                    src={photoUrl} 
                    alt={`Momento ${idx + 1}`} 
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2.5">
                    <span className="text-[10px] font-bold text-white flex items-center gap-1">
                      <Eye size={12} /> Momento #{idx + 1}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* NOTA DE VOZ REPRODUCTOR DETALLADO (SI EXISTE) */}
        {voiceAudioUrl && (
          <div className="bg-gradient-to-br from-[#1a1510] to-[#121212] border border-amber-500/30 rounded-2xl p-6 shadow-xl relative overflow-hidden">
            <div className="flex items-center gap-4">
              <button
                onClick={togglePlayVoice}
                className="w-14 h-14 rounded-full bg-amber-500 hover:bg-amber-400 text-black flex items-center justify-center font-bold shadow-lg shadow-amber-950/60 transition-transform active:scale-95 shrink-0 cursor-pointer"
              >
                {isPlayingVoice ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" className="ml-1" />}
              </button>

              <div className="flex-1 space-y-1.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-amber-200 uppercase tracking-wider flex items-center gap-2">
                    <Volume2 size={16} />
                    {isChristmas ? 'Lo que quiero decirte antes de terminar el año' : 'Mensaje de Voz Dedicado'}
                  </h3>
                  <span className="text-xs text-zinc-400 font-mono">
                    {formatTime(voiceCurrentTime)} / {formatTime(voiceDuration)}
                  </span>
                </div>
                <p className="text-xs text-zinc-400">
                  {memory.author_name ? `Palabras de ${memory.author_name} para ${memory.recipient_name || 'ti'}` : "Una dedicatoria desde el alma"}
                </p>
                <div 
                  className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden cursor-pointer"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const clickX = e.clientX - rect.left;
                    if (voiceAudioRef.current) {
                      voiceAudioRef.current.currentTime = (clickX / rect.width) * (voiceAudioRef.current.duration || 1);
                    }
                  }}
                >
                  <div 
                    className="bg-amber-500 h-full rounded-full transition-all"
                    style={{ width: `${voiceProgress}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* 3 VALES & PROMESAS INTERACTIVOS (RASCA / REVELA + ÁLBUM VIVO) */}
        {/* ============================================================== */}
        {vouchers.length > 0 && (
          <section
            aria-label="Vales y Promesas"
            className={`rounded-3xl p-6 sm:p-8 border shadow-2xl space-y-5 relative overflow-hidden ${
              isChristmas
                ? 'bg-gradient-to-br from-[#20090d] via-[#120b0c] to-[#140e06] border-amber-500/40'
                : 'bg-gradient-to-br from-[#161012] via-[#111111] to-[#0c0c0c] border-zinc-800'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <h2 className={`text-sm sm:text-base font-black uppercase tracking-wider flex items-center gap-2 ${
                  isChristmas ? 'text-amber-300' : 'text-white'
                }`}>
                  <Gift size={16} className={isChristmas ? 'text-amber-400' : 'text-red-500'} />
                  <span>{isChristmas ? '🎄 Nuestros Vales & Promesas 2027' : '🎟️ Nuestros Vales de Amor'}</span>
                </h2>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Toca cada tarjeta dorada para revelar tu sorpresa. Cuando la cumplan juntos, suban su foto para coleccionarla aquí.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[10px] font-bold text-zinc-300">
                {vouchers.filter((v) => v.completed).length} / {vouchers.length} cumplidos
              </span>
            </div>

            {voucherFeedback && (
              <div className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 text-xs font-bold text-center animate-in fade-in duration-300">
                {voucherFeedback}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {vouchers.map((voucher, idx) => {
                const isUploading = uploadingVoucherId === voucher.id;

                // ESTADO 3: CUMPLIDO CON FOTO RECUERDO (POLAROID ÁLBUM VIVO)
                if (voucher.completed && voucher.photo_url) {
                  return (
                    <div
                      key={voucher.id}
                      className="bg-white text-zinc-900 rounded-2xl p-2.5 pb-4 shadow-2xl flex flex-col justify-between space-y-2.5 relative group transform transition-transform hover:-translate-y-1"
                    >
                      <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-zinc-200 relative">
                        <img
                          src={voucher.photo_url}
                          alt={voucher.title}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-emerald-600/95 text-white text-[9px] font-black uppercase tracking-wider shadow-lg flex items-center gap-1">
                          <Check size={10} /> Cumplido
                        </div>
                      </div>

                      <div className="px-1 space-y-1">
                        <p className="text-xs font-bold text-zinc-900 leading-snug">
                          {voucher.icon} {voucher.title}
                        </p>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[10px] text-zinc-500 font-mono">
                            {voucher.completed_at ? `✓ ${voucher.completed_at}` : '✓ Recuerdo guardado'}
                          </span>
                          {isCreator ? (
                            <label className="text-[10px] font-bold text-red-600 hover:underline cursor-pointer">
                              {isUploading ? 'Subiendo...' : 'Cambiar foto'}
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                disabled={isUploading}
                                onChange={(e) => handleUploadVoucherPhoto(voucher.id, e)}
                              />
                            </label>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setVoucherFeedback(
                                  '🔒 Por seguridad de su recuerdo, una vez guardada la foto solo quien creó este Loveflix puede cambiarla iniciando sesión con su cuenta.'
                                )
                              }
                              className="text-[10px] font-bold text-zinc-400 hover:text-zinc-600 underline flex items-center gap-0.5 cursor-pointer"
                            >
                              <Lock size={9} /> Cambiar foto
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                }

                // ESTADO 1: CUBIERTO (TOCA / RASCA PARA REVELAR)
                if (!voucher.revealed) {
                  return (
                    <button
                      key={voucher.id}
                      type="button"
                      onClick={() => handleRevealVoucher(voucher.id)}
                      className={`rounded-2xl p-5 min-h-[185px] border-2 border-dashed flex flex-col items-center justify-center text-center space-y-3 transition-all active:scale-95 hover:scale-[1.02] cursor-pointer relative overflow-hidden group ${
                        isChristmas
                          ? 'bg-gradient-to-br from-amber-500/25 via-red-900/60 to-amber-700/20 border-amber-400/70 hover:border-amber-300'
                          : 'bg-gradient-to-br from-red-950/70 via-zinc-900 to-amber-950/30 border-amber-500/50 hover:border-amber-400'
                      }`}
                    >
                      <div className="w-12 h-12 rounded-full bg-amber-400/20 border border-amber-300/60 flex items-center justify-center text-amber-200 shadow-lg group-hover:scale-110 transition-transform">
                        <Sparkles size={22} />
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-300 block">
                          Vale Sorpresa #{idx + 1}
                        </span>
                        <p className="text-xs font-bold text-white">
                          Toca para revelar tu promesa
                        </p>
                      </div>
                    </button>
                  );
                }

                // ESTADO 2: REVELADO (LISTO PARA CUMPLIR Y SUBIR FOTO SIN LOGIN)
                return (
                  <div
                    key={voucher.id}
                    className={`rounded-2xl p-5 min-h-[185px] border flex flex-col justify-between space-y-4 animate-in zoom-in-95 duration-300 ${
                      isChristmas
                        ? 'bg-gradient-to-b from-amber-950/40 to-zinc-950 border-amber-400/50'
                        : 'bg-gradient-to-b from-zinc-900 to-black border-red-500/40'
                    }`}
                  >
                    <div className="space-y-2 text-center">
                      <span className="text-3xl block">{voucher.icon}</span>
                      <span className="text-[9px] font-black uppercase tracking-[0.2em] text-amber-300 block">
                        Vale #{idx + 1} Revelado
                      </span>
                      <p className="text-xs sm:text-sm font-bold text-white leading-snug">
                        {voucher.title}
                      </p>
                    </div>

                    <div className="pt-2">
                      {isPaid ? (
                        <label
                          className={`w-full py-2.5 px-3 rounded-xl font-bold text-[11px] flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md ${
                            isUploading
                              ? 'bg-zinc-800 text-zinc-400 cursor-wait'
                              : isChristmas
                                ? 'bg-amber-400 hover:bg-amber-300 text-black'
                                : 'bg-white hover:bg-zinc-200 text-black'
                          }`}
                        >
                          {isUploading ? (
                            <>
                              <Loader2 size={13} className="animate-spin" />
                              <span>Guardando recuerdo...</span>
                            </>
                          ) : (
                            <>
                              <Camera size={13} />
                              <span>¡Lo cumplimos! Subir foto</span>
                            </>
                          )}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={isUploading}
                            onChange={(e) => handleUploadVoucherPhoto(voucher.id, e)}
                          />
                        </label>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            const el = document.getElementById('checkout-section');
                            if (el) el.scrollIntoView({ behavior: 'smooth' });
                            else setShowUnlockModal(true);
                          }}
                          className="w-full py-2.5 px-3 rounded-xl bg-zinc-800/90 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 font-bold text-[10px] flex items-center justify-center gap-1.5 transition-all"
                        >
                          <Lock size={12} />
                          <span>Activa tu álbum para subir foto</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* LETRA DE LA CANCIÓN */}
        {song?.lyrics && (
          <div className="bg-[#121212] border border-zinc-800 rounded-3xl p-6 sm:p-8 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Music size={16} className="text-red-500" />
                Letra Completa de Nuestra Canción
              </h3>
            </div>
            <div className="text-zinc-300 font-serif leading-relaxed whitespace-pre-line text-sm sm:text-base pt-2">
              {song.lyrics}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* PANEL DE ENTREGA Y DESCARGA POST-COMPRA (SI YA ESTÁ PAGADO)    */}
        {/* ============================================================== */}
        {isPaid && isCreator && (
          <section className="bg-gradient-to-b from-zinc-900 via-zinc-900 to-black border-2 border-emerald-500/40 rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl relative overflow-hidden animate-in fade-in duration-300">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto mb-2 shadow-lg shadow-emerald-950/40">
                <CheckCircle2 size={30} />
              </div>
              <span className="px-3 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-full text-[10px] font-black uppercase tracking-wider">
                ✨ SERIE ACTIVA Y DESBLOQUEADA
              </span>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-white pt-1">
                ¡Tu regalo está listo para sorprender!
              </h2>
              <p className="text-xs sm:text-sm text-zinc-300 max-w-xl mx-auto leading-relaxed">
                Tu mini página web interactiva con fotos, canción completa y nota de voz está disponible de forma permanente. Descarga tu lámina digital en PDF de alta resolución con código QR lista para imprimir o compártela con tu pareja.
              </p>
            </div>

            {/* GRILLA DE ACCIONES PRINCIPALES */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              {/* ACCIÓN 1: DESCARGAR LÁMINA PDF 300 DPI */}
              <div className="p-5 bg-zinc-950/80 border border-zinc-800 rounded-2xl flex flex-col justify-between hover:border-emerald-500/50 transition-all space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-2xl">🖼️</span>
                    <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 rounded text-[9px] font-bold uppercase">
                      300 DPI Alta Fidelidad
                    </span>
                  </div>
                  <h3 className="font-bold text-white text-sm">Lámina en PDF con QR</h3>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    Archivo en formato A4 listo para imprimir en papel fotográfico o cartulina y colocar en un cuadro.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isDownloadingPdf}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-emerald-950 flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  {isDownloadingPdf ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                  <span>{isDownloadingPdf ? "Generando..." : "Descargar Lámina PDF"}</span>
                </button>
              </div>

              {/* ACCIÓN 2: DESCARGAR CANCIÓN MP3 */}
              <div className="p-5 bg-zinc-950/80 border border-zinc-800 rounded-2xl flex flex-col justify-between hover:border-zinc-700 transition-all space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-2xl">🎵</span>
                    <span className="px-2 py-0.5 bg-white/10 text-zinc-300 rounded text-[9px] font-bold uppercase">
                      Audio MP3
                    </span>
                  </div>
                  <h3 className="font-bold text-white text-sm">Canción Completa</h3>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    Descarga el audio MP3 en máxima calidad sin cortes para guardarlo en tu teléfono o computadora.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadMp3}
                  className="w-full py-3 bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
                >
                  <Download size={16} />
                  <span>Descargar Audio MP3</span>
                </button>
              </div>

              {/* ACCIÓN 3: ENVIAR POR WHATSAPP */}
              <div className="p-5 bg-zinc-950/80 border border-zinc-800 rounded-2xl flex flex-col justify-between hover:border-emerald-500/50 transition-all space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-2xl">💌</span>
                    <span className="px-2 py-0.5 bg-emerald-600/30 text-emerald-300 rounded text-[9px] font-bold uppercase">
                      Dedicatoria
                    </span>
                  </div>
                  <h3 className="font-bold text-white text-sm">Compartir con tu Pareja</h3>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    Envíale el enlace privado por WhatsApp con una dedicatoria romántica personalizada lista para abrir.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleShareWhatsApp}
                  className="w-full py-3 bg-[#25D366] hover:bg-[#20ba5a] text-black font-black text-xs uppercase tracking-wider rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
                >
                  <Share2 size={16} />
                  <span>Enviar por WhatsApp</span>
                </button>
              </div>
            </div>

            {/* CONSEJO DE IMPRESIÓN */}
            <div className="bg-zinc-950/60 p-4 rounded-2xl border border-zinc-800/80 text-xs text-zinc-400 flex items-start gap-3">
              <span className="text-base shrink-0">💡</span>
              <p className="leading-relaxed">
                <strong className="text-white">Consejo para enmarcar:</strong> Puedes llevar el archivo PDF que descargas aquí a cualquier papelería o centro de impresión (ej: Office Depot, Lumen o imprenta local). Pide imprimirlo en papel fotográfico o cartulina opalina tamaño carta o A4 para obtener el acabado perfecto.
              </p>
            </div>
          </section>
        )}

        {/* ============================================================== */}
        {/* SECCIÓN DE ELECCIÓN DE PRODUCTO Y CONFIRMACIÓN POST-DEMO       */}
        {/* ============================================================== */}
        {!isPaid && isCreator && (
          <section id="checkout-section" className="bg-[#121212] border border-zinc-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl relative overflow-hidden">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-red-600/20 text-red-500 flex items-center justify-center mx-auto mb-2">
                <Sparkles size={24} />
              </div>
              <h2 className="text-2xl font-serif font-bold text-white">
                {isSongPaidOnly ? "Activa tu Netflix de Amor" : "Crea tu Plantilla Personalizada de Parejas"}
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 max-w-lg mx-auto leading-relaxed">
                {isSongPaidOnly 
                  ? "Como ya desbloqueaste tu canción en MP3, obtén tu plantilla personalizada de Netflix de Amor con QR activo y lámina de alta resolución por solo $199 MXN." 
                  : "Elige el paquete que mejor se adapte a tu regalo. Puedes elegir solo la canción en MP3, la experiencia Netflix de Amor completa con página web interactiva y lámina, o la caja física artesanal de madera."}
              </p>
            </div>

            {/* SI LA CANCIÓN YA FUE PAGADA (PRECIO PREFERENCIAL) */}
            {isSongPaidOnly ? (
              <div className="space-y-4">
                <div className="p-3.5 bg-amber-950/40 border border-amber-500/30 rounded-2xl flex items-center gap-3 text-xs text-amber-200">
                  <span className="text-xl shrink-0">✨</span>
                  <span>
                    <strong>¡Canción desbloqueada!</strong> Tienes un precio preferencial exclusivo de <strong>$199 MXN</strong> para activar la plantilla interactiva completa.
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  {/* OPCIÓN 1: PLANTILLA DIGITAL ($199 MXN) */}
                  <div
                    onClick={() => setSelectedProduct('digital_poster')}
                    className={`p-5 rounded-2xl border cursor-pointer transition-all ${
                      selectedProduct === 'digital_poster' 
                        ? 'bg-red-950/40 border-red-600 ring-2 ring-red-600/50 shadow-xl shadow-red-950/40' 
                        : 'bg-zinc-900/80 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="px-2 py-0.5 bg-red-600 text-white rounded text-[9px] font-black uppercase tracking-wider">
                        ✨ PRECIO PREFERENCIAL
                      </span>
                      {selectedProduct === 'digital_poster' ? (
                        <CheckCircle2 size={18} className="text-red-500" />
                      ) : (
                        <span className="text-xs text-zinc-500">Seleccionar</span>
                      )}
                    </div>
                    <div className="flex items-baseline justify-between">
                      <h4 className="text-base font-bold text-white">Serie Loveflix Digital</h4>
                      <span className="text-base font-black text-red-400">$199 MXN</span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-2 leading-relaxed">
                      Mini página web interactiva con código QR activo + galería de 5 fotos con dedicatoria de voz + lámina digital PDF 300 DPI lista para imprimir.
                    </p>
                  </div>

                  {/* OPCIÓN 2: CAJA MUSICAL MDF (PRÓXIMAMENTE) */}
                  <div
                    onClick={() => setShowBoxComingSoonModal(true)}
                    className="p-5 rounded-2xl border border-zinc-800 bg-zinc-900/50 hover:border-amber-500/30 transition-all cursor-pointer relative overflow-hidden group"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="px-2.5 py-0.5 bg-amber-500/10 text-amber-300 border border-amber-500/30 rounded-full text-[9px] font-black uppercase tracking-wider flex items-center gap-1">
                        <Lock size={10} /> PRÓXIMAMENTE
                      </span>
                      <span className="text-xs text-amber-400/80 font-bold group-hover:underline">Conoce más →</span>
                    </div>
                    <div className="flex items-baseline justify-between">
                      <h4 className="text-base font-bold text-zinc-200">Caja Musical MDF</h4>
                      <span className="text-base font-black text-zinc-500 line-through text-opacity-50">$899 MXN</span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-2 leading-relaxed">
                      Caja artesanal de madera MDF con chip recargable al abrirse + portada a color + QR grabado + envío en México. <span className="text-amber-300/80 font-medium">Edición artesanal de próximo lanzamiento.</span>
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              /* SI NADA ESTÁ PAGADO: LOS 3 PAQUETES COMERCIALES */
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                {/* PAQUETE 1: SOLO CANCIÓN ($249 MXN) */}
                <div
                  onClick={() => setSelectedProduct('solo_cancion')}
                  className={`p-5 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between ${
                    selectedProduct === 'solo_cancion' 
                      ? 'bg-zinc-800/90 border-zinc-400 ring-2 ring-zinc-400/50 shadow-xl' 
                      : 'bg-zinc-900/70 border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-2xl">🎵</span>
                      {selectedProduct === 'solo_cancion' ? (
                        <CheckCircle2 size={18} className="text-zinc-300" />
                      ) : (
                        <span className="text-xs text-zinc-500">Elegir</span>
                      )}
                    </div>
                    <div className="flex items-baseline justify-between">
                      <h4 className="text-base font-bold text-white">Solo Canción</h4>
                      <span className="text-base font-black text-white">$249 MXN</span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-2 leading-relaxed">
                      Canción completa en MP3 de alta fidelidad para descargar y escuchar sin interrupciones. Reproductor digital privado incluido.
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-zinc-800/80 text-[11px] text-zinc-400">
                    Solo archivo de audio MP3
                  </div>
                </div>

                {/* PAQUETE 2: EXPERIENCIA LOVEFLIX DIGITAL ($399 MXN) - DESTACADO */}
                <div
                  onClick={() => setSelectedProduct('digital_poster')}
                  className={`p-5 rounded-2xl border-2 cursor-pointer transition-all flex flex-col justify-between relative ${
                    selectedProduct === 'digital_poster' 
                      ? 'bg-red-950/50 border-red-500 ring-2 ring-red-500/50 shadow-2xl shadow-red-950/60 scale-[1.02]' 
                      : 'bg-gradient-to-b from-red-950/30 to-zinc-900 border-red-900/60 hover:border-red-600'
                  }`}
                >
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 bg-red-600 text-white rounded-full text-[9px] font-black uppercase tracking-wider shadow-md">
                    ⭐ MÁS ELEGIDO (RECOMENDADO)
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-3 mt-1">
                      <span className="text-2xl">🎬</span>
                      {selectedProduct === 'digital_poster' ? (
                        <CheckCircle2 size={18} className="text-red-500" />
                      ) : (
                        <span className="text-xs text-zinc-400 font-bold">Elegir</span>
                      )}
                    </div>
                    <div className="flex items-baseline justify-between">
                      <h4 className="text-base font-bold text-white">Loveflix Digital</h4>
                      <span className="text-base font-black text-red-400">$399 MXN</span>
                    </div>
                    <p className="text-xs text-zinc-300 mt-2 leading-relaxed">
                      Canción MP3 completa + Mini página web interactiva con código QR activo + galería de 5 fotos con dedicatoria + lámina digital PDF 300 DPI lista para imprimir.
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-red-900/40 text-[11px] text-red-300 font-medium">
                    Experiencia interactiva completa
                  </div>
                </div>

                {/* PAQUETE 3: CAJA MUSICAL DE MADERA MDF (PRÓXIMAMENTE) */}
                <div
                  onClick={() => setShowBoxComingSoonModal(true)}
                  className="p-5 rounded-2xl border border-zinc-800 bg-zinc-900/40 hover:border-amber-500/30 transition-all flex flex-col justify-between cursor-pointer relative group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-2xl opacity-75">📦</span>
                      <span className="px-2.5 py-0.5 bg-amber-500/10 text-amber-300 border border-amber-500/30 rounded-full text-[9px] font-black uppercase tracking-wider flex items-center gap-1">
                        <Lock size={10} /> PRÓXIMAMENTE
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between">
                      <h4 className="text-base font-bold text-zinc-200">Caja Musical MDF</h4>
                      <span className="text-base font-black text-zinc-500 line-through text-opacity-50">$899 MXN</span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-2 leading-relaxed">
                      Todo lo digital incluido + Caja artesanal de madera MDF con portada impresa + chip de música recargable al abrirse + QR grabado + envío a México.
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-zinc-800 text-[11px] text-amber-300/80 font-medium flex items-center justify-between">
                    <span>👑 Edición física artesanal</span>
                    <span className="group-hover:underline">Conoce más →</span>
                  </div>
                </div>
              </div>
            )}

            {/* ACCIÓN SI ELIGE SOLO CANCIÓN */}
            {selectedProduct === 'solo_cancion' && (
              <div className="space-y-4 pt-4 border-t border-zinc-800 animate-in fade-in duration-300">
                <div className="bg-zinc-900/60 p-4 rounded-2xl border border-zinc-800 text-xs text-zinc-300 space-y-2">
                  <p className="font-bold text-white flex items-center gap-2">
                    <Music size={16} className="text-zinc-300" />
                    ¿Qué recibirás con Solo Canción?
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-zinc-400 text-[11px]">
                    <li>Archivo de audio MP3 completo en máxima fidelidad sin cortes.</li>
                    <li>Reproductor digital privado para escuchar desde cualquier teléfono o computadora.</li>
                    <li>Descarga permanente para guardar en tu biblioteca.</li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={handleOrderSoloCancion}
                  className="w-full py-4.5 bg-white hover:bg-zinc-200 text-black font-black text-xs uppercase tracking-[0.2em] rounded-2xl shadow-xl flex items-center justify-center gap-2.5 transition-all active:scale-95 cursor-pointer"
                >
                  <Download size={18} />
                  <span>Desbloquear Solo Canción MP3 ($249 MXN)</span>
                </button>
              </div>
            )}

            {/* ACCIÓN SI ELIGE LÁMINA / EXPERIENCIA DIGITAL */}
            {selectedProduct === 'digital_poster' && (
              <div className="space-y-4 pt-4 border-t border-zinc-800 animate-in fade-in duration-300">
                <div className="bg-zinc-900/60 p-4 rounded-2xl border border-zinc-800 text-xs text-zinc-300 space-y-2">
                  <p className="font-bold text-white flex items-center gap-2">
                    <Sparkles size={16} className="text-red-400" />
                    {isSongPaidOnly ? "¿Qué incluye tu Netflix de Amor?" : "¿Qué recibirás con tu Experiencia Netflix de Amor?"}
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-zinc-400 text-[11px]">
                    {!isSongPaidOnly && <li>Canción completa en MP3 de máxima calidad sin límites de reproducción.</li>}
                    <li>Mini página web interactiva con código QR activo.</li>
                    <li>Galería interactiva de 5 fotos con dedicatoria de voz personalizada.</li>
                    <li>Lámina digital en PDF de alta resolución (300 DPI) lista para imprimir.</li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={handleOrderDigitalLoveflix}
                  disabled={isUpdatingOrder}
                  className="w-full py-4.5 bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-500 hover:to-red-700 text-white font-black text-xs uppercase tracking-[0.2em] rounded-2xl shadow-xl shadow-red-950 flex items-center justify-center gap-2.5 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  {isUpdatingOrder ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <Sparkles size={18} />
                  )}
                  <span>
                    {isUpdatingOrder 
                      ? "Procesando..." 
                      : isSongPaidOnly 
                        ? "Activar mi Netflix de Amor ($199 MXN)" 
                        : "Obtener mi Netflix de Amor ($399 MXN)"}
                  </span>
                </button>
              </div>
            )}
          </section>
        )}

        {/* FOOTER */}
        <footer className="text-center pt-8 text-xs text-zinc-600 space-y-2">
          <p className="flex items-center justify-center gap-1.5">
            Creado con amor en <strong className="text-zinc-400">Media Naranja</strong> <Heart size={12} className="text-red-500" fill="currentColor" />
          </p>
          <p className="text-[10px]">
            Inmortalizando historias de amor a través de la música y el arte.
          </p>
        </footer>

      </div>

      {/* LIGHTBOX POP-UP MODAL PARA FOTOS EN TAMAÑO GRANDE */}
      {lightboxIndex !== null && galleryList[lightboxIndex] && (
        <div 
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center p-4 sm:p-8 animate-in fade-in duration-200"
          onClick={() => setLightboxIndex(null)}
        >
          {/* BOTÓN CERRAR */}
          <button
            onClick={() => setLightboxIndex(null)}
            className="absolute top-6 right-6 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors z-50 cursor-pointer"
          >
            <X size={22} />
          </button>

          {/* FLECHA ANTERIOR */}
          {galleryList.length > 1 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIndex((lightboxIndex - 1 + galleryList.length) % galleryList.length);
              }}
              className="absolute left-4 sm:left-8 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center transition-colors z-50 cursor-pointer"
            >
              <ChevronLeft size={26} />
            </button>
          )}

          {/* FOTO EN GRANDE */}
          <div 
            className="max-w-4xl max-h-[85vh] flex flex-col items-center justify-center relative"
            onClick={(e) => e.stopPropagation()}
          >
            <img 
              src={galleryList[lightboxIndex]} 
              alt={`Momento ${lightboxIndex + 1}`} 
              className="max-w-full max-h-[75vh] object-contain rounded-2xl shadow-2xl border border-white/10"
            />
            <div className="mt-4 text-center space-y-1">
              <p className="text-sm font-bold text-white">
                Momento {lightboxIndex + 1} de {galleryList.length}
              </p>
              <p className="text-xs text-zinc-400">
                {memory.names} • Serie Loveflix
              </p>
            </div>
          </div>

          {/* FLECHA SIGUIENTE */}
          {galleryList.length > 1 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIndex((lightboxIndex + 1) % galleryList.length);
              }}
              className="absolute right-4 sm:right-8 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center transition-colors z-50 cursor-pointer"
            >
              <ChevronRight size={26} />
            </button>
          )}
        </div>
      )}

      {/* MODAL DE CONVERSIÓN / DESBLOQUEO / LÍMITE DE 1 MINUTO */}
      {showUnlockModal && (
        <div 
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200"
          onClick={() => setShowUnlockModal(false)}
        >
          <div 
            className="bg-zinc-900 border border-zinc-700/80 rounded-3xl p-6 sm:p-8 max-w-lg w-full text-center space-y-6 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowUnlockModal(false)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white p-2 cursor-pointer"
            >
              <X size={20} />
            </button>

            <div className="w-16 h-16 rounded-full bg-red-600/20 border border-red-500 text-red-500 flex items-center justify-center mx-auto shadow-lg shadow-red-950">
              <Sparkles size={28} />
            </div>

            <div className="space-y-2">
              <h3 className="text-2xl font-serif font-bold text-white">
                ¿Te encantó cómo suena su canción?
              </h3>
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                Has escuchado el adelanto de 1 minuto de tu canción. Tu plantilla personalizada de Netflix de Amor está lista para activarse.
              </p>
            </div>

            {/* OPCIONES DE PRODUCTO */}
            <div className="space-y-3 text-left">
              {isSongPaidOnly ? (
                <>
                  {/* ACTIVAR NETFLIX DE AMOR */}
                  <div 
                    onClick={() => {
                      setShowUnlockModal(false);
                      setSelectedProduct('digital_poster');
                      document.getElementById('checkout-section')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="p-4 bg-gradient-to-r from-red-950/60 to-zinc-900 rounded-2xl border-2 border-red-500 hover:border-red-400 cursor-pointer transition-all hover:scale-[1.01] shadow-lg space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase text-red-400 tracking-wider flex items-center gap-1.5">
                        ✨ Activar mi Netflix de Amor ($199 MXN)
                      </span>
                      <span className="text-sm font-black text-white">$199 MXN</span>
                    </div>
                    <p className="text-[11px] text-zinc-300 leading-snug">
                      Mini web interactiva con código QR activo + galería de 5 fotos con voz + lámina digital PDF 300 DPI lista para imprimir.
                    </p>
                  </div>

                  {/* CAJA MDF (PRÓXIMAMENTE) */}
                  <div 
                    onClick={() => {
                      setShowUnlockModal(false);
                      setShowBoxComingSoonModal(true);
                    }}
                    className="p-3.5 bg-zinc-800/40 rounded-2xl border border-zinc-800 hover:border-amber-500/40 cursor-pointer transition-all space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase text-zinc-300 tracking-wider flex items-center gap-1.5">
                        📦 Caja Musical MDF Física
                      </span>
                      <span className="px-2 py-0.5 bg-amber-500/10 text-amber-300 border border-amber-500/30 rounded-full text-[9px] font-black uppercase tracking-wider flex items-center gap-1">
                        <Lock size={10} /> PRÓXIMAMENTE
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-snug">
                      Caja de madera con chip de música recargable + portada a color + QR grabado + envío a México. (Edición artesanal de próximo lanzamiento).
                    </p>
                  </div>
                </>
              ) : (
                <>
                  {/* LOVEFLIX DIGITAL 399 (RECOMENDADO) */}
                  <div 
                    onClick={() => {
                      setShowUnlockModal(false);
                      setSelectedProduct('digital_poster');
                      document.getElementById('checkout-section')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="p-4 bg-gradient-to-r from-red-950/60 to-zinc-900 rounded-2xl border-2 border-red-500 hover:border-red-400 cursor-pointer transition-all hover:scale-[1.01] shadow-lg space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase text-red-400 tracking-wider flex items-center gap-1.5">
                        ⭐ Loveflix Digital (Recomendado)
                      </span>
                      <span className="text-sm font-black text-white">$399 MXN</span>
                    </div>
                    <p className="text-[11px] text-zinc-300 leading-snug">
                      Canción MP3 completa + Mini página web interactiva con QR activo + Galería de 5 fotos con voz + Lámina PDF 300 DPI.
                    </p>
                  </div>

                  {/* SOLO CANCIÓN 249 (DOWNSELL) */}
                  <div 
                    onClick={() => {
                      setShowUnlockModal(false);
                      setSelectedProduct('solo_cancion');
                      document.getElementById('checkout-section')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="p-3.5 bg-zinc-800/60 rounded-2xl border border-zinc-700 hover:border-zinc-500 cursor-pointer transition-all hover:scale-[1.01] space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase text-zinc-300 tracking-wider flex items-center gap-1.5">
                        🎵 Solo Canción MP3
                      </span>
                      <span className="text-sm font-black text-white">$249 MXN</span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-snug">
                      Canción completa en MP3 de alta fidelidad sin extras digitales ni lámina.
                    </p>
                  </div>

                  {/* CAJA MDF 899 (PRÓXIMAMENTE) */}
                  <div 
                    onClick={() => {
                      setShowUnlockModal(false);
                      setShowBoxComingSoonModal(true);
                    }}
                    className="p-3.5 bg-zinc-800/40 rounded-2xl border border-zinc-800 hover:border-amber-500/40 cursor-pointer transition-all space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase text-zinc-300 tracking-wider flex items-center gap-1.5">
                        📦 Caja Musical MDF Física
                      </span>
                      <span className="px-2 py-0.5 bg-amber-500/10 text-amber-300 border border-amber-500/30 rounded-full text-[9px] font-black uppercase tracking-wider flex items-center gap-1">
                        <Lock size={10} /> PRÓXIMAMENTE
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-snug">
                      Todo lo digital + Caja de madera MDF física con chip musical y grabado especial. (Próximo lanzamiento).
                    </p>
                  </div>
                </>
              )}
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <button
                onClick={() => {
                  if (songAudioRef.current) {
                    songAudioRef.current.currentTime = 0;
                    songAudioRef.current.play().catch(console.error);
                    setIsPlayingSong(true);
                  }
                  setShowUnlockModal(false);
                }}
                className="text-xs text-zinc-400 hover:text-white underline font-medium cursor-pointer"
              >
                🔁 Volver a escuchar la muestra de 1 min
              </button>
            </div>

          </div>
        </div>
      )}

      {/* MODAL INFORMATIVO: CAJA MUSICAL PRÓXIMAMENTE */}
      {showBoxComingSoonModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-black/85 backdrop-blur-md" 
            onClick={() => setShowBoxComingSoonModal(false)}
          />
          <div className="relative z-10 w-full max-w-md bg-[#121212] border border-amber-500/30 rounded-3xl p-6 sm:p-8 text-center space-y-5 shadow-2xl shadow-amber-950/40 animate-in fade-in zoom-in-95 duration-200">
            <button
              onClick={() => setShowBoxComingSoonModal(false)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white p-2 rounded-full hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X size={20} />
            </button>

            <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto shadow-lg shadow-amber-950/30">
              <Gift size={28} />
            </div>

            <div className="space-y-2">
              <span className="px-3 py-1 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full text-[10px] font-black uppercase tracking-wider">
                ✨ Edición Artesanal Limitada
              </span>
              <h3 className="text-xl font-serif font-bold text-white pt-2">
                Caja Musical de Madera MDF
              </h3>
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                Estamos afinando los últimos detalles artesanales para el grabado y el chip de apertura musical recargable de esta edición física especial. Estará disponible muy pronto para entregas en México.
              </p>
            </div>

            <div className="bg-zinc-900/80 p-4 rounded-2xl border border-zinc-800 text-left space-y-2">
              <p className="text-xs font-bold text-white flex items-center gap-1.5">
                <Sparkles size={14} className="text-red-400" />
                ¡Disfruta hoy de tu Serie Loveflix Digital!
              </p>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Puedes activar de inmediato tu mini página web interactiva con fotos, dedicatoria de voz y la lámina PDF en alta resolución (300 DPI) con código QR lista para imprimir y enmarcar cuando quieras.
              </p>
            </div>

            <div className="pt-2 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowBoxComingSoonModal(false);
                  setSelectedProduct('digital_poster');
                  document.getElementById('checkout-section')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="w-full py-4 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-black text-xs uppercase tracking-[0.2em] rounded-2xl shadow-xl shadow-red-950 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95"
              >
                <Sparkles size={16} />
                <span>
                  {isSongPaidOnly 
                    ? "Elegir Serie Loveflix Digital ($199 MXN)" 
                    : "Elegir Serie Loveflix Digital ($399 MXN)"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowBoxComingSoonModal(false)}
                className="text-xs text-zinc-500 hover:text-zinc-300 font-bold uppercase tracking-wider underline cursor-pointer"
              >
                Cerrar y continuar
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
