import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Lock, EyeOff, ArrowLeft, Mail, Heart, Sparkles } from 'lucide-react';

export default function PrivacyPolicy() {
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
            <ShieldCheck size={32} />
          </div>
          <div className="space-y-2">
            <span className="px-3 py-1 bg-naranja-100/60 text-naranja-600 rounded-full text-[10px] font-black uppercase tracking-widest">
              LFPDPPP • Protección y Confidencialidad
            </span>
            <h1 className="text-3xl md:text-5xl font-serif font-bold text-blush-900">
              Aviso de Privacidad Integral
            </h1>
            <p className="text-gray-500 text-xs md:text-sm font-sans max-w-xl mx-auto pt-2">
              Última actualización: Noviembre 2026. Tu confianza y la intimidad de tus historias son nuestro valor más preciado.
            </p>
          </div>
        </div>

        {/* Contenido Legal Estructurado */}
        <div className="bg-white rounded-[2.5rem] p-8 md:p-14 border border-naranja-100 shadow-xl space-y-10 text-sm md:text-base leading-relaxed text-gray-700">

          {/* 1. Responsable */}
          <section className="space-y-3">
            <h2 className="text-xl md:text-2xl font-serif font-bold text-blush-900 flex items-center gap-2">
              <span className="text-naranja-500 text-lg">1.</span> Responsable del Tratamiento
            </h2>
            <p>
              <strong>Media Naranja</strong> (en adelante, la "Plataforma"), con domicilio de operación en los Estados Unidos Mexicanos, es responsable del tratamiento, uso, confidencialidad y protección de sus datos personales, en estricto apego a la <strong>Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP)</strong> y sus disposiciones reglamentarias.
            </p>
          </section>

          {/* 2. Datos Personales Recabados */}
          <section className="space-y-3">
            <h2 className="text-xl md:text-2xl font-serif font-bold text-blush-900 flex items-center gap-2">
              <span className="text-naranja-500 text-lg">2.</span> Datos Personales que Recabamos
            </h2>
            <p>
              Para prestar nuestro servicio de personalización musical y experiencias digitales multimedia, recabamos las siguientes categorías de datos proporcionadas voluntariamente por el usuario:
            </p>
            <ul className="list-disc pl-6 space-y-2 text-gray-600 text-sm">
              <li><strong>Datos de Identificación y Contacto:</strong> Nombre completo del comprador, nombre de la persona homenajeada o destinatario, apodos de cariño, correo electrónico y número de teléfono o WhatsApp.</li>
              <li><strong>Datos Biográficos y Sentimentales:</strong> Anécdotas de vida, vivencias, frases emblemáticas, recuerdos íntimos, fechas conmemorativas (aniversarios, nacimientos) y relatos proporcionados a través de nuestros formularios o cuestionarios.</li>
              <li><strong>Datos de Imagen Personal:</strong> Fotografías de rostros y momentos compartidos subidas a la plataforma para el diseño de la portada, la mini página interactiva y la lámina descargable en alta resolución.</li>
              <li><strong>Datos de Audio y Voz:</strong> Notas de voz grabadas directamente por el usuario en la plataforma con dedicatorias para ser reproducidas en su regalo multimedia.</li>
              <li><strong>Datos Financieros y de Facturación:</strong> Los pagos son procesados de forma cifrada a través de pasarelas bancarias certificadas (Stripe). Media Naranja <em>nunca</em> almacena ni tiene acceso directo a los números completos de sus tarjetas de crédito o débito.</li>
            </ul>
          </section>

          {/* 3. Finalidades del Tratamiento */}
          <section className="space-y-3">
            <h2 className="text-xl md:text-2xl font-serif font-bold text-blush-900 flex items-center gap-2">
              <span className="text-naranja-500 text-lg">3.</span> Finalidades del Tratamiento
            </h2>
            <p>
              Sus datos son tratados estrictamente para las siguientes <strong>finalidades primarias e indispensables</strong>:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-2xl bg-naranja-50/50 border border-naranja-100 space-y-1.5">
                <div className="font-bold text-blush-900 text-sm flex items-center gap-2">
                  <Sparkles size={16} className="text-naranja-500" /> Creación y Composición
                </div>
                <p className="text-xs text-gray-600">
                  Transformar sus relatos y anécdotas en letras poéticas y melodías musicales originales a la medida.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-naranja-50/50 border border-naranja-100 space-y-1.5">
                <div className="font-bold text-blush-900 text-sm flex items-center gap-2">
                  <Heart size={16} className="text-naranja-500" /> Entrega Multimedia
                </div>
                <p className="text-xs text-gray-600">
                  Generar su mini página web interactiva (Loveflix), la galería de fotos, el reproductor de voz y su lámina PDF (300 DPI) con código QR activo.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-naranja-50/50 border border-naranja-100 space-y-1.5">
                <div className="font-bold text-blush-900 text-sm flex items-center gap-2">
                  <Lock size={16} className="text-naranja-500" /> Gestión de Cuenta y Cobro
                </div>
                <p className="text-xs text-gray-600">
                  Procesar su pedido de compra de manera segura, vincular sus creaciones a su perfil y enviar notificaciones sobre el estado de su regalo.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-naranja-50/50 border border-naranja-100 space-y-1.5">
                <div className="font-bold text-blush-900 text-sm flex items-center gap-2">
                  <EyeOff size={16} className="text-naranja-500" /> Cero Venta de Datos
                </div>
                <p className="text-xs text-gray-600">
                  Garantizamos que sus recuerdos, fotos e historias <strong>NUNCA</strong> serán vendidos, cedidos, ni comercializados a agencias publicitarias o terceros.
                </p>
              </div>
            </div>
          </section>

          {/* 4. Tratamiento con Inteligencia Artificial */}
          <section className="space-y-3">
            <h2 className="text-xl md:text-2xl font-serif font-bold text-blush-900 flex items-center gap-2">
              <span className="text-naranja-500 text-lg">4.</span> Procesamiento con Inteligencia Artificial
            </h2>
            <p>
              Para redactar la letra y preguntas personalizadas, la plataforma utiliza modelos de procesamiento de lenguaje natural (Google Gemini) alojados en infraestructuras protegidas. El envío de las instrucciones se realiza de manera segura mediante canales cifrados (HTTPS / TLS) y exclusivamente para ejecutar la composición solicitada.
            </p>
          </section>

          {/* 5. Transferencias de Datos a Terceros Encargados */}
          <section className="space-y-3">
            <h2 className="text-xl md:text-2xl font-serif font-bold text-blush-900 flex items-center gap-2">
              <span className="text-naranja-500 text-lg">5.</span> Proveedores de Infraestructura (Encargados)
            </h2>
            <p>
              Para hacer posible el funcionamiento de la plataforma, transferimos datos indispensables a proveedores tecnológicos líderes bajo estrictos estándares de confidencialidad:
            </p>
            <ul className="list-disc pl-6 space-y-1.5 text-gray-600 text-xs md:text-sm">
              <li><strong>Supabase:</strong> Alojamiento de base de datos cifrada y almacenamiento de archivos multimedia (fotografías y notas de voz).</li>
              <li><strong>Stripe Inc.:</strong> Procesamiento de pagos seguros con certificación PCI-DSS Nivel 1.</li>
              <li><strong>Servicios de Síntesis Musical e IA:</strong> Generación de instrumentación musical y algoritmos de letra.</li>
            </ul>
          </section>

          {/* 6. Derechos ARCO */}
          <section className="space-y-3 p-6 rounded-2xl bg-rose-50/40 border border-rose-100">
            <h2 className="text-xl md:text-2xl font-serif font-bold text-blush-900 flex items-center gap-2">
              <span className="text-naranja-500 text-lg">6.</span> Ejercicio de Derechos ARCO y Eliminación de Datos
            </h2>
            <p className="text-sm">
              Usted tiene derecho a conocer qué datos personales tenemos de usted, para qué los usamos y las condiciones de su tratamiento (<strong>Acceso</strong>). Asimismo, es su derecho solicitar la corrección de su información (<strong>Rectificación</strong>), que la eliminemos de nuestros registros y servidores cuando considere que no está siendo utilizada adecuadamente (<strong>Cancelación</strong>), u oponerse al uso de sus datos para fines específicos (<strong>Oposición</strong>).
            </p>
            <p className="text-sm font-medium text-gray-800">
              Para ejercer cualquiera de sus derechos ARCO o solicitar la <strong>eliminación inmediata y definitiva de sus fotografías, canciones o notas de voz</strong>, basta con enviar un correo electrónico a:
            </p>
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white rounded-xl border border-rose-200 text-rose-700 font-bold text-sm">
              <Mail size={16} /> soporte@medianaranja.mx
            </div>
            <p className="text-xs text-gray-500">
              Su solicitud será atendida y procesada en un plazo máximo de 48 horas hábiles, confirmándole por escrito la supresión de sus archivos multimedia de nuestros servidores.
            </p>
          </section>

          {/* 7. Cambios al Aviso */}
          <section className="space-y-3">
            <h2 className="text-xl md:text-2xl font-serif font-bold text-blush-900 flex items-center gap-2">
              <span className="text-naranja-500 text-lg">7.</span> Modificaciones al Presente Aviso
            </h2>
            <p className="text-sm">
              El presente aviso de privacidad puede sufrir modificaciones o actualizaciones derivadas de nuevos requerimientos legales o de mejoras a nuestra plataforma. Cualquier cambio sustancial será publicado directamente en esta sección con su fecha de revisión correspondiente.
            </p>
          </section>

        </div>

      </div>
    </div>
  );
}
