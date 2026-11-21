import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Heart, ShieldCheck, Lock, Sparkles } from 'lucide-react';

export default function Footer() {
  const location = useLocation();

  // Ocultar footer en el reproductor de cine Loveflix (/escuchar/:id o /loveflix/:id) para mantener la experiencia inmersiva
  if (location.pathname.startsWith('/escuchar') || location.pathname.startsWith('/loveflix')) {
    return null;
  }

  return (
    <footer className="bg-white border-t border-naranja-100 text-gray-600 font-sans mt-20 relative z-20">
      <div className="max-w-6xl mx-auto px-6 py-14 space-y-10">
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          
          {/* Columna 1: Marca y Propósito */}
          <div className="space-y-3 md:col-span-2">
            <Link to="/" className="inline-flex items-center gap-2 font-serif text-2xl font-bold text-blush-900">
              <span>Media Naranja</span>
              <span className="w-2 h-2 rounded-full bg-naranja-500"></span>
            </Link>
            <p className="text-xs text-gray-500 leading-relaxed max-w-sm">
              Inmortalizamos tus historias de vida en canciones originales hechas a la medida, experiencias web interactivas (Loveflix) y láminas para imprimir con código QR activo.
            </p>
            <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-600 pt-1">
              <ShieldCheck size={14} />
              <span>Privacidad protegida bajo LFPDPPP • Pagos seguros con Stripe</span>
            </div>
          </div>

          {/* Columna 2: Navegación */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-blush-900 uppercase tracking-widest">
              Experiencias
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/crear-cancion" className="hover:text-naranja-600 transition-colors">
                  Crear Canción Personalizada
                </Link>
              </li>
              <li>
                <Link to="/parejas" className="hover:text-naranja-600 transition-colors">
                  Edición Parejas & Aniversario
                </Link>
              </li>
              <li>
                <Link to="/regalo-papa" className="hover:text-naranja-600 transition-colors">
                  Edición Homenaje a Papá
                </Link>
              </li>
              <li>
                <Link to="/mis-canciones" className="hover:text-naranja-600 transition-colors">
                  Mis Canciones Creadas
                </Link>
              </li>
            </ul>
          </div>

          {/* Columna 3: Legal y Soporte */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-blush-900 uppercase tracking-widest">
              Legal y Soporte
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/privacidad" className="hover:text-naranja-600 transition-colors font-medium">
                  Aviso de Privacidad
                </Link>
              </li>
              <li>
                <Link to="/terminos" className="hover:text-naranja-600 transition-colors font-medium">
                  Términos y Condiciones
                </Link>
              </li>
              <li>
                <a href="mailto:soporte@medianaranja.mx" className="hover:text-naranja-600 transition-colors">
                  soporte@medianaranja.mx
                </a>
              </li>
              <li>
                <span className="text-[11px] text-gray-400 block pt-1">
                  Atención y Ejercicio Derechos ARCO
                </span>
              </li>
            </ul>
          </div>

        </div>

        {/* Separador y Copyright */}
        <div className="border-t border-gray-100 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-400">
          <p>
            © {new Date().getFullYear()} Media Naranja. Todos los derechos reservados.
          </p>
          <div className="flex items-center gap-4 text-[11px]">
            <Link to="/privacidad" className="hover:underline">Aviso de Privacidad</Link>
            <span>•</span>
            <Link to="/terminos" className="hover:underline">Términos del Servicio</Link>
          </div>
        </div>

      </div>
    </footer>
  );
}
