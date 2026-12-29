import { INITIAL_PRODUCTS } from '../data/seedData';

export const DEFAULT_FILTERS = {
  q: '',
  category: 'All',
  sort: 'featured',
  inStockOnly: false,
  maxPrice: 10000,
};

export const EMPTY_CART = {
  lines: [],
  items: 0,
  subtotal: 0,
  shippingFee: 0,
  total: 0,
  freeDeliveryIn: 5000,
};

export function decorateProduct(p) {
  const seed = INITIAL_PRODUCTS.find(
    (s) => s.id === p.id || s.name.toLowerCase() === (p.name || '').toLowerCase(),
  );
  return {
    ...p,
    rating: typeof p.rating === 'number' ? p.rating : 0,
    reviewCount: typeof p.reviewCount === 'number' ? p.reviewCount : 0,
    accent: p.accent || seed?.accent || '#0f766e',
    motif: p.motif || seed?.motif || 'craft',
  };
}

export function createInitialState() {
  return {
    products: [],
    reviewsByProduct: {},
    cart: { ...EMPTY_CART },
    orders: [],
    wishlist: [2, 7],
    session: {
      role: 'customer',
      customerId: 'abdullah',
    },
    filters: { ...DEFAULT_FILTERS },
    activeTab: 'store',
    isCartOpen: false,
    selectedProductId: null,
    theme: 'light',
    backendConnected: false,
    loadingProducts: true,
    busyAction: false,
    apiError: '',
    lastTrace: null,
    toasts: [],
  };
}

export function storeReducer(state, action) {
  switch (action.type) {
    case 'SET_BACKEND_STATUS':
      return {
        ...state,
        backendConnected: action.payload.connected,
        apiError: action.payload.error ?? '',
      };

    case 'SET_LOADING_PRODUCTS':
      return { ...state, loadingProducts: action.payload };

    case 'SET_BUSY':
      return { ...state, busyAction: action.payload };

    case 'SET_TRACE':
      return { ...state, lastTrace: action.payload };

    case 'SET_PRODUCTS':
      return {
        ...state,
        products: action.payload.map(decorateProduct),
        loadingProducts: false,
        backendConnected: true,
        apiError: '',
      };

    case 'SET_CART':
      return { ...state, cart: action.payload || { ...EMPTY_CART } };

    case 'SET_ORDERS':
      return { ...state, orders: action.payload || [] };

    case 'SET_REVIEWS':
      return {
        ...state,
        reviewsByProduct: {
          ...state.reviewsByProduct,
          [action.payload.productId]: action.payload.reviews || [],
        },
      };

    case 'SET_TAB':
      return { ...state, activeTab: action.payload };

    case 'SET_CART_OPEN':
      return { ...state, isCartOpen: action.payload };

    case 'SELECT_PRODUCT':
      return { ...state, selectedProductId: action.payload };

    case 'TOGGLE_THEME':
      return { ...state, theme: state.theme === 'light' ? 'dark' : 'light' };

    case 'SET_SESSION': {
      const nextRole = action.payload.role ?? state.session.role;
      const nextCustomerId =
        (action.payload.customerId ?? state.session.customerId).trim() || 'abdullah';
      const nextTab =
        nextRole !== 'admin' && state.activeTab === 'admin' ? 'store' : state.activeTab;
      return {
        ...state,
        session: { role: nextRole, customerId: nextCustomerId },
        activeTab: nextTab,
      };
    }

    case 'UPDATE_FILTERS':
      return {
        ...state,
        filters: { ...state.filters, ...action.payload },
      };

    case 'RESET_FILTERS':
      return {
        ...state,
        filters: { ...DEFAULT_FILTERS },
      };

    case 'TOGGLE_WISHLIST': {
      const id = action.payload;
      const exists = state.wishlist.includes(id);
      return {
        ...state,
        wishlist: exists
          ? state.wishlist.filter((item) => item !== id)
          : [...state.wishlist, id],
      };
    }

    case 'PUSH_TOAST':
      return { ...state, toasts: [...state.toasts.slice(-3), action.payload] };

    case 'DISMISS_TOAST':
      return { ...state, toasts: state.toasts.filter((t) => t.id !== action.payload) };

    default:
      return state;
  }
}
