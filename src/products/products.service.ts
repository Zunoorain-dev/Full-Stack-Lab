import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Page } from '../common/interceptors/response.interceptor';
import { StoreService, Product } from '../store/store.service';
import { CreateProductDto, ProductQueryDto, UpdateProductDto } from './dto/product.dto';

@Injectable()
export class ProductsService {
  constructor(private readonly store: StoreService) {}

  private withRating(product: Product) {
    const reviews = this.store.reviews.filter((r) => r.productId === product.id);
    const rating = reviews.length ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10 : 0;
    return { ...product, inStock: product.stock > 0, rating, reviewCount: reviews.length };
  }

  findAll(query: ProductQueryDto) {
    const { q, category, minPrice, maxPrice, inStock, sort = 'newest', page = 1, limit = 6 } = query;
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      throw new BadRequestException('minPrice cannot be greater than maxPrice');
    }
    const term = q?.toLowerCase();

    let list = this.store.products
      .filter(
        (p) =>
          (!term || `${p.name} ${p.origin} ${p.description}`.toLowerCase().includes(term)) &&
          (!category || p.category === category) &&
          (minPrice === undefined || p.price >= minPrice) &&
          (maxPrice === undefined || p.price <= maxPrice) &&
          (!inStock || p.stock > 0)
      )
      .map((p) => this.withRating(p));

    const sorters: Record<string, (a: (typeof list)[0], b: (typeof list)[0]) => number> = {
      newest: (a, b) => b.id - a.id,
      price: (a, b) => a.price - b.price,
      '-price': (a, b) => b.price - a.price,
      name: (a, b) => a.name.localeCompare(b.name),
      rating: (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount
    };
    list = [...list].sort(sorters[sort]);

    const total = list.length;
    const items = list.slice((page - 1) * limit, page * limit);
    return new Page(items, { total, page, limit, pages: Math.max(Math.ceil(total / limit), 1) });
  }

  categories() {
    const counts = new Map<string, { category: string; products: number; fromPrice: number }>();
    for (const p of this.store.products) {
      const entry = counts.get(p.category) ?? { category: p.category, products: 0, fromPrice: p.price };
      entry.products++;
      entry.fromPrice = Math.min(entry.fromPrice, p.price);
      counts.set(p.category, entry);
    }
    return [...counts.values()].sort((a, b) => a.category.localeCompare(b.category));
  }

  findOne(id: number) {
    const product = this.store.products.find((p) => p.id === id);
    if (!product) throw new NotFoundException(`Product ${id} was not found`);
    return product;
  }

  details(id: number) {
    return this.withRating(this.findOne(id));
  }

  create(dto: CreateProductDto) {
    if (this.store.products.some((p) => p.name.toLowerCase() === dto.name.toLowerCase())) {
      throw new ConflictException(`A product called "${dto.name}" already exists`);
    }
    return this.withRating(this.store.addProduct({ description: '', image: null, ...dto }));
  }

  update(id: number, dto: UpdateProductDto) {
    const product = this.findOne(id);
    if (Object.keys(dto).length === 0) throw new BadRequestException('Send at least one field to change');
    if (dto.name && this.store.products.some((p) => p.id !== id && p.name.toLowerCase() === dto.name!.toLowerCase())) {
      throw new ConflictException(`A product called "${dto.name}" already exists`);
    }
    Object.assign(product, dto);
    return this.withRating(product);
  }

  remove(id: number) {
    const product = this.findOne(id);
    const inOpenOrder = this.store.orders.some(
      (o) => ['pending', 'confirmed', 'shipped'].includes(o.status) && o.items.some((i) => i.productId === id)
    );
    if (inOpenOrder) throw new ConflictException(`${product.name} is part of an open order and cannot be deleted`);

    this.store.products = this.store.products.filter((p) => p.id !== id);
    this.store.reviews = this.store.reviews.filter((r) => r.productId !== id);
    this.store.carts.forEach((cart) => cart.delete(id));
    return product;
  }
}
