import { Injectable } from '@nestjs/common';

export interface Product {
  id: number;
  name: string;
  category: string;
  origin: string;
  description: string;
  price: number;
  stock: number;
  image: string | null;
}

export interface Review {
  id: number;
  productId: number;
  customerId: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderItem {
  productId: number;
  name: string;
  unitPrice: number;
  qty: number;
}

export interface Order {
  id: string;
  customerId: string;
  status: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  fullName: string;
  phone: string;
  address: string;
  city: string;
  paymentMethod: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * In-memory "database" for the Kaarigar store (same catalogue as Lab 3).
 * One instance is shared by every module (StoreModule is @Global).
 * Data resets whenever the server restarts.
 */
@Injectable()
export class StoreService {
  products: Product[] = [];
  reviews: Review[] = [];
  carts = new Map<string, Map<number, number>>(); // customerId -> (productId -> qty)
  orders: Order[] = [];

  private nextProductId = 1;
  private nextReviewId = 1;
  private nextOrderNo = 1001;

  constructor() {
    this.reset();
  }

  reset(): void {
    this.products = [];
    this.reviews = [];
    this.carts = new Map();
    this.orders = [];
    this.nextProductId = 1;
    this.nextReviewId = 1;
    this.nextOrderNo = 1001;

    const catalogue: Omit<Product, 'id'>[] = [
      { name: 'Multani Blue Pottery Vase', category: 'Pottery', origin: 'Multan', price: 3800, stock: 14, image: 'images/vase.svg',
        description: 'Hand-thrown and painted with cobalt and turquoise glaze in the kashi-kari style of Multan.' },
      { name: 'Hala Ajrak Shawl', category: 'Textiles', origin: 'Hala, Sindh', price: 4500, stock: 20, image: 'images/ajrak.svg',
        description: 'Block-printed cotton ajrak dyed with indigo and madder in up to 16 stages.' },
      { name: 'Peshawari Chappal', category: 'Footwear', origin: 'Peshawar', price: 6200, stock: 9, image: 'images/chappal.svg',
        description: 'Full-grain leather with a tyre-rubber sole and hand-stitched straps.' },
      { name: 'Truck-Art Kettle', category: 'Home Decor', origin: 'Karachi', price: 2900, stock: 25, image: 'images/kettle.svg',
        description: 'A steel kettle hand-painted by truck artists in bright floral motifs.' },
      { name: 'Onyx Marble Bowl', category: 'Home Decor', origin: 'Chagai, Balochistan', price: 3400, stock: 7, image: 'images/onyx.svg',
        description: 'Carved from a single block of green onyx and hand-polished.' },
      { name: 'Swati Embroidered Cushion', category: 'Textiles', origin: 'Swat', price: 1800, stock: 30, image: 'images/cushion.svg',
        description: 'Cushion cover with dense Swati embroidery on black cotton.' },
      { name: 'Camel-Skin Lamp', category: 'Home Decor', origin: 'Multan', price: 5600, stock: 5, image: 'images/lamp.svg',
        description: 'Translucent camel-skin shade painted with naqashi work.' },
      { name: 'Chitrali Pakol Cap', category: 'Textiles', origin: 'Chitral', price: 1500, stock: 40, image: 'images/pakol.svg',
        description: 'Rolled-brim woollen cap hand-made from Chitrali patti wool.' }
    ];
    catalogue.forEach((p) => this.addProduct(p));

    const seedReviews: [number, string, number, string][] = [
      [1, 'ayesha', 5, 'The blue is even richer in person.'],
      [3, 'hamza', 4, 'Proper Peshawari quality, took a week to soften.'],
      [2, 'sana', 5, 'Colours did not run after washing.'],
      [7, 'bilal', 5, 'Looks beautiful in our drawing room at night.']
    ];
    seedReviews.forEach(([productId, customerId, rating, comment]) => this.addReview({ productId, customerId, rating, comment }));
  }

  addProduct(data: Omit<Product, 'id'>): Product {
    const product = { id: this.nextProductId++, ...data };
    this.products.push(product);
    return product;
  }

  addReview(data: Omit<Review, 'id' | 'createdAt'>): Review {
    const review = { id: this.nextReviewId++, ...data, createdAt: new Date().toISOString() };
    this.reviews.push(review);
    return review;
  }

  newOrderId(): string {
    return `KG-${this.nextOrderNo++}`;
  }

  cartOf(customerId: string): Map<number, number> {
    if (!this.carts.has(customerId)) this.carts.set(customerId, new Map());
    return this.carts.get(customerId)!;
  }
}
