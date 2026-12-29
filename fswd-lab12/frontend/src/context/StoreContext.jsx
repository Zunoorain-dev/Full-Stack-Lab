import { createContext, useCallback, useContext, useEffect, useReducer } from 'react';
import { kaarigarApi } from '../api/kaarigarApi';
import { createInitialState, EMPTY_CART, storeReducer } from './storeReducer';

const PREFS_KEY = 'kaarigar_lab12_prefs_v1';

function loadInitialState() {
  const base = createInitialState();
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw);
    return {
      ...base,
      theme: saved.theme || base.theme,
      wishlist: Array.isArray(saved.wishlist) ? saved.wishlist : base.wishlist,
      session: saved.session || base.session,
    };
  } catch {
    return base;
  }
}

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(storeReducer, undefined, loadInitialState);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({
          theme: state.theme,
          wishlist: state.wishlist,
          session: state.session,
        }),
      );
    } catch {
      // ignore
    }
  }, [state.theme, state.wishlist, state.session]);

  const notify = useCallback((message, tone = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    dispatch({ type: 'PUSH_TOAST', payload: { id, message, tone } });
    setTimeout(() => {
      dispatch({ type: 'DISMISS_TOAST', payload: id });
    }, 3400);
  }, []);

  const recordTrace = useCallback((trace) => {
    if (trace) dispatch({ type: 'SET_TRACE', payload: trace });
  }, []);

  const refreshProducts = useCallback(
    async (filtersOverride) => {
      dispatch({ type: 'SET_LOADING_PRODUCTS', payload: true });
      try {
        const res = await kaarigarApi.getProducts(filtersOverride ?? state.filters);
        recordTrace(res.trace);
        dispatch({ type: 'SET_PRODUCTS', payload: res.data || [] });
      } catch (err) {
        recordTrace(err.trace);
        dispatch({ type: 'SET_LOADING_PRODUCTS', payload: false });
        dispatch({
          type: 'SET_BACKEND_STATUS',
          payload: {
            connected: false,
            error:
              err.message ||
              'Cannot reach NestJS backend at http://localhost:3010/api. Run "npm start" inside fswd-lab12/backend.',
          },
        });
      }
    },
    [state.filters, recordTrace],
  );

  const refreshCart = useCallback(async () => {
    if (state.session.role !== 'customer') {
      dispatch({ type: 'SET_CART', payload: { ...EMPTY_CART } });
      return;
    }
    try {
      const res = await kaarigarApi.getCart(state.session);
      recordTrace(res.trace);
      dispatch({ type: 'SET_CART', payload: res.data });
    } catch {
      dispatch({ type: 'SET_CART', payload: { ...EMPTY_CART } });
    }
  }, [state.session, recordTrace]);

  const refreshOrders = useCallback(async () => {
    try {
      const res = await kaarigarApi.getOrders(state.session);
      recordTrace(res.trace);
      dispatch({ type: 'SET_ORDERS', payload: res.data || [] });
    } catch {
      dispatch({ type: 'SET_ORDERS', payload: [] });
    }
  }, [state.session, recordTrace]);

  // Live server-side product search/filter/sort whenever filters change
  useEffect(() => {
    refreshProducts(state.filters);
  }, [state.filters, refreshProducts]);

  // Reload per-customer cart and orders whenever active role/customer changes
  useEffect(() => {
    refreshCart();
    refreshOrders();
  }, [state.session, refreshCart, refreshOrders]);

  // ------------------------------------------------------------------ Live API Actions
  const actions = {
    refreshAll: async () => {
      await Promise.all([refreshProducts(), refreshCart(), refreshOrders()]);
      notify('Synced products, cart, and orders with NestJS backend.', 'info');
    },

    addToCart: async (product, qty = 1) => {
      if (state.session.role !== 'customer') {
        notify('Switch Role to "Customer" to add items to a cart (backend enforces @Roles("customer")).', 'info');
        return;
      }
      dispatch({ type: 'SET_BUSY', payload: true });
      try {
        const res = await kaarigarApi.addToCart(product.id, qty, state.session);
        recordTrace(res.trace);
        dispatch({ type: 'SET_CART', payload: res.data });
        notify(`Added "${product.name}" to ${state.session.customerId}'s backend cart.`, 'success');
      } catch (err) {
        recordTrace(err.trace);
        notify(err.message, 'error');
      } finally {
        dispatch({ type: 'SET_BUSY', payload: false });
      }
    },

    updateCartQty: async (productId, qty) => {
      dispatch({ type: 'SET_BUSY', payload: true });
      try {
        const res =
          qty <= 0
            ? await kaarigarApi.removeCartItem(productId, state.session)
            : await kaarigarApi.updateCartQty(productId, qty, state.session);
        recordTrace(res.trace);
        dispatch({ type: 'SET_CART', payload: res.data });
      } catch (err) {
        recordTrace(err.trace);
        notify(err.message, 'error');
      } finally {
        dispatch({ type: 'SET_BUSY', payload: false });
      }
    },

    removeCartItem: async (productId) => {
      dispatch({ type: 'SET_BUSY', payload: true });
      try {
        const res = await kaarigarApi.removeCartItem(productId, state.session);
        recordTrace(res.trace);
        dispatch({ type: 'SET_CART', payload: res.data });
        notify('Removed item from cart.', 'info');
      } catch (err) {
        recordTrace(err.trace);
        notify(err.message, 'error');
      } finally {
        dispatch({ type: 'SET_BUSY', payload: false });
      }
    },

    placeOrder: async (payload) => {
      dispatch({ type: 'SET_BUSY', payload: true });
      try {
        const res = await kaarigarApi.checkout(payload, state.session);
        recordTrace(res.trace);
        const orderCode = res.data?.id || res.data?.code || 'Order';
        await Promise.all([refreshProducts(), refreshCart(), refreshOrders()]);
        dispatch({ type: 'SET_CART_OPEN', payload: false });
        dispatch({ type: 'SET_TAB', payload: 'orders' });
        notify(`Order ${orderCode} created on backend! Stock deducted atomically.`, 'success');
        return { ok: true, order: res.data };
      } catch (err) {
        recordTrace(err.trace);
        notify(err.message, 'error');
        return { ok: false, error: err.message };
      } finally {
        dispatch({ type: 'SET_BUSY', payload: false });
      }
    },

    cancelOrder: async (orderId) => {
      dispatch({ type: 'SET_BUSY', payload: true });
      try {
        const res = await kaarigarApi.cancelOrder(orderId, state.session);
        recordTrace(res.trace);
        await Promise.all([refreshProducts(), refreshOrders()]);
        notify(`Order ${orderId} cancelled on backend and stock restored.`, 'info');
      } catch (err) {
        recordTrace(err.trace);
        notify(err.message, 'error');
      } finally {
        dispatch({ type: 'SET_BUSY', payload: false });
      }
    },

    updateOrderStatus: async (orderId, status) => {
      dispatch({ type: 'SET_BUSY', payload: true });
      try {
        const res = await kaarigarApi.updateOrderStatus(orderId, status, state.session);
        recordTrace(res.trace);
        await refreshOrders();
        notify(`Order ${orderId} updated to "${status}".`, 'success');
      } catch (err) {
        recordTrace(err.trace);
        notify(err.message, 'error');
      } finally {
        dispatch({ type: 'SET_BUSY', payload: false });
      }
    },

    loadReviews: async (productId) => {
      try {
        const res = await kaarigarApi.getReviews(productId);
        recordTrace(res.trace);
        dispatch({ type: 'SET_REVIEWS', payload: { productId, reviews: res.data || [] } });
      } catch (err) {
        recordTrace(err.trace);
      }
    },

    addReview: async (productId, payload) => {
      dispatch({ type: 'SET_BUSY', payload: true });
      try {
        const res = await kaarigarApi.addReview(productId, payload, state.session);
        recordTrace(res.trace);
        await Promise.all([actions.loadReviews(productId), refreshProducts()]);
        notify('Review saved to backend! Product rating refreshed.', 'success');
        return { ok: true };
      } catch (err) {
        recordTrace(err.trace);
        notify(err.message, 'error');
        return { ok: false, error: err.message };
      } finally {
        dispatch({ type: 'SET_BUSY', payload: false });
      }
    },

    createProduct: async (payload) => {
      dispatch({ type: 'SET_BUSY', payload: true });
      try {
        const res = await kaarigarApi.createProduct(payload, state.session);
        recordTrace(res.trace);
        await refreshProducts();
        notify(`Created "${res.data?.name}" on NestJS backend.`, 'success');
        return { ok: true };
      } catch (err) {
        recordTrace(err.trace);
        notify(err.message, 'error');
        return { ok: false, error: err.message };
      } finally {
        dispatch({ type: 'SET_BUSY', payload: false });
      }
    },

    updateProduct: async (id, payload) => {
      dispatch({ type: 'SET_BUSY', payload: true });
      try {
        const res = await kaarigarApi.updateProduct(id, payload, state.session);
        recordTrace(res.trace);
        await refreshProducts();
        notify(`Updated "${res.data?.name}" on NestJS backend.`, 'success');
        return { ok: true };
      } catch (err) {
        recordTrace(err.trace);
        notify(err.message, 'error');
        return { ok: false, error: err.message };
      } finally {
        dispatch({ type: 'SET_BUSY', payload: false });
      }
    },

    deleteProduct: async (product) => {
      dispatch({ type: 'SET_BUSY', payload: true });
      try {
        const res = await kaarigarApi.deleteProduct(product.id, state.session);
        recordTrace(res.trace);
        await refreshProducts();
        notify(`Deleted "${product.name}" from backend.`, 'info');
      } catch (err) {
        recordTrace(err.trace);
        notify(err.message, 'error');
      } finally {
        dispatch({ type: 'SET_BUSY', payload: false });
      }
    },
  };

  return (
    <StoreContext.Provider value={{ state, dispatch, notify, actions }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>');
  return ctx;
}
