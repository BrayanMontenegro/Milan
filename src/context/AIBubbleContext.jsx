import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '../web/storage';

const AIBubbleContext = createContext();

const STORAGE_KEY = '@milan_burbuja_ia_activa';

export function AIBubbleProvider({ children }) {
  // Por defecto desactivada hasta que el usuario decida activarla
  const [burbujaActiva, setBurbujaActivaState] = useState(false);

  useEffect(() => {
    const cargarPreferencia = async () => {
      try {
        const val = await AsyncStorage.getItem(STORAGE_KEY);
        if (val !== null) {
          setBurbujaActivaState(JSON.parse(val));
        }
      } catch (e) {
        console.log('Error cargando preferencia de burbuja:', e);
      }
    };
    cargarPreferencia();
  }, []);

  const toggleBurbuja = async () => {
    try {
      const nuevoValor = !burbujaActiva;
      setBurbujaActivaState(nuevoValor);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nuevoValor));
      return nuevoValor;
    } catch (e) {
      console.log('Error guardando preferencia de burbuja:', e);
      return burbujaActiva;
    }
  };

  const setBurbujaActiva = async (activa) => {
    try {
      setBurbujaActivaState(activa);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(activa));
    } catch (e) {
      console.log('Error guardando preferencia de burbuja:', e);
    }
  };

  return (
    <AIBubbleContext.Provider value={{ burbujaActiva, toggleBurbuja, setBurbujaActiva }}>
      {children}
    </AIBubbleContext.Provider>
  );
}

export function useAIBubble() {
  const context = useContext(AIBubbleContext);
  if (!context) {
    return { burbujaActiva: false, toggleBurbuja: () => { }, setBurbujaActiva: () => { } };
  }
  return context;
}
