import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Erro inesperado na interface.',
    };
  }

  componentDidCatch(error: unknown) {
    console.warn('[AppErrorBoundary] Erro recuperável capturado:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          data-testid="app-error-boundary"
          className="fixed inset-0 flex items-center justify-center bg-[#0B1220] text-white p-6"
        >
          <div className="max-w-md w-full rounded-2xl bg-[#102246] border-2 border-[#FFE600] p-6 text-center space-y-4 shadow-2xl">
            <h1 className="text-xl font-black uppercase tracking-wide text-[#FFE600]">
              Recuperando o Boom Battle
            </h1>
            <p className="text-sm text-slate-200 leading-relaxed">
              Ocorreu uma falha temporária de carregamento, mas seu progresso foi salvo automaticamente.
            </p>
            {this.state.message && (
              <p className="text-[11px] text-slate-400 break-words">{this.state.message}</p>
            )}
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-4 py-2.5 rounded-xl bg-[#FFE600] text-[#090D16] font-black text-xs uppercase cursor-pointer"
              >
                Retomar Agora
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2.5 rounded-xl bg-[#1E293B] border border-white/25 text-white font-black text-xs uppercase cursor-pointer"
              >
                Recarregar
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
