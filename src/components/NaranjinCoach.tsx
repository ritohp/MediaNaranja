import React from 'react';

interface NaranjinCoachProps {
  tip: string;
  label?: string;
}

/**
 * Coach inline de Naranjín con globito de consejo.
 * Diseñado Mobile-First: se integra en el flujo del formulario sin flotar ni tapar el teclado.
 */
export default function NaranjinCoach({ tip, label = 'Consejo de Naranjín' }: NaranjinCoachProps) {
  return (
    <div className="flex items-start gap-3 bg-gradient-to-r from-amber-50/90 via-naranja-50/70 to-rose-50/60 border border-naranja-200/70 rounded-2xl p-3 sm:p-3.5 shadow-xs">
      <style>{`
        @keyframes coachBob {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-3px) rotate(-2deg); }
        }
        .naranjin-bob {
          animation: coachBob 3.2s ease-in-out infinite;
          will-change: transform;
        }
      `}</style>
      <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white border-2 border-naranja-200 shadow-sm flex items-center justify-center shrink-0 overflow-hidden p-0.5 naranjin-bob">
        <img
          src="/mascota.png"
          alt="Naranjín"
          className="w-full h-full object-contain"
        />
      </div>
      <div className="flex-1 min-w-0">
        <span className="text-[10px] font-black uppercase tracking-wider text-naranja-600 block mb-0.5">
          💡 {label}
        </span>
        <p className="text-xs sm:text-[13px] text-blush-900/90 leading-snug font-medium">
          {tip}
        </p>
      </div>
    </div>
  );
}
