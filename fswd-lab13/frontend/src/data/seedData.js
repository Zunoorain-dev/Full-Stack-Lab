export const CATEGORIES = ['All', 'Pottery', 'Textiles', 'Footwear', 'Home Decor'];

export const FREE_SHIPPING_THRESHOLD = 5000;
export const FLAT_SHIPPING_FEE = 250;

export const INITIAL_PRODUCTS = [
  {
    id: 1,
    name: 'Multani Blue Pottery Vase',
    category: 'Pottery',
    origin: 'Multan',
    price: 3800,
    stock: 14,
    accent: '#1d4ed8',
    motif: 'vase',
    description:
      'Hand-thrown and painted with cobalt and turquoise glaze in the kashi-kari style of Multan.',
  },
  {
    id: 2,
    name: 'Hala Ajrak Shawl',
    category: 'Textiles',
    origin: 'Hala, Sindh',
    price: 4500,
    stock: 20,
    accent: '#991b1b',
    motif: 'ajrak',
    description:
      'Block-printed cotton ajrak dyed with indigo and madder in up to 16 traditional stages.',
  },
  {
    id: 3,
    name: 'Peshawari Chappal',
    category: 'Footwear',
    origin: 'Peshawar',
    price: 6200,
    stock: 9,
    accent: '#92400e',
    motif: 'chappal',
    description:
      'Full-grain leather with a durable tyre-rubber sole and hand-stitched double straps.',
  },
  {
    id: 4,
    name: 'Truck-Art Kettle',
    category: 'Home Decor',
    origin: 'Karachi',
    price: 2900,
    stock: 25,
    accent: '#c2410c',
    motif: 'kettle',
    description:
      'A steel kettle hand-painted by Karachi truck artists in vivid floral and peacock motifs.',
  },
  {
    id: 5,
    name: 'Onyx Marble Bowl',
    category: 'Home Decor',
    origin: 'Chagai, Balochistan',
    price: 3400,
    stock: 7,
    accent: '#047857',
    motif: 'onyx',
    description:
      'Carved from a single block of banded green Chagai onyx and hand-polished to a satin sheen.',
  },
  {
    id: 6,
    name: 'Swati Embroidered Cushion',
    category: 'Textiles',
    origin: 'Swat',
    price: 1800,
    stock: 30,
    accent: '#be123c',
    motif: 'cushion',
    description:
      'Cushion cover with dense geometric Swati silk-thread embroidery on jet-black cotton.',
  },
  {
    id: 7,
    name: 'Camel-Skin Lamp',
    category: 'Home Decor',
    origin: 'Multan',
    price: 5600,
    stock: 5,
    accent: '#b45309',
    motif: 'lamp',
    description:
      'Translucent camel-skin shade painted with intricate Multani naqashi brushwork.',
  },
  {
    id: 8,
    name: 'Chitrali Pakol Cap',
    category: 'Textiles',
    origin: 'Chitral',
    price: 1500,
    stock: 40,
    accent: '#475569',
    motif: 'pakol',
    description:
      'Rolled-brim woollen cap hand-made from warm, breathable Chitrali patti wool.',
  },
];

export const INITIAL_REVIEWS = [
  {
    id: 1,
    productId: 1,
    customerId: 'ayesha',
    rating: 5,
    comment: 'The cobalt blue glaze is even richer in person.',
    createdAt: '2026-12-20T10:15:00.000Z',
  },
  {
    id: 2,
    productId: 3,
    customerId: 'hamza',
    rating: 4,
    comment: 'Proper Peshawari quality, took a week to soften.',
    createdAt: '2026-12-21T14:30:00.000Z',
  },
  {
    id: 3,
    productId: 2,
    customerId: 'sana',
    rating: 5,
    comment: 'Colours did not run after washing. Authentic block print!',
    createdAt: '2026-12-22T09:05:00.000Z',
  },
  {
    id: 4,
    productId: 7,
    customerId: 'bilal',
    rating: 5,
    comment: 'Looks stunning in our drawing room at night.',
    createdAt: '2026-12-23T19:45:00.000Z',
  },
];
