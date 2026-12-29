import {
  FLAT_SHIPPING_FEE,
  FREE_SHIPPING_THRESHOLD,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
} from '../data/seedData';

export const DEFAULT_FILTERS = {
  q: '',
  category: 'All',
  sort: 'featured',
  inStockOnly: false,
  maxPrice: 10000,
};

export function createInitialState() {
  return {
    products: INITIAL_PRODUCTS,
    reviews: INITIAL_REVIEWS,
    // Per-customer carts matching Lab 10's cart_items(customerId, productId)
    carts: {
      abdullah: [{ productId: 1, qty: 1 }],
    },
    orders: [],
    wishlist: [2, 7],
    nextProductId: 9,
    nextReviewId: 5,
    nextOrderNo: 1001,
    session: {
      role: 'customer',
      customerId: 'abdullah',
    },
    filters: { ...DEFAULT_FILTERS },
    activeTab: 'store', // 'store' | 'orders' | 'admin'
    isCartOpen: false,
    selectedProductId: null,
    theme: 'light',
    apiMode: 'local', // 'local' | 'live'
    toasts: [],
  };
}

export function storeReducer(state, action) {
  switch (action.type) {
    case 'SET_API_MODE':
      return { ...state, apiMode: action.payload };

    case 'HYDRATE_LIVE_PRODUCTS':
      return {
        ...state,
        products: action.payload.map((p) => {
          const seedMatch = INITIAL_PRODUCTS.find((s) => s.name === p.name);
          return {
            ...p,
            accent: p.accent || seedMatch?.accent || '#0f766e',
            motif: p.motif || seedMatch?.motif || 'craft',
          };
        }),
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

    case 'ADD_TO_CART': {
      const { productId, qty = 1 } = action.payload;
      const product = state.products.find((p) => p.id === productId);
      if (!product || product.stock <= 0) return state;

      const cid = state.session.customerId;
      const currentCart = state.carts[cid] || [];
      const existing = currentCart.find((item) => item.productId === productId);
      const maxAllowed = Math.min(10, product.stock);
      const nextQty = Math.min(maxAllowed, (existing?.qty || 0) + qty);

      const updatedCart = existing
        ? currentCart.map((item) =>
            item.productId === productId ? { ...item, qty: nextQty } : item,
          )
        : [...currentCart, { productId, qty: nextQty }];

      return {
        ...state,
        carts: { ...state.carts, [cid]: updatedCart },
      };
    }

    case 'UPDATE_CART_QTY': {
      const { productId, qty } = action.payload;
      const product = state.products.find((p) => p.id === productId);
      if (!product) return state;

      const cid = state.session.customerId;
      const currentCart = state.carts[cid] || [];
      if (qty <= 0) {
        return {
          ...state,
          carts: {
            ...state.carts,
            [cid]: currentCart.filter((item) => item.productId !== productId),
          },
        };
      }

      const clamped = Math.min(Math.min(10, product.stock), qty);
      return {
        ...state,
        carts: {
          ...state.carts,
          [cid]: currentCart.map((item) =>
            item.productId === productId ? { ...item, qty: clamped } : item,
          ),
        },
      };
    }

    case 'REMOVE_FROM_CART': {
      const cid = state.session.customerId;
      const currentCart = state.carts[cid] || [];
      return {
        ...state,
        carts: {
          ...state.carts,
          [cid]: currentCart.filter((item) => item.productId !== action.payload),
        },
      };
    }

    case 'CLEAR_CART': {
      const cid = state.session.customerId;
      return {
        ...state,
        carts: { ...state.carts, [cid]: [] },
      };
    }

    case 'PLACE_ORDER': {
      const { fullName, phone, address, city, paymentMethod } = action.payload;
      const cid = state.session.customerId;
      const cartItems = state.carts[cid] || [];
      if (cartItems.length === 0) return state;

      // Atomic stock check before committing (mirrors Lab 10 DB transaction)
      for (const line of cartItems) {
        const prod = state.products.find((p) => p.id === line.productId);
        if (!prod || prod.stock < line.qty) return state;
      }

      const orderItems = cartItems.map((line) => {
        const prod = state.products.find((p) => p.id === line.productId);
        return {
          productId: prod.id,
          name: prod.name,
          unitPrice: prod.price,
          qty: line.qty,
        };
      });

      const subtotal = orderItems.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
      const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_FEE;
      const total = subtotal + shippingFee;
      const now = new Date().toISOString();

      const newOrder = {
        code: `KG-${state.nextOrderNo}`,
        customerId: cid,
        status: 'pending',
        items: orderItems,
        subtotal,
        shippingFee,
        total,
        fullName,
        phone,
        address,
        city,
        paymentMethod,
        createdAt: now,
        updatedAt: now,
      };

      const nextProducts = state.products.map((prod) => {
        const line = cartItems.find((item) => item.productId === prod.id);
        return line ? { ...prod, stock: prod.stock - line.qty } : prod;
      });

      return {
        ...state,
        products: nextProducts,
        orders: [newOrder, ...state.orders],
        nextOrderNo: state.nextOrderNo + 1,
        carts: { ...state.carts, [cid]: [] },
        isCartOpen: false,
        activeTab: 'orders',
      };
    }

    case 'CANCEL_ORDER': {
      const code = action.payload;
      const target = state.orders.find((o) => o.code === code);
      if (!target || target.status === 'cancelled' || target.status === 'delivered') {
        return state;
      }

      // Restore stock transactionally on cancel (mirrors Lab 10)
      const nextProducts = state.products.map((prod) => {
        const line = target.items.find((i) => i.productId === prod.id);
        return line ? { ...prod, stock: prod.stock + line.qty } : prod;
      });

      const nextOrders = state.orders.map((o) =>
        o.code === code
          ? { ...o, status: 'cancelled', updatedAt: new Date().toISOString() }
          : o,
      );

      return { ...state, products: nextProducts, orders: nextOrders };
    }

    case 'UPDATE_ORDER_STATUS': {
      const { code, status } = action.payload;
      return {
        ...state,
        orders: state.orders.map((o) =>
          o.code === code ? { ...o, status, updatedAt: new Date().toISOString() } : o,
        ),
      };
    }

    case 'ADD_REVIEW': {
      const { productId, rating, comment } = action.payload;
      const cid = state.session.customerId;
      // Enforce Lab 10 UNIQUE(productId, customerId) rule
      const duplicate = state.reviews.some(
        (r) => r.productId === productId && r.customerId.toLowerCase() === cid.toLowerCase(),
      );
      if (duplicate) return state;

      const newReview = {
        id: state.nextReviewId,
        productId,
        customerId: cid,
        rating: Number(rating),
        comment: comment.trim(),
        createdAt: new Date().toISOString(),
      };

      return {
        ...state,
        reviews: [newReview, ...state.reviews],
        nextReviewId: state.nextReviewId + 1,
      };
    }

    case 'ADMIN_CREATE_PRODUCT': {
      const p = action.payload;
      const created = {
        id: state.nextProductId,
        name: p.name.trim(),
        category: p.category,
        origin: p.origin.trim(),
        price: Number(p.price),
        stock: Number(p.stock),
        description: p.description.trim(),
        accent: '#0f766e',
        motif: 'craft',
      };
      return {
        ...state,
        products: [created, ...state.products],
        nextProductId: state.nextProductId + 1,
      };
    }

    case 'ADMIN_UPDATE_PRODUCT': {
      const { id, updates } = action.payload;
      return {
        ...state,
        products: state.products.map((p) =>
          p.id === id
            ? {
                ...p,
                ...updates,
                price: updates.price !== undefined ? Number(updates.price) : p.price,
                stock: updates.stock !== undefined ? Number(updates.stock) : p.stock,
              }
            : p,
        ),
      };
    }

    case 'ADMIN_DELETE_PRODUCT': {
      const id = action.payload;
      // Cascade delete reviews and remove from carts (mirrors Lab 10 ON DELETE CASCADE)
      const cleanedCarts = Object.fromEntries(
        Object.entries(state.carts).map(([cid, items]) => [
          cid,
          items.filter((i) => i.productId !== id),
        ]),
      );
      return {
        ...state,
        products: state.products.filter((p) => p.id !== id),
        reviews: state.reviews.filter((r) => r.productId !== id),
        carts: cleanedCarts,
        wishlist: state.wishlist.filter((wid) => wid !== id),
        selectedProductId: state.selectedProductId === id ? null : state.selectedProductId,
      };
    }

    case 'PUSH_TOAST':
      return {
        ...state,
        toasts: [...state.toasts.slice(-3), action.payload],
      };

    case 'DISMISS_TOAST':
      return {
        ...state,
        toasts: state.toasts.filter((t) => t.id !== action.payload),
      };

    case 'RESET_ALL':
      return createInitialState();

    default:
      return state;
  }
}
