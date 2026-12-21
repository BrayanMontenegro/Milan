import { createContext, useCallback, useContext, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

export const HeaderHeightContext = createContext(64);

export function useFocusEffect(callback) {
  const location = useLocation();
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    const cleanup = callbackRef.current?.();
    return typeof cleanup === 'function' ? cleanup : undefined;
  }, [location.pathname]);
}
