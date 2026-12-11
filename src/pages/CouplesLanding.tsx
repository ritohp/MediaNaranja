import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Music,
  Heart,
  ArrowRight,
  Sparkles,
  Star,
  CheckCircle2,
  Play,
  Pause,
  BookOpen,
  ChevronDown,
  Gift,
  QrCode,
  Volume2,
  Camera,
  Check,
  ShieldCheck,
} from 'lucide-react';
import SnowCanvas from '../components/SnowCanvas';

const REAL_DEMO_AUDIO_URL =
  'https://hkakmdpqbbsstacpgpqe.supabase.co/storage/v1/object/public/demos/songs/8d8ff69f-08a9-4625-869c-61b66e16b56b_v1_1796178757215.mp3';

export default function CouplesLanding() {
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  // Estado del Mockup Interactivo de iPhone (Sobre + Audio Real + Vale de muestra)
  const [previewOpened, setPreviewOpened] = useState(false);
  const [isPlayingDemo, setIsPlayingDemo] = useState(false);
  const [demoProgress, setDemoProgress] = useState(0);
  const [demoVoucherRevealed, setDemoVoucherRevealed] = useState(false);
  const [audioSrc, setAudioSrc] = useState(REAL_DEMO_AUDIO_URL);
  const demoAudioRef = useRef<HTMLAudioElement | null>(null);

  const handleStart = () => {
    try {
      localStorage.removeItem('mn_draft_song');
    } catch {
      // Algunos WebViews estrictos (TikTok/iOS privado) bloquean localStorage; no impedir la navegación
    }
    navigate('/crear-cancion?category=pareja');
  };

  const handleOpenInteractivePreview = () => {
    setPreviewOpened(true);
    const audio = demoAudioRef.current;
    if (audio) {
      audio
        .play()
        .then(() => setIsPlayingDemo(true))
        .catch(() => setIsPlayingDemo(false));
    }
  };

  const toggleDemoAudio = () => {
    const audio = demoAudioRef.current;
    if (!audio) return;
    if (isPlayingDemo) {
      audio.pause();
      setIsPlayingDemo(false);
    } else {
      if (!previewOpened) setPreviewOpened(true);
      audio
        .play()
        .then(() => setIsPlayingDemo(true))
        .catch(() => setIsPlayingDemo(false));
    }
  };

  return (
    <div className="min-h-screen bg-[#0b0407] text-white font-outfit selection:bg-rose-500/40 relative">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Dancing+Script:wght@700&display=swap');
        .font-script { font-family: 'Dancing Script', cursive; }
        .font-bebas { font-family: 'Bebas Neue', cursive; letter-spacing: 2px; }
        @keyframes bulbGlow {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.45; transform: scale(0.86); }
        }
        .landing-bulb {
          animation: bulbGlow 2.1s ease-in-out infinite;
          will-change: opacity, transform;
        }
        @keyframes sealPulse {
          0%, 100% { transform: scale3d(1,1,1); box-shadow: 0 0 0 0 rgba(251,191,36,0.55); }
          50% { transform: scale3d(1.06,1.06,1); box-shadow: 0 0 0 14px rgba(251,191,36,0); }
        }
        .landing-seal {
          animation: sealPulse 2s ease-in-out infinite;
          will-change: transform;
        }
      `}</style>

      {/* Nieve ligera en Canvas 2D (60 FPS en iPhone y Android) */}
      <SnowCanvas active={true} zIndex={5} />

      {/* AUDIO REAL DE MEDIA NARANJA */}
      <audio
        ref={demoAudioRef}
        src={audioSrc}
        preload="metadata"
        playsInline
        onTimeUpdate={() => {
          const a = demoAudioRef.current;
          if (!a) return;
          const maxDemoSeconds = 90;
          if (a.currentTime >= maxDemoSeconds) {
            a.pause();
            a.currentTime = 0;
            setIsPlayingDemo(false);
            setDemoProgress(0);
            return;
          }
          const effectiveDuration = a.duration ? Math.min(a.duration, maxDemoSeconds) : maxDemoSeconds;
          if (effectiveDuration > 0) {
            setDemoProgress(Math.min((a.currentTime / effectiveDuration) * 100, 100));
          }
        }}
        onEnded={() => {
          setIsPlayingDemo(false);
          setDemoProgress(0);
        }}
        onError={() => {
          if (audioSrc !== '/audio/love_song_sample.mp3') {
            setAudioSrc('/audio/love_song_sample.mp3');
          }
        }}
      />

      {/* ============================================================ */}
      {/* HERO CINEMATOGRÁFICO NAVIDEÑO + MOCKUP INTERACTIVO EN VIVO   */}
      {/* ============================================================ */}
      <section
        className="relative pt-14 sm:pt-20 pb-14 sm:pb-24 px-4 sm:px-6 z-10"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 85% 45% at 50% 0%, rgba(245,158,11,0.22), transparent 65%), radial-gradient(circle at 15% 40%, rgba(225,29,72,0.25), transparent 55%), radial-gradient(circle at 85% 70%, rgba(6,95,70,0.2), transparent 55%), linear-gradient(180deg, #22050c 0%, #100509 55%, #0b0407 100%)',
        }}
      >
        {/* Guirnalda de luces navideñas cálidas */}
        <div aria-hidden="true" className="max-w-4xl mx-auto flex items-center justify-around mb-6 sm:mb-8">
          {Array.from({ length: 12 }).map((_, i) => {
            const colors = [
              'bg-amber-300 shadow-[0_0_12px_3px_rgba(252,211,77,0.85)]',
              'bg-red-500 shadow-[0_0_12px_3px_rgba(239,68,68,0.85)]',
              'bg-emerald-400 shadow-[0_0_12px_3px_rgba(52,211,153,0.8)]',
              'bg-yellow-200 shadow-[0_0_12px_3px_rgba(254,240,138,0.9)]',
            ];
            return (
              <div key={i} className="flex flex-col items-center">
                <div className="w-px h-2 bg-amber-900/80" />
                <span
                  className={`w-2 h-3 rounded-full landing-bulb ${colors[i % colors.length]}`}
                  style={{ animationDelay: `${(i % 4) * 0.4}s` }}
                />
              </div>
            );
          })}
        </div>

        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* COLUMNA IZQUIERDA: GANCHO EMOCIONAL + CTA */}
          <div className="lg:col-span-6 space-y-5 sm:space-y-6 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-gradient-to-r from-red-950/90 via-amber-950/70 to-red-950/90 text-amber-200 rounded-full border border-amber-400/50 text-[10px] sm:text-xs font-black uppercase tracking-[0.2em] shadow-lg">
              <span>🎄</span> Especial de Navidad 2026 • Edición Parejas
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-playfair font-bold leading-[1.08] text-white tracking-tight">
              Esta Navidad, regálale{' '}
              <span className="italic font-normal text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-rose-400 to-red-500">
                su propia canción y su Netflix de Amor.
              </span>
            </h1>

            <p className="text-sm sm:text-base lg:text-lg text-zinc-300 leading-relaxed max-w-xl mx-auto lg:mx-0">
              Imagina su cara al escanear tu lámina navideña, abrir un{' '}
              <strong className="text-amber-200">sobre con sello de cera</strong>, escuchar una{' '}
              <strong className="text-white">canción inédita cantando cómo se conocieron</strong>, ver sus fotos, oír tu nota de voz y rascar{' '}
              <strong className="text-amber-200">3 vales de promesas para su 2027</strong>.
            </p>

            {/* VISUAL DEL REGALO FÍSICO + EXPERIENCIA EN EL CELULAR */}
            <div className="max-w-xs sm:max-w-md mx-auto lg:mx-0">
              <div className="relative rounded-3xl overflow-hidden border-2 border-amber-400/50 shadow-[0_22px_55px_-12px_rgba(245,158,11,0.35)] bg-zinc-950">
                <img
                  src="/loveflix-navidad-hero.jpg"
                  alt="Lámina navideña Loveflix enmarcada y experiencia interactiva en el celular al escanear el código QR"
                  className="w-full h-auto max-h-[290px] sm:max-h-[420px] object-cover object-center"
                  loading="eager"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-4 py-2.5 text-left">
                  <p className="text-[11px] sm:text-xs font-bold text-amber-200 drop-shadow">
                    ✨ Lámina PDF lista para imprimir + experiencia Loveflix en su celular
                  </p>
                </div>
              </div>
            </div>

            {/* CTA PRINCIPAL */}
            <div className="space-y-3 pt-1">
              <button
                onClick={handleStart}
                data-track="CTA Hero: Crear canción gratis"
                className="w-full sm:w-auto px-8 sm:px-10 py-4.5 sm:py-5 bg-gradient-to-r from-amber-400 via-rose-500 to-red-600 text-white rounded-2xl font-black text-sm sm:text-base uppercase tracking-[0.14em] shadow-[0_18px_45px_-10px_rgba(225,29,72,0.7)] hover:brightness-110 transition-all flex items-center justify-center gap-3 mx-auto lg:mx-0 active:scale-95 cursor-pointer"
              >
                <Sparkles size={19} />
                <span>Crear nuestra canción gratis</span>
                <ArrowRight size={19} />
              </button>

              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-1.5 text-[11px] font-semibold text-zinc-400">
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 size={14} /> Escúchala gratis antes de pagar
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-amber-400" /> Listo en 3 minutos (sin envíos)
                </span>
              </div>
            </div>

            {/* MINI REPRODUCTOR DE EJEMPLO REAL */}
            <div className="pt-2 max-w-md mx-auto lg:mx-0">
              <div className="bg-zinc-900/90 border border-amber-400/30 rounded-2xl p-3.5 flex items-center gap-3.5 shadow-xl">
                <button
                  type="button"
                  onClick={toggleDemoAudio}
                  data-track="Play Demo Real /parejas"
                  className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 transition-all active:scale-95 cursor-pointer ${
                    isPlayingDemo
                      ? 'bg-amber-400 text-red-950 shadow-lg shadow-amber-500/30'
                      : 'bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-900/50'
                  }`}
                  aria-label={isPlayingDemo ? 'Pausar canción real' : 'Escuchar canción real'}
                >
                  {isPlayingDemo ? <Pause size={20} fill="currentColor" /> : <Play size={20} className="ml-0.5" fill="currentColor" />}
                </button>
                <div className="flex-1 text-left min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs sm:text-sm font-bold text-white truncate">
                      🎵 "Desde el Año 2013" (Ejemplo Real)
                    </p>
                    <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 shrink-0">
                      Real
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                    {isPlayingDemo ? 'Escuchando canción creada en Media Naranja...' : 'Toca Play para escuchar la calidad de estudio'}
                  </p>
                  <div className="w-full h-1 bg-zinc-800 rounded-full overflow-hidden mt-2">
                    <div
                      className="h-full bg-gradient-to-r from-amber-400 to-rose-500 transition-all duration-200"
                      style={{ width: `${demoProgress}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* COLUMNA DERECHA: MOCKUP INTERACTIVO DE IPHONE EN VIVO */}
          <div className="lg:col-span-6 flex flex-col items-center">
            <div className="mb-3 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-amber-200">
              <span>👇</span>
              <span>
                {previewOpened
                  ? '¡Así se verá en el celular de tu pareja!'
                  : 'PRUÉBALO AQUÍ: Toca el sello de cera para abrir'}
              </span>
            </div>

            {/* MARCO DE IPHONE */}
            <div className="w-full max-w-[330px] sm:max-w-[355px] rounded-[2.8rem] p-2.5 bg-gradient-to-b from-zinc-700 via-zinc-900 to-zinc-800 shadow-[0_30px_90px_-15px_rgba(245,158,11,0.35)] border border-amber-400/40 relative">
              {/* Notch superior */}
              <div className="w-24 h-5 bg-black rounded-full mx-auto mb-1.5 flex items-center justify-center">
                <div className="w-10 h-1 rounded-full bg-zinc-800" />
              </div>

              {/* PANTALLA INTERACTIVA DEL TELÉFONO */}
              <div className="rounded-[2.2rem] overflow-hidden bg-[#0a0407] border border-zinc-800 relative min-h-[530px] flex flex-col">
                {!previewOpened ? (
                  /* ESTADO 1: SOBRE NAVIDEÑO CON SELLO DE CERA */
                  <button
                    type="button"
                    onClick={handleOpenInteractivePreview}
                    className="flex-1 w-full p-6 flex flex-col items-center justify-center text-center space-y-5 cursor-pointer group"
                    style={{
                      background:
                        'radial-gradient(circle at 50% 25%, rgba(217,119,6,0.28), transparent 60%), linear-gradient(180deg, #3a0811 0%, #170408 65%, #090305 100%)',
                    }}
                  >
                    <div className="space-y-1">
                      <span className="text-[#E50914] text-2xl font-bebas block">LOVEFLIX</span>
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[9px] font-black uppercase tracking-[0.2em]">
                        🎄 Especial de Navidad 2026
                      </span>
                    </div>

                    <div className="w-full rounded-2xl p-5 bg-gradient-to-br from-[#6b0f1a] via-[#4a0811] to-[#260408] border border-amber-400/60 shadow-2xl space-y-4">
                      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-300">
                        🎁 Tienes un regalo de Navidad
                      </p>
                      <div>
                        <p className="text-[10px] text-white/70">Para:</p>
                        <p className="text-3xl font-script text-white">Sofía & Andrés</p>
                        <p className="text-[10px] text-white/75 mt-0.5">Con todo mi amor ❤️</p>
                      </div>

                      <div className="flex justify-center pt-1">
                        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 border-4 border-amber-200/80 text-red-950 flex flex-col items-center justify-center shadow-xl landing-seal group-hover:scale-110 transition-transform">
                          <Heart size={22} fill="currentColor" />
                          <span className="text-[7px] font-black uppercase tracking-widest mt-0.5">Abrir</span>
                        </div>
                      </div>

                      <p className="text-[10px] text-amber-100/90 flex items-center justify-center gap-1">
                        <Volume2 size={12} className="text-amber-300" />
                        <span>Toca el sello y escucha la canción</span>
                      </p>
                    </div>
                  </button>
                ) : (
                  /* ESTADO 2: MINI WEB LOVEFLIX DE NAVIDAD ABIERTA + VALE INTERACTIVO */
                  <div className="flex-1 flex flex-col bg-gradient-to-b from-[#1e060b] to-[#080507] animate-in fade-in duration-300">
                    {/* Póster compacto */}
                    <div className="relative h-64 w-full overflow-hidden">
                      <img
                        src="/pareja-joven.png"
                        alt="Vista previa Loveflix"
                        className="w-full h-full object-cover object-center"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#120508] via-black/45 to-black/50" />

                      <div className="absolute top-3 inset-x-4 flex items-center justify-between">
                        <span className="text-[#E50914] text-xl font-bebas">LOVEFLIX</span>
                        <button
                          type="button"
                          onClick={() => setPreviewOpened(false)}
                          className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-black/60 border border-white/20 text-zinc-300 hover:text-white"
                        >
                          Ver sobre ↺
                        </button>
                      </div>

                      <div className="absolute inset-x-4 bottom-3 space-y-1.5 text-left">
                        <span className="inline-block text-[9px] font-black uppercase tracking-[0.2em] text-amber-300">
                          🎄 ESPECIAL DE NAVIDAD • 2026
                        </span>
                        <h3 className="text-3xl font-script text-white leading-none">
                          Sofía & Andrés
                        </h3>
                        <p className="text-[10px] text-zinc-200 line-clamp-2 leading-snug">
                          "Corría el año 2013 y cruzaba la calle... desde ese instante supe que eras mi hogar."
                        </p>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={toggleDemoAudio}
                            className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-300 to-amber-400 text-red-950 font-black text-[10px] uppercase tracking-wider flex items-center gap-1.5 shadow-md cursor-pointer"
                          >
                            {isPlayingDemo ? <Pause size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" />}
                            <span>{isPlayingDemo ? 'Pausar' : 'Reproducir'}</span>
                          </button>
                          <span className="px-2.5 py-1.5 rounded-lg bg-black/60 border border-amber-400/40 text-amber-200 text-[10px] font-bold">
                            🎙️ Nota de Voz
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Vale interactivo real dentro del mockup */}
                    <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1">
                            <Gift size={12} /> Vales & Promesas 2027
                          </span>
                          <span className="text-[9px] text-zinc-400">Interactivo</span>
                        </div>

                        {!demoVoucherRevealed ? (
                          <button
                            type="button"
                            onClick={() => setDemoVoucherRevealed(true)}
                            className="w-full p-4 rounded-2xl border-2 border-dashed border-amber-400/70 bg-gradient-to-br from-amber-500/20 via-red-900/50 to-amber-700/20 text-center space-y-1.5 hover:brightness-110 transition-all active:scale-95 cursor-pointer"
                          >
                            <Sparkles size={18} className="text-amber-300 mx-auto" />
                            <p className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                              Vale Sorpresa #1
                            </p>
                            <p className="text-xs font-bold text-white">
                              ✨ Toca aquí para revelar tu promesa
                            </p>
                          </button>
                        ) : (
                          <div className="p-3.5 rounded-2xl bg-gradient-to-b from-amber-950/60 to-zinc-950 border border-amber-400/60 text-center space-y-2 animate-in zoom-in-95 duration-300">
                            <span className="text-2xl block">🍷</span>
                            <p className="text-xs font-bold text-white leading-snug">
                              Vale por una cena romántica inolvidable
                            </p>
                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-400 text-red-950 text-[10px] font-black">
                              <Camera size={11} /> ¡Lo cumplimos! Subir foto recuerdo
                            </div>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={handleStart}
                        className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-[11px] uppercase tracking-wider transition-all cursor-pointer"
                      >
                        Quiero hacer el nuestro ahora →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* QUÉ INCLUYE EL PAQUETE LOVEFLIX NAVIDAD (VALOR PERCIBIDO)    */}
      {/* ============================================================ */}
      <section className="py-16 sm:py-24 px-4 sm:px-6 bg-[#12070b] border-y border-white/10 relative z-10">
        <div className="max-w-5xl mx-auto space-y-12">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <span className="text-amber-400 text-xs font-black uppercase tracking-[0.25em]">
              Mucho más que una canción
            </span>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-playfair font-bold text-white">
              Un regalo completo que{' '}
              <span className="italic text-amber-300">se guarda para siempre</span>
            </h2>
            <p className="text-zinc-400 text-sm sm:text-base">
              Todo viene listo para sorprender el 24 de diciembre — ya sea enviándole el enlace o imprimiendo tu lámina con código QR para ponerla en un marco.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: <Music size={24} className="text-rose-400" />,
                tag: '2 Versiones',
                title: 'Canción Inédita MP3',
                desc: 'Letra 100% original con sus nombres, apodos y cómo se conocieron. Calidad de estudio lista para descargar.',
              },
              {
                icon: <Heart size={24} className="text-amber-300" fill="currentColor" />,
                tag: 'Con Sello de Cera',
                title: 'Mini Web Loveflix Navidad',
                desc: 'Sobre interactivo que al abrirlo dispara su canción, nieve cayendo, galería de 5 fotos y tu nota de voz.',
              },
              {
                icon: <Gift size={24} className="text-emerald-400" />,
                tag: 'Álbum Vivo 2027',
                title: '3 Vales Interactivos',
                desc: 'Tu pareja los toca para revelar tus promesas y, cuando las cumplan juntos, suben su foto para sellarlos como ✓ Cumplido.',
              },
              {
                icon: <QrCode size={24} className="text-amber-400" />,
                tag: '300 DPI Lista',
                title: 'Lámina PDF con Código QR',
                desc: 'Descarga inmediata en alta resolución para imprimir en cualquier papelería, enmarcar y entregar bajo el árbol.',
              },
            ].map((item, i) => (
              <div
                key={i}
                className="p-6 rounded-3xl bg-zinc-900/80 border border-white/10 hover:border-amber-400/40 transition-all space-y-4 flex flex-col"
              >
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                    {item.icon}
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white/5 text-[10px] font-bold text-amber-200 uppercase tracking-wider">
                    {item.tag}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-white">{item.title}</h3>
                <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed flex-1">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>

          {/* GALERÍA VISUAL: ASÍ SE VE TU LÁMINA IMPRESA Y ENMARCADA PARA ENTREGAR */}
          <div className="pt-8 space-y-6">
            <div className="text-center space-y-2 max-w-2xl mx-auto">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-300 text-[10px] font-black uppercase tracking-[0.2em]">
                🖼️ De tu pantalla al árbol de Navidad
              </span>
              <h3 className="text-2xl sm:text-3xl font-playfair font-bold text-white">
                Descarga el PDF en alta definición, imprímelo y{' '}
                <span className="italic text-amber-300">entrégaselo en un marco</span>
              </h3>
              <p className="text-xs sm:text-sm text-zinc-400">
                Solo escanea el código QR de la esquina inferior con cualquier celular y la magia cobra vida al instante.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Foto 1: Cuadro impreso */}
              <div className="rounded-3xl overflow-hidden bg-zinc-900 border border-amber-400/30 shadow-2xl group relative">
                <div className="aspect-[4/3] w-full overflow-hidden">
                  <img
                    src="/loveflix-cuadro-impreso.jpg"
                    alt="Cuadro Loveflix impreso y enmarcado con código QR"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                </div>
                <div className="p-5 bg-gradient-to-t from-black via-zinc-950/95 to-zinc-900/90 space-y-1">
                  <p className="text-xs font-black uppercase tracking-wider text-amber-300">
                    1. Tu Lámina PDF 300 DPI Lista para Imprimir
                  </p>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    Tamaño A4 exacto para marco estándar. Incluye su foto principal, 4 recuerdos y el código QR activo que abre su serie.
                  </p>
                </div>
              </div>

              {/* Foto 2: Pareja entregando el regalo */}
              <div className="rounded-3xl overflow-hidden bg-zinc-900 border border-amber-400/30 shadow-2xl group relative">
                <div className="aspect-[4/3] w-full overflow-hidden">
                  <img
                    src="/loveflix-entrega-pareja.jpg"
                    alt="Pareja entregando su cuadro personalizado Loveflix en Navidad"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                </div>
                <div className="p-5 bg-gradient-to-t from-black via-zinc-950/95 to-zinc-900/90 space-y-1">
                  <p className="text-xs font-black uppercase tracking-wider text-rose-400">
                    2. El Momento que Jamás Va a Olvidar
                  </p>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    Un regalo físico que decora su cuarto y que, cada vez que escanean el QR, reproduce su canción y guarda las fotos de sus vales cumplidos.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* CÓMO FUNCIONA EN 3 PASOS + PRECIOS CLAROS SIN RIESGO         */}
      {/* ============================================================ */}
      <section className="py-16 sm:py-24 px-4 sm:px-6 bg-[#FFFBF7] text-[#1A1A1A] relative z-10">
        <div className="max-w-5xl mx-auto space-y-16">
          <div className="text-center space-y-3">
            <h2 className="text-3xl sm:text-4xl font-playfair font-bold">
              La magia ocurre en <span className="italic text-rose-600">3 minutos</span>
            </h2>
            <p className="text-gray-500 text-sm sm:text-base max-w-xl mx-auto">
              Sin envíos lentos ni complicaciones. Creas tu canción, la escuchas gratis y solo pagas si te enamora.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                num: '1',
                icon: <Heart size={26} fill="currentColor" />,
                title: 'Cuéntanos su historia',
                desc: 'Naranjín te hace 3 preguntas rápidas sobre cómo se conocieron y sus momentos favoritos.',
              },
              {
                num: '2',
                icon: <BookOpen size={26} />,
                title: 'Escucha tu demo gratis',
                desc: 'Aprobada la letra, generamos 2 versiones profesionales para que elijas la que te ponga la piel chinita.',
              },
              {
                num: '3',
                icon: <Sparkles size={26} />,
                title: 'Arma tu Loveflix y sorprende',
                desc: 'Sube 5 fotos, graba tu nota de voz, elige 3 vales y descarga tu lámina PDF con código QR al instante.',
              },
            ].map((step) => (
              <div
                key={step.num}
                className="bg-white p-7 rounded-3xl border border-rose-100 shadow-lg shadow-rose-100/40 text-center space-y-3"
              >
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 text-white flex items-center justify-center mx-auto shadow-md relative">
                  <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#1A1A1A] text-white text-[11px] font-black flex items-center justify-center">
                    {step.num}
                  </span>
                  {step.icon}
                </div>
                <h3 className="text-lg font-bold">{step.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>

          {/* COMPARATIVA DE PAQUETES */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {/* Paquete Estrella: Loveflix Navidad */}
            <div className="p-7 sm:p-8 rounded-3xl bg-gradient-to-br from-[#23060c] via-[#12070b] to-black text-white border-2 border-amber-400 shadow-2xl relative overflow-hidden space-y-5">
              <div className="flex items-center justify-between gap-2">
                <span className="px-3 py-1 bg-amber-400 text-red-950 rounded-full text-[10px] font-black uppercase tracking-wider">
                  ⭐ Más Elegido en Navidad
                </span>
                <div className="text-right">
                  <span className="text-2xl sm:text-3xl font-black text-amber-300">$399</span>
                  <span className="text-xs text-zinc-400 ml-1">MXN</span>
                </div>
              </div>
              <div>
                <h3 className="text-xl sm:text-2xl font-serif font-bold">
                  Experiencia Loveflix Navidad
                </h3>
                <p className="text-xs text-zinc-400 mt-1">Pago único • Entrega digital inmediata</p>
              </div>
              <ul className="space-y-2.5 text-xs sm:text-sm text-zinc-200">
                {[
                  'Canción completa MP3 de alta fidelidad (sin marca de agua)',
                  'Mini web Loveflix con sobre de sello de cera y nieve navideña',
                  'Galería interactiva de 5 fotos + tu nota de voz grabada',
                  '3 Vales interactivos con álbum vivo de recuerdos cumplidos',
                  'Lámina digital PDF (300 DPI) con código QR lista para enmarcar',
                ].map((feat, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <Check size={16} className="text-amber-400 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
              <button
                onClick={handleStart}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-400 via-rose-500 to-red-600 text-white font-black text-xs sm:text-sm uppercase tracking-wider shadow-xl hover:brightness-110 transition-all cursor-pointer"
              >
                Probar gratis ahora →
              </button>
            </div>

            {/* Paquete 2: Solo Canción */}
            <div className="p-7 sm:p-8 rounded-3xl bg-white border-2 border-gray-200 shadow-lg flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-3 py-1 bg-gray-100 text-gray-600 rounded-full text-[10px] font-black uppercase tracking-wider">
                    🎵 Opción Esencial
                  </span>
                  <div className="text-right">
                    <span className="text-2xl sm:text-3xl font-black text-[#1A1A1A]">$249</span>
                    <span className="text-xs text-gray-400 ml-1">MXN</span>
                  </div>
                </div>
                <div>
                  <h3 className="text-xl sm:text-2xl font-serif font-bold text-[#1A1A1A]">
                    Solo Canción MP3
                  </h3>
                  <p className="text-xs text-gray-500 mt-1">Pago único • Puedes agregar Loveflix después por $199</p>
                </div>
                <ul className="space-y-2.5 text-xs sm:text-sm text-gray-600">
                  {[
                    'Canción personalizada completa en MP3 de estudio',
                    'Reproductor digital privado con enlace para compartir',
                    '2 versiones musicales para elegir tu favorita',
                  ].map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                onClick={handleStart}
                className="w-full py-4 rounded-2xl bg-[#1A1A1A] hover:bg-gray-800 text-white font-bold text-xs sm:text-sm uppercase tracking-wider transition-all cursor-pointer"
              >
                Crear mi canción gratis
              </button>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 text-xs text-gray-500 font-medium">
            <ShieldCheck size={16} className="text-emerald-600" />
            <span>Pagos cifrados con Stripe • Tus historias y fotos son 100% privadas</span>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* TESTIMONIOS REALES                                           */}
      {/* ============================================================ */}
      <section className="py-16 sm:py-24 px-4 sm:px-6 bg-rose-50/60 text-[#1A1A1A] border-t border-rose-100 relative z-10">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-playfair font-bold mb-3">
              Historias que <span className="italic text-rose-600">hacen llorar</span>
            </h2>
            <p className="text-gray-500 text-sm sm:text-base">
              Parejas reales que ya inmortalizaron su historia con Media Naranja.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                name: 'Sofía & Andrés',
                text: 'Imprimí la lámina en un marco negro y la puse bajo el árbol. Cuando escaneó el QR, abrió el sobre y empezó a sonar nuestra canción con nuestros nombres... no paraba de llorar.',
                initial: 'S',
              },
              {
                name: 'Carlos M.',
                text: 'Quería sorprenderla diferente este año. Los 3 vales le encantaron y ya subimos la primera foto de nuestra cena romántica. Se siente como un regalo de mil pesos.',
                initial: 'C',
              },
              {
                name: 'Valentina P.',
                text: 'Pensé que sonaría robótico, pero la voz y la música suenan nivel Spotify. Lo mejor fue poder escucharla gratis antes de decidir comprar.',
                initial: 'V',
              },
            ].map((review, i) => (
              <div
                key={i}
                className="bg-white p-7 rounded-3xl shadow-lg shadow-rose-100/50 border border-rose-100 space-y-4"
              >
                <div className="flex gap-1 text-amber-400">
                  {[...Array(5)].map((_, idx) => (
                    <Star key={idx} size={15} fill="currentColor" />
                  ))}
                </div>
                <p className="text-gray-600 italic text-sm leading-relaxed">"{review.text}"</p>
                <div className="flex items-center gap-3 pt-1">
                  <div className="w-9 h-9 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center font-bold font-playfair">
                    {review.initial}
                  </div>
                  <p className="font-bold text-[#1A1A1A] text-sm">{review.name}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* FAQ                                                          */}
      {/* ============================================================ */}
      <section className="py-16 sm:py-24 px-4 sm:px-6 bg-white text-[#1A1A1A] relative z-10">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-playfair font-bold">
              Preguntas <span className="italic text-rose-600">Frecuentes</span>
            </h2>
          </div>

          <div className="space-y-3">
            {[
              {
                q: '¿Tengo que pagar antes de escuchar mi canción?',
                a: '¡Para nada! Crear la letra y escuchar tu muestra de canción es gratis. Solo pagas al final si te enamora y quieres desbloquear la canción completa y tu Loveflix navideño.',
              },
              {
                q: '¿Cómo entrego la lámina PDF si es un regalo físico para Navidad?',
                a: 'Al desbloquear tu Loveflix descargas al instante el archivo PDF en alta resolución (300 DPI) con el código QR activo. Solo lo imprimes en cualquier papelería en papel opalina o fotográfico, lo pones en un marco y listo.',
              },
              {
                q: '¿Mi pareja necesita descargar una app o crear cuenta para ver el regalo?',
                a: 'No. Solo apunta la cámara de su iPhone o Android al código QR (o toca el enlace que le envíes por WhatsApp), toca el sello de cera del sobre y vive toda la experiencia directo en su navegador.',
              },
              {
                q: '¿Cuánto tiempo tarda en estar todo listo?',
                a: 'Menos de 5 minutos en total: 2 minutos contando su historia, 1 minuto generando la música y 2 minutos subiendo tus 5 fotos y eligiendo los 3 vales.',
              },
            ].map((faq, i) => (
              <div key={i} className="border border-gray-200 rounded-2xl overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full px-6 py-4.5 text-left font-bold text-sm sm:text-base text-[#1A1A1A] flex items-center justify-between gap-3 hover:bg-rose-50/40 transition-colors cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`shrink-0 transition-transform ${openFaq === i ? 'rotate-180 text-rose-500' : 'text-gray-400'}`}
                    size={18}
                  />
                </button>
                {openFaq === i && (
                  <div className="px-6 pb-5 text-sm text-gray-600 leading-relaxed border-t border-gray-100 pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="text-center pt-12">
            <button
              onClick={handleStart}
              className="w-full sm:w-auto px-10 py-5 bg-gradient-to-r from-rose-500 via-red-600 to-amber-500 text-white rounded-2xl font-black text-sm uppercase tracking-[0.16em] shadow-2xl shadow-rose-500/30 hover:brightness-110 transition-all inline-flex items-center justify-center gap-3 cursor-pointer"
            >
              <Sparkles size={18} />
              <span>Empezar nuestra canción navideña gratis</span>
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </section>
      {/* BARRA FLOTANTE INFERIOR EN MÓVIL (CTR TIKTOK / META ADS) */}
      <div className="fixed bottom-0 inset-x-0 z-40 sm:hidden bg-[#120408]/95 backdrop-blur-lg border-t border-amber-400/30 px-3 py-2.5 flex items-center gap-2 shadow-[0_-10px_30px_rgba(0,0,0,0.75)]">
        <button
          type="button"
          onClick={toggleDemoAudio}
          data-track="Sticky Bar: Escuchar Demo"
          className={`px-3.5 py-3 rounded-xl font-black text-[11px] uppercase flex items-center gap-1.5 shrink-0 border transition active:scale-95 cursor-pointer ${
            isPlayingDemo
              ? 'bg-amber-400 text-red-950 border-amber-300'
              : 'bg-zinc-900 text-amber-200 border-amber-400/40'
          }`}
        >
          {isPlayingDemo ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
          <span>{isPlayingDemo ? 'Pausa' : 'Oír'}</span>
        </button>
        <button
          type="button"
          onClick={handleStart}
          data-track="Sticky Bar: Crear Canción Gratis"
          className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-red-600 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-lg active:scale-95 transition cursor-pointer"
        >
          <Sparkles size={14} />
          <span>Crear Canción Gratis</span>
          <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}
