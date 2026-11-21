import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Scale, ShieldCheck, ArrowLeft, Heart, Sparkles, FileCheck, AlertTriangle } from 'lucide-react';

export default function TermsOfService() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-[#FDF7F8] text-[#1A1A1A] py-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-10">
        
        {/* Botón Volver */}
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-naranja-600 hover:text-naranja-700 transition-colors"
          >
            <ArrowLeft size={16} /> Volver al Inicio
          </Link>
        </div>

        {/* Encabezado */}
        <div className="bg-white rounded-[2.5rem] p-8 md:p-14 border border-naranja-100 shadow-xl space-y-6 text-center relative overflow-hidden">
          <div className="w-16 h-16 rounded-full bg-naranja-50 text-naranja-500 flex items-center justify-center mx-auto shadow-sm border border-naranja-100">
            <Scale size={32} />
          </div>
          <div className="space-y-2">
            <span className="px-3 py-1 bg-naranja-100/60 text-naranja-600 rounded-full text-[10px] font-black uppercase tracking-widest">
              Términos Legales y Condiciones
            </span>
            <h1 className="text-3xl md:text-5xl font-serif font-bold text-blush-900">
              Términos y Condiciones del Servicio
            </h1>
            <p className="text-gray-500 text-xs md:text-sm font-sans max-w-xl mx-auto pt-2">
              Última actualización: Noviembre 2026. Por favor, lee cuidadosamente estos términos antes de utilizar nuestra plataforma.
            </p>
          </div>
        </div>

        {/* Contenido Legal Estructurado */}
        <div className="bg-white rounded-[2.5rem] p-8 md:p-14 border border-naranja-100 shadow-xl space-y-10 text-sm md:text-base leading-relaxed text-gray-700">

          {/* 1. Aceptación */}
          <section className="space-y-3">
            <h2 className="text-xl md:text-2xl font-serif font-bold text-blush-900 flex items-center gap-2">
              <span className="text-naranja-500 text-lg">1.</span> Aceptación de los Términos
            </h2>
            <p>
              Al acceder, navegar o utilizar la plataforma web <strong>Media Naranja</strong>, así como al solicitar la composición de una canción o crear una experiencia multimedia interactiva, usted declara ser mayor de edad en su jurisdicción y acepta someterse de forma vinculante a los presentes Términos y Condiciones, así como a nuestro Aviso de Privacidad.
            </p>
          </section>

          {/* 2. Descripción de los Productos */}
          <section className="space-y-3">
            <h2 className="text-xl md:text-2xl font-serif font-bold text-blush-900 flex items-center gap-2">
              <span className="text-naranja-500 text-lg">2.</span> Descripción del Servicio y Productos Digitales
            </h2>
            <p>
              Media Naranja proporciona una suite tecnológica para inmortalizar historias de vida a través de música y diseño digital:
            </p>
            <ul className="list-disc pl-6 space-y-2 text-gray-600 text-sm">
              <li><strong>Solo Canción MP3 ($249 MXN):</strong> Generación de letra personalizada y composición musical descargable en archivo de audio MP3 de máxima fidelidad y duración completa sin marca de agua, con acceso al reproductor privado.</li>
              <li><strong>Experiencia Loveflix Digital ($399 MXN nueva / $199 MXN upgrade):</strong> Incluye la canción completa en MP3, más una mini página web interactiva con fotos, dedicatoria de voz y código QR activo, y una lámina digital PDF (300 DPI) lista para imprimir y enmarcar en tamaño internacional A4.</li>
            </ul>
          </section>

          {/* 3. Blindaje de Contenidos Subidos por el Usuario */}
          <section className="space-y-3 p-6 rounded-2xl bg-amber-50/50 border border-amber-200/80">
            <h2 className="text-xl md:text-2xl font-serif font-bold text-amber-900 flex items-center gap-2">
              <span className="text-amber-600 text-lg">3.</span> Declaración sobre Contenidos y Fotografías Subidas
            </h2>
            <p className="text-sm font-medium text-amber-950">
              Al cargar fotografías, relatos, anécdotas, nombres y notas de voz en la plataforma, <strong>el usuario declara y garantiza bajo protesta de decir verdad</strong>:
            </p>
            <ul className="list-disc pl-6 space-y-1.5 text-amber-900 text-xs md:text-sm">
              <li>Que es el legítimo propietario de los archivos o cuenta con la <strong>autorización y consentimiento expreso</strong> de las personas cuyos nombres, imágenes o voces se incluyen en el homenaje.</li>
              <li>En caso de incluir imágenes o menciones de menores de edad (por ejemplo, en canciones para hijos), el usuario certifica ser su padre, madre o tutor legal con facultad de consentimiento.</li>
              <li>El usuario deslinda expresamente a Media Naranja de cualquier controversia, litigio, reclamación por derechos de imagen o daño moral promovido por terceros derivado del contenido aportado por el cliente.</li>
            </ul>
          </section>

          {/* 4. Propiedad Intelectual y Licencia de Uso */}
          <section className="space-y-3">
            <h2 className="text-xl md:text-2xl font-serif font-bold text-blush-900 flex items-center gap-2">
              <span className="text-naranja-500 text-lg">4.</span> Propiedad Intelectual y Licencia de Uso
            </h2>
            <p>
              Una vez completado el pago del producto, Media Naranja otorga al usuario una <strong>licencia de uso perpetua, no exclusiva, intransferible y de alcance personal</strong> para:
            </p>
            <ul className="list-disc pl-6 space-y-1.5 text-gray-600 text-sm">
              <li>Descargar, almacenar y reproducir el archivo de audio MP3 en sus dispositivos personales.</li>
              <li>Imprimir la lámina digital en formato PDF de alta resolución para uso decorativo o regalo personal.</li>
              <li>Compartir de forma privada el enlace de la mini página web interactiva con el ser querido homenajeado.</li>
            </ul>
            <p className="text-xs text-gray-500 italic pt-1">
              Queda estrictamente prohibida la reventa comercial, distribución en plataformas masivas de streaming (Spotify, Apple Music) con fines de lucro o sublicenciamiento masivo sin un acuerdo previo por escrito con Media Naranja.
            </p>
          </section>

          {/* 5. Naturaleza de la Inteligencia Artificial y Muestra Gratuita */}
          <section className="space-y-3">
            <h2 className="text-xl md:text-2xl font-serif font-bold text-blush-900 flex items-center gap-2">
              <span className="text-naranja-500 text-lg">5.</span> Creación Asistida por IA y Muestra Previa
            </h2>
            <p>
              Nuestras obras musicales y poéticas son generadas con el auxilio de modelos avanzados de inteligencia artificial. Con el objetivo de garantizar la total satisfacción del cliente, <strong>Media Naranja permite escuchar una muestra previa (demo) de 1 a 1.5 minutos antes de solicitar cualquier pago</strong>. El usuario decide libremente si el resultado sonoro cumple con sus expectativas antes de adquirir la versión desbloqueada.
            </p>
          </section>

          {/* 6. Política de Reembolso */}
          <section className="space-y-3">
            <h2 className="text-xl md:text-2xl font-serif font-bold text-blush-900 flex items-center gap-2">
              <span className="text-naranja-500 text-lg">6.</span> Política de Devoluciones y Cancelaciones
            </h2>
            <p>
              De conformidad con las normas mercantiles de bienes digitales y obras personalizadas a la medida, <strong>no aplican cancelaciones ni reembolsos una vez procesado el pago</strong> y entregados los archivos de alta fidelidad (MP3, mini web liberada y PDF 300 DPI), debido a que el cliente contó con la opción de escuchar la muestra antes de comprar. En casos excepcionales de fallas técnicas comprobables en el archivo entregado, nuestro equipo de soporte brindará asistencia prioritaria para subsanar el archivo o generar una versión sustituta sin costo adicional.
            </p>
          </section>

          {/* 7. Conductas Prohibidas */}
          <section className="space-y-3">
            <h2 className="text-xl md:text-2xl font-serif font-bold text-blush-900 flex items-center gap-2">
              <span className="text-naranja-500 text-lg">7.</span> Conductas Prohibidas y Filtros de Seguridad
            </h2>
            <p>
              Está terminantemente prohibido utilizar la plataforma para generar letras o cargar contenidos con fines de acoso (bullying), difamación, extorsión, violencia, odio o contenido sexual explícito hacia terceros. Media Naranja se reserva el derecho de cancelar de forma inmediata cualquier orden y dar de baja enlaces que infrinjan estas pautas, sin derecho a reembolso.
            </p>
          </section>

          {/* 8. Ley Aplicable */}
          <section className="space-y-3">
            <h2 className="text-xl md:text-2xl font-serif font-bold text-blush-900 flex items-center gap-2">
              <span className="text-naranja-500 text-lg">8.</span> Ley Aplicable y Jurisdicción
            </h2>
            <p className="text-sm">
              Estos términos se rigen e interpretan de acuerdo con las leyes federales de los Estados Unidos Mexicanos. Para la resolución de cualquier controversia, las partes se someten a la competencia de los tribunales competentes en México, renunciando a cualquier otro fuero que pudiera corresponderles por razón de sus domicilios presentes o futuros.
            </p>
          </section>

        </div>

      </div>
    </div>
  );
}
