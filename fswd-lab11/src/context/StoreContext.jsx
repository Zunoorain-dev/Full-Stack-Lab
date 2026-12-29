import { createContext, useCallback, useContext, useEffect, useReducer } from 'react';
import { kaarigarApi } from '../api/kaarigarApi';
import { createInitialState, storeReducer } from './storeReducer';

const STORAGE_KEY = 'kaarigar_lab11_state_v1';

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    return {
      ...createInitialState(),
      ...parsed,
      isCartOpen: false,
      selectedProductId: null,
      toasts: [],
    };
  } catch {
    return createInitialState();
  }
}

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(storeReducer, undefined, loadPersistedState);

  // Persist domain state to localStorage on change
  useEffect(() => {
    const snapshot = {
      products: state.products,
      reviews: state.reviews,
      carts: state.carts,
      orders: state.orders,
      wishlist: state.wishlist,
      nextProductId: state.nextProductId,
      nextReviewId: state.nextReviewId,
      nextOrderNo: state.nextOrderNo,
      session: state.session,
      theme: state.theme,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    state.products,
    state.reviews,
    state.carts,
    state.orders,
    state.wishlist,
    state.nextProductId,
    state.nextReviewId,
    state.nextOrderNo,
    state.session,
    state.theme,
  ]);

  // Apply light/dark theme attribute to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
  }, [state.theme]);

  // Probe Lab 10 NestJS API on mount (gracefully uses local reducer state if offline)
  useEffect(() => {
    let active = true;
    kaarigarApi
      .getProducts()
      .then((res) => {
        if (active && Array.isArray(res?.data) && res.data.length > 0) {
          dispatch({ type: 'SET_API_MODE', payload: 'live' });
          dispatch({ type: 'HYDRATE_LIVE_PRODUCTS', payload: res.data });
        }
      })
      .catch(() => {
        if (active) dispatch({ type: 'SET_API_MODE', payload: 'local' });
      });
    return () => {
      active = false;
    };
  }, []);

  const notify = useCallback((message, tone = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    dispatch({ type: 'PUSH_TOAST', payload: { id, message, tone } });
    setTimeout(() => {
      dispatch({ type: 'DISMISS_TOAST', payload: id });
    }, 3200);
  }, []);

  const value = { state, dispatch, notify };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside <StoreProvider>');
  }
  return ctx;
}
