import React from 'react';
import AppNavigator from './src/navigation/AppNavigator';
import { AuthProvider } from './src/context/AuthContext';
import { AIBubbleProvider } from './src/context/AIBubbleContext';
import { supabaseConfigError, supabaseConfigured } from './src/database/supabase';

export default function App() {
  if (!supabaseConfigured) {
    return (
      <main className="configuration-required">
        <h1>Configura el acceso a la clínica</h1>
        {supabaseConfigError === 'invalid-url' ? (
          <p><code>VITE_SUPABASE_URL</code> debe ser una URL HTTP o HTTPS válida, por ejemplo <code>https://&lt;project-id&gt;.supabase.co</code>.</p>
        ) : (
          <p>Falta configurar <code>VITE_SUPABASE_URL</code> o <code>VITE_SUPABASE_ANON_KEY</code> para cargar los datos y permitir el inicio de sesión.</p>
        )}
        <p>Actualiza los valores en <code>.env</code> y reinicia el servidor.</p>
      </main>
    );
  }

  return (
    <AuthProvider>
      <AIBubbleProvider>
        <AppNavigator />
      </AIBubbleProvider>
    </AuthProvider>
  );
}
