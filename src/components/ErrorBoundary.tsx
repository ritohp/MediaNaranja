import React from 'react';

interface State {
  hasError: boolean;
}

/**
 * Red de seguridad global: evita pantallas en blanco si un navegador móvil / In-App Browser lanza un error inesperado.
 */
export default class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FDF7F8] text-[#1A1A1A] flex flex-col items-center justify-center p-6 text-center font-sans">
          <img src="/mascota.png" alt="Media Naranja" className="w-28 h-28 object-contain mb-4" />
          <h2 className="text-2xl font-serif font-bold text-blush-900 mb-2">
            ¡Ups! Tuvimos un pequeño tropiezo
          </h2>
          <p className="text-sm text-gray-600 max-w-sm mb-6">
            No te preocupes, tu progreso y tus canciones están a salvo. Toca abajo para recargar.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-3 bg-naranja-500 hover:bg-naranja-600 text-white rounded-xl font-bold text-xs uppercase tracking-wider shadow-md"
            >
              Recargar página
            </button>
            <a
              href="/"
              className="px-6 py-3 bg-white border border-gray-300 text-gray-700 rounded-xl font-bold text-xs uppercase tracking-wider"
            >
              Ir al Inicio
            </a>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
