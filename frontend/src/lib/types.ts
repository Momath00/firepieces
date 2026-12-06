export type Category = {
  id: number;
  name: string;
  name_en?: string;
  slug: string;
  parent: number | null;
  description: string;
  description_en?: string;
  icon: string;
  position: number;
  product_count?: number;
};

export type Brand = { id: number; name: string; slug: string; logo: string | null; website: string; product_count?: number };

export type System = {
  id: number;
  name: string;
  slug: string;
  brand: number | null;
  brand_name: string | null;
  description: string;
  product_count?: number;
};

export type ProductImage = { id: number; image: string; alt: string; position: number };

export type ProductSummary = {
  id: number;
  name: string;
  slug: string;
  sku: string;
  mpn: string;
  short_description: string;
  price: string;
  compare_at_price: string | null;
  stock: number;
  in_stock: boolean;
  pack_size: number;
  is_featured: boolean;
  category: Category;
  brand: Brand | null;
  image: string | null;
  image_hover: string | null;
  image_count: number;
  gallery: { id: number; image: string; alt: string }[];
};

export type ProductDetail = ProductSummary & {
  description: string;
  specs: Record<string, string>;
  images: ProductImage[];
  systems: System[];
  weight_kg: string | null;
};

export type Paginated<T> = { count: number; next: string | null; previous: string | null; results: T[] };

export type OrderStatus = "pending" | "paid" | "processing" | "shipped" | "delivered" | "cancelled";

export type OrderItem = {
  id: number;
  product: number | null;
  product_slug: string | null;
  name: string;
  sku: string;
  unit_price: string;
  quantity: number;
  line_total: string;
};

export type Order = {
  id: number;
  number: string;
  status: OrderStatus;
  status_display: string;
  customer_name: string;
  first_name: string;
  last_name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  province: string;
  postal_code: string;
  country: string;
  notes: string;
  subtotal: string;
  shipping: string;
  tax_tps: string;
  tax_tvq: string;
  total: string;
  tracking_number: string;
  paid_at: string | null;
  payment_intent_id: string;
  customer_id: number | null;
  card_brand: string;
  card_last4: string;
  payment_error: string;
  refunded_at: string | null;
  items: OrderItem[];
  created_at: string;
  updated_at: string;
};

export type Totals = { subtotal: string; shipping: string; tax_tps: string; tax_tvq: string; total: string };

export type AdminProduct = {
  id: number;
  name: string;
  name_en: string;
  slug: string;
  sku: string;
  mpn: string;
  category: number;
  category_name: string;
  brand: number | null;
  brand_name: string | null;
  systems: number[];
  short_description: string;
  short_description_en: string;
  description: string;
  description_en: string;
  specs: Record<string, string>;
  specs_en: Record<string, string>;
  price: string;
  compare_at_price: string | null;
  stock: number;
  low_stock_threshold: number;
  is_low_stock: boolean;
  pack_size: number;
  weight_kg: string | null;
  is_active: boolean;
  is_featured: boolean;
  images: ProductImage[];
  created_at: string;
  updated_at: string;
};

export type Stats = {
  period_days: number;
  revenue: string | number;
  revenue_growth: number | null;
  orders: number;
  orders_growth: number | null;
  average_order: string | number;
  pending_orders: number;
  new_customers: number;
  products_active: number;
  out_of_stock: number;
  series: { date: string; revenue: string | number; orders: number }[];
  status_breakdown: { status: OrderStatus; count: number }[];
  top_products: { product_id: number | null; name: string; sku: string; units: number; revenue: string | number }[];
  low_stock: { id: number; name: string; sku: string; stock: number; threshold: number }[];
  recent_orders: Order[];
};

export type Account = {
  id: number;
  email: string;
  username: string;
  is_staff: boolean;
  first_name: string;
  last_name: string;
  company: string;
  phone: string;
  address: string;
  city: string;
  province: string;
  postal_code: string;
  country: string;
  language: "fr" | "en";
  email_verified: boolean;
};

export type Customer = {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  company: string;
  phone: string;
  city: string;
  province: string;
  date_joined: string;
  is_active: boolean;
  orders_count: number;
  total_spent: string | number;
  last_order: string | null;
};

export type CustomerDetail = Customer & { address: string; postal_code: string; country: string; language: string; orders: Order[] };

export type PaymentSession = {
  order: Order;
  payment: { client_secret: string; publishable_key: string; amount: number; currency: string };
};
