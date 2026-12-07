// Product
export interface Product {
  id: string;
  title?: string;
  name?: string;
  description: string;
  price: number;
  category?: string;
  brand?: string;
  image_url?: string;
  images?: string[];
  stock_quantity: number;
  is_active?: boolean;
  specifications?: Record<string, string> | string;
  created_at: string;
  updated_at?: string;
  // Section flags
  is_featured?: boolean;
  is_discounted?: boolean;
  discount_percent?: number;
  is_flash_sale?: boolean;
  flash_sale_ends_at?: string;
  is_new_arrival?: boolean;
  is_best_seller?: boolean;
  is_trending?: boolean;
  is_clearance?: boolean;
  is_refurbished?: boolean;
  is_pre_order?: boolean;
  is_back_in_stock?: boolean;
  is_editors_choice?: boolean;
  is_weekly_deal?: boolean;
  is_coming_soon?: boolean;
}

// Service
export interface RepairService {
  id: string;
  name: string;
  description: string;
  category: string;
  estimated_duration: string;
  warranty_period?: string;
  image_url?: string;
  image?: string;
  created_at: string;
}

// Order
export interface Order {
  id: string;
  order_number?: string;
  full_name: string;
  customer_name?: string;  // alias — API returns full_name
  phone_number: string;
  email?: string;
  delivery_address: string;
  delivery_zone: string;
  order_items: OrderItem[];
  subtotal: number;
  delivery_fee: number;
  points_discount?: number;
  total_amount: number;
  payment_method: 'mpesa' | 'cash_on_delivery' | 'points_only';
  payment_status: 'paid' | 'unpaid' | 'pending';
  status: 'pending' | 'confirmed' | 'processing' | 'dispatched' | 'delivered' | 'completed' | 'cancelled';
  points_redeemed?: number;
  notes?: string;
  created_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  product_title: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

// Booking
export interface Booking {
  id: string;
  full_name: string;
  phone_number: string;
  device_type: string;
  device_model?: string;
  issue_description: string;
  fulfillment_type: 'dropoff' | 'pickup';
  pickup_address?: string;
  status: 'pending' | 'confirmed' | 'picked_up' | 'in_diagnosis' | 'in_repair' | 'ready' | 'completed' | 'cancelled';
  user_id?: string;
  notes?: string;
  created_at: string;
}

// User
export interface User {
  id: string;
  full_name: string;
  email: string;
  phone_number: string;
  points?: number;
  referral_code?: string;
  created_at: string;
}

// Delivery Zone
export interface DeliveryZone {
  id: string;
  zone_name: string;
  delivery_fee: number;
  is_active: boolean;
  created_at?: string;
}

// Cart Item
export interface CartItem {
  product: Product;
  quantity: number;
}
