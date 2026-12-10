import { useNavigate } from 'react-router-dom';
import {
  Music,
  Heart,
  Sparkles,
  ArrowRight,
  Star,
  Users,
  Baby,
  MessageSquare,
  ShieldCheck,
  CheckCircle2,
  Gift,
} from 'lucide-react';

export default function Home() {
  const navigate = useNavigate();

  const otherCategories = [
    {
      badge: 'Tributo a Mamá',
      title: 'Dile que es tu heroína',
      desc: 'Las flores se marchitan, pero una canción con su historia y tu gratitud la acompañará toda la vida.',
      image: '/madre-emocionada.png',
      cta: 'Crear canción para Mamá',
      accent: 'bg-[#FF2D55] hover:bg-[#e12448]',
      badgeStyle: 'bg-pink-50 text-pink-600 border-pink-100',
      icon: Heart,
      onClick: () => {
        localStorage.removeItem('mn_draft_song');
        navigate('/crear-cancion?category=mama');
      },
    },
    {
      badge: 'Homenaje a Papá',
      title: 'Honra su legado y ejemplo',
      desc: 'Una canción emotiva que celebra su esfuerzo, sus consejos y el orgullo que sientes por él.',
      image: '/padre-emocionado.png',
      cta: 'Ver regalo para Papá',
      accent: 'bg-[#1C2A39] hover:bg-[#2A3F54]',
      badgeStyle: 'bg-amber-50 text-amber-700 border-amber-200',
      icon: Gift,
      onClick: () => navigate('/regalo-papa'),
    },
    {
      badge: 'Sueños de Amor',
      title: 'Su primera canción de cuna',
      desc: 'Un arrullo mágico con su nombre, su llegada y el amor infinito que sientes por tu pequeño.',
      image: '/bebe-cuna.png',
      cta: 'Crear canción de cuna',
      accent: 'bg-indigo-500 hover:bg-indigo-600',
      badgeStyle: 'bg-indigo-50 text-indigo-600 border-indigo-100',
      icon: Baby,
      onClick: () => {
        localStorage.removeItem('mn_draft_song');
        navigate('/crear-cancion?category=hijo');
      },
    },
    {
      badge: 'Cómplices de Vida',
      title: 'Hermanos y mejores amigos',
      desc: 'Anécdotas, risas y lealtad incondicional convertidas en un himno único para esa persona especial.',
      image: '/amigos-hermanos.png',
      cta: 'Sorprender a mi cómplice',
      accent: 'bg-emerald-600 hover:bg-emerald-700',
      badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-100',
      icon: Users,
      onClick: () => {
        localStorage.removeItem('mn_draft_song');
        navigate('/crear-cancion?category=amigos');
      },
    },
  ];

  return (
    <div className="min-h-screen bg-[#FFFBF7] text-[#2D2D2D] font-sans selection:bg-[#FF6B00]/20 pb-20">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;800&family=Playfair+Display:ital,wght@0,700;1,700&display=swap');
        .font-outfit { font-family: 'Outfit', sans-serif; }
        .font-playfair { font-family: 'Playfair Display', serif; }
        .bg-brand-gradient { background: linear-gradient(135deg, #FF6B00 0%, #FF2D55 100%); }
        .text-gradient {
          background: linear-gradient(135deg, #FF6B00 0%, #FF2D55 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          color: transparent;
        }
        @keyframes homeTwinkle {
          0%, 100% { opacity: 0.5; transform: scale(0.95); }
          50% { opacity: 1; transform: scale(1.1); }
        }
        .home-bulb { animation: homeTwinkle 2.4s ease-in-out infinite; }
      `}</style>

      {/* --- 1. HERO PRINCIPAL NAVIDEÑO: LOVEFLIX + CANCIÓN PARA PAREJAS --- */}
      <section
        className="relative pt-20 pb-16 sm:pb-24 px-4 sm:px-6 overflow-hidden"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 85% 45% at 50% 0%, rgba(245,158,11,0.22), transparent 65%), radial-gradient(circle at 15% 45%, rgba(225,29,72,0.28), transparent 55%), linear-gradient(180deg, #21050c 0%, #120408 75%, #FFFBF7 100%)',
        }}
      >
        {/* Guirnalda navideña sutil */}
        <div aria-hidden="true" className="max-w-4xl mx-auto flex items-center justify-around mb-6 sm:mb-8">
          {Array.from({ length: 10 }).map((_, i) => {
            const colors = [
              'bg-amber-300 shadow-[0_0_10px_2px_rgba(252,211,77,0.85)]',
              'bg-red-500 shadow-[0_0_10px_2px_rgba(239,68,68,0.85)]',
              'bg-emerald-400 shadow-[0_0_10px_2px_rgba(52,211,153,0.8)]',
              'bg-yellow-200 shadow-[0_0_10px_2px_rgba(254,240,138,0.9)]',
            ];
            return (
              <div key={i} className="flex flex-col items-center">
                <div className="w-px h-2 bg-amber-900/80" />
                <span
                  className={`w-2 h-2.5 rounded-full home-bulb ${colors[i % colors.length]}`}
                  style={{ animationDelay: `${(i % 4) * 0.4}s` }}
                />
              </div>
            );
          })}
        </div>

        <div className="max-w-6xl mx-auto">
          <div className="rounded-[2rem] border-2 border-amber-400/45 bg-gradient-to-br from-[#2a0710]/95 via-[#140509]/95 to-black/95 shadow-[0_30px_80px_-15px_rgba(225,29,72,0.45)] p-6 sm:p-10 lg:p-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              {/* Columna Izquierda */}
              <div className="lg:col-span-7 space-y-5 text-center lg:text-left">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-red-950/90 border border-amber-400/50 text-amber-200 text-[10px] sm:text-xs font-black uppercase tracking-[0.2em]">
                  <span>🎄</span> Especial de Navidad 2026 • Regalo #1 para Parejas
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-playfair font-bold text-white leading-[1.06]">
                  Esta Navidad, hazle llorar de felicidad con su{' '}
                  <span className="italic text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-rose-400 to-red-500">
                    Loveflix + Canción Inédita.
                  </span>
                </h1>

                <p className="text-sm sm:text-base lg:text-lg text-zinc-300 font-outfit leading-relaxed max-w-xl mx-auto lg:mx-0">
                  Convertimos su historia real en una <strong className="text-white">canción profesional de estudio</strong> y su propia mini página web interactiva con{' '}
                  <strong className="text-amber-200">sobre de sello de cera</strong>, sus fotos, tu nota de voz,{' '}
                  <strong className="text-amber-200">3 vales de promesas 2027</strong> y lámina PDF con código QR lista para enmarcar.
                </p>

                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('/parejas')}
                    className="w-full sm:w-auto px-8 sm:px-10 py-4 sm:py-5 bg-gradient-to-r from-amber-400 via-rose-500 to-red-600 hover:brightness-110 text-white rounded-2xl font-outfit font-black text-sm sm:text-base uppercase tracking-[0.14em] shadow-[0_18px_40px_-10px_rgba(225,29,72,0.75)] flex items-center justify-center gap-2.5 active:scale-95 transition-all cursor-pointer"
                  >
                    <Sparkles size={18} />
                    <span>Ver Especial Loveflix</span>
                    <ArrowRight size={18} />
                  </button>

                  <a
                    href="#otras-ocasiones"
                    className="w-full sm:w-auto px-6 py-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-zinc-200 font-outfit font-bold text-xs uppercase tracking-wider text-center transition"
                  >
                    Otras ocasiones ↓
                  </a>
                </div>

                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-1.5 text-[11px] font-semibold text-zinc-400 pt-1">
                  <span className="flex items-center gap-1.5 text-emerald-400">
                    <CheckCircle2 size={14} /> Escúchala gratis antes de pagar
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-amber-400" /> Listo en 3 minutos (sin envíos)
                  </span>
                </div>
              </div>

              {/* Columna Derecha: Visual del Cuadro + Celular + Testimonio */}
              <div className="lg:col-span-5 relative">
                <div
                  onClick={() => navigate('/parejas')}
                  className="relative rounded-3xl overflow-hidden border-2 border-amber-400/45 shadow-2xl cursor-pointer group max-w-sm mx-auto"
                >
                  <img
                    src="/loveflix-navidad-hero.jpg"
                    alt="Lámina navideña Loveflix enmarcada y experiencia interactiva en el celular"
                    className="w-full h-auto max-h-[420px] object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/50 to-transparent px-4 py-3.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-200">
                      🎬 Toca para ver el demo en vivo
                    </span>
                    <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[9px] font-black uppercase shrink-0">
                      LOVEFLIX
                    </span>
                  </div>
                </div>

                <div className="mt-4 max-w-sm mx-auto bg-zinc-900/90 border border-amber-400/25 rounded-2xl p-3.5 flex items-start gap-3">
                  <div className="flex gap-0.5 text-amber-400 shrink-0 pt-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} size={12} fill="currentColor" />
                    ))}
                  </div>
                  <p className="text-xs font-playfair italic text-zinc-200 leading-snug">
                    "Lloró apenas escuchó su nombre en el primer verso. Fue el mejor regalo de nuestra vida."
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* --- 2. OTRAS CATEGORÍAS (SIN REPETIR PAREJAS) --- */}
      <section id="otras-ocasiones" className="py-16 sm:py-24 px-4 sm:px-6 bg-[#FFFBF7]">
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-orange-50 border border-orange-200 text-naranja-600 text-[10px] font-black uppercase tracking-widest">
              🎁 Para Toda la Familia
            </span>
            <h2 className="text-3xl sm:text-5xl font-playfair font-bold text-[#1A1A1A] leading-tight">
              ¿A quién más quieres sorprender{' '}
              <span className="italic text-gradient">con su propia canción?</span>
            </h2>
            <p className="text-sm sm:text-base text-gray-500 font-outfit">
              Además de nuestro Especial Loveflix para parejas, creamos canciones 100% personalizadas para cada persona importante en tu vida.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
            {otherCategories.map((cat) => {
              const Icon = cat.icon;
              return (
                <div
                  key={cat.badge}
                  className="bg-white rounded-[2rem] border border-orange-100/80 shadow-lg hover:shadow-xl transition-all overflow-hidden flex flex-col"
                >
                  <div className="h-56 sm:h-64 w-full overflow-hidden relative">
                    <img
                      src={cat.image}
                      alt={cat.title}
                      loading="lazy"
                      className="w-full h-full object-cover object-center hover:scale-105 transition-transform duration-500"
                    />
                    <span
                      className={`absolute top-4 left-4 px-3 py-1 rounded-full border text-[10px] font-black uppercase tracking-widest shadow-sm ${cat.badgeStyle}`}
                    >
                      {cat.badge}
                    </span>
                  </div>
                  <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <h3 className="text-2xl sm:text-3xl font-playfair font-bold text-[#1A1A1A]">
                        {cat.title}
                      </h3>
                      <p className="text-sm text-gray-500 font-outfit leading-relaxed">
                        {cat.desc}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={cat.onClick}
                      className={`w-full py-3.5 px-5 ${cat.accent} text-white rounded-xl font-outfit font-black text-xs uppercase tracking-[0.16em] shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95`}
                    >
                      <Icon size={16} />
                      <span>{cat.cta}</span>
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* --- 3. CÓMO FUNCIONA (ACTUALIZADO Y HONDO) --- */}
      <section className="py-16 sm:py-24 px-4 sm:px-6 bg-white border-y border-orange-100/70">
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <h2 className="text-3xl sm:text-5xl font-playfair font-bold text-[#1A1A1A] leading-tight">
              Así de fácil nace tu canción en{' '}
              <span className="text-naranja-500 italic">Media Naranja</span>
            </h2>
            <p className="text-sm sm:text-base text-gray-500 font-outfit">
              En menos de 3 minutos tendrás tu canción personalizada lista para escuchar.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            <div className="p-7 rounded-3xl bg-[#FFFBF7] border border-orange-100 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-orange-100 flex items-center justify-center text-orange-600">
                <MessageSquare size={22} />
              </div>
              <h3 className="text-xl font-playfair font-bold text-[#1A1A1A]">
                1. Cuéntanos su historia
              </h3>
              <p className="text-sm text-gray-600 font-outfit leading-relaxed">
                Nuestro compositor Naranjín te hace preguntas personalizadas sobre sus anécdotas, apodos y recuerdos para escribir una letra 100% real.
              </p>
            </div>

            <div className="p-7 rounded-3xl bg-[#FFFBF7] border border-pink-100 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-pink-100 flex items-center justify-center text-pink-600">
                <Music size={22} />
              </div>
              <h3 className="text-xl font-playfair font-bold text-[#1A1A1A]">
                2. Recibes 2 versiones gratis
              </h3>
              <p className="text-sm text-gray-600 font-outfit leading-relaxed">
                Producimos 2 versiones musicales de estudio en el género que elijas y escuchas tu adelanto de 90 segundos completamente gratis.
              </p>
            </div>

            <div className="p-7 rounded-3xl bg-[#FFFBF7] border border-emerald-100 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 flex items-center justify-center text-emerald-600">
                <ShieldCheck size={22} />
              </div>
              <h3 className="text-xl font-playfair font-bold text-[#1A1A1A]">
                3. Desbloqueas solo si te emociona
              </h3>
              <p className="text-sm text-gray-600 font-outfit leading-relaxed">
                Sin suscripciones ni letras chiquitas. Si te encanta, eliges descargar el MP3 completo o armar su experiencia Loveflix con lámina PDF y código QR.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* --- 4. CTA FINAL NAVIDEÑO --- */}
      <section className="py-20 sm:py-28 px-4 sm:px-6 text-center bg-gradient-to-b from-[#FFFBF7] to-rose-50/60">
        <div className="max-w-3xl mx-auto space-y-6">
          <span className="text-xs font-black uppercase tracking-[0.25em] text-rose-600">
            🎄 Temporada Navideña 2026
          </span>
          <h2 className="text-4xl sm:text-6xl font-playfair italic font-bold leading-[1.08] text-[#1A1A1A]">
            Tu historia convertida en{' '}
            <span className="text-gradient">el mejor regalo.</span>
          </h2>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/parejas')}
              className="w-full sm:w-auto px-9 py-4.5 bg-gradient-to-r from-amber-500 via-rose-500 to-red-600 text-white rounded-2xl font-outfit font-black text-xs sm:text-sm uppercase tracking-[0.18em] shadow-xl hover:brightness-110 transition-all flex items-center justify-center gap-2.5 cursor-pointer active:scale-95"
            >
              <span>🎄 Regalo de Pareja (Loveflix)</span>
              <ArrowRight size={18} />
            </button>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem('mn_draft_song');
                navigate('/crear-cancion');
              }}
              className="w-full sm:w-auto px-8 py-4.5 bg-white border-2 border-orange-200 hover:border-naranja-400 text-naranja-600 rounded-2xl font-outfit font-black text-xs sm:text-sm uppercase tracking-[0.16em] shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
            >
              <span>🎵 Crear Otra Canción Gratis</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
