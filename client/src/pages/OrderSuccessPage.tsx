import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { getOrderById } from '../api/orders';
import { Order } from '../types';
import { formatCurrency } from '../utils/formatters';
import Loading from '../components/common/Loading';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import {
  CheckCircle, Truck, Clipboard, ShieldCheck, CreditCard,
  ArrowRight, ChevronLeft, Package,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { trackCartEvent } from '../lib/analytics';

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash_on_delivery: 'Cash on Delivery',
  mpesa:            'M-Pesa',
  paystack:         'Card (Paystack)',
  points_only:      'Loyalty Points',
};

export const OrderSuccessPage = () => {
  const navigate = useNavigate();
  const { orderId } = useParams<{ orderId: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orderId) return;
    getOrderById(orderId)
      .then(data => {
        setOrder(data);
        trackCartEvent({
          event_type: 'checkout_completed',
          value_kes: Number(data?.total_amount) || undefined,
        });
      })
      .catch(err => {
        console.error('Failed to load order:', err);
        toast.error('Failed to load order details.');
      })
      .finally(() => setLoading(false));
  }, [orderId]);

  const copyOrderId = () => {
    if (!orderId) return;
    navigator.clipboard.writeText(orderId);
    toast.success('Order ID copied!');
  };

  if (loading) return <Loading fullScreen message="Loading order confirmation..." />;

  if (!order) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <h2 className="text-xl font-bold text-red-600">Order Not Found</h2>
        <p className="text-sm text-slate-500">We could not load your order details.</p>
        <Link to="/" className="text-sm font-semibold text-blue-600 hover:underline">Return Home</Link>
      </div>
    );
  }

  const name = order.full_name || order.customer_name || '—';
  const items = order.order_items || [];

  return (
    <div className="max-w-2xl mx-auto py-10 space-y-6 animate-fade-in text-left">

      {/* Hero */}
      <div className="bg-white border border-slate-100 rounded-3xl p-8 text-center shadow-lg space-y-5">
        <div className="w-20 h-20 bg-green-50 text-green-500 rounded-full flex items-center justify-center mx-auto shadow-inner">
          <CheckCircle className="w-11 h-11" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Order Placed Successfully!
          </h1>
          <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
            Thank you for shopping at <strong>Fixit Blue Technology</strong>. Your order is registered and being prepared for dispatch.
          </p>
        </div>

        {/* Copyable ID */}
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 inline-flex flex-col sm:flex-row items-center justify-between gap-4 w-full max-w-md mx-auto text-left">
          <div className="space-y-0.5">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Order Tracking ID</span>
            <span className="font-mono font-bold text-slate-800 text-sm break-all">{orderId}</span>
          </div>
          <button
            onClick={copyOrderId}
            className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 cursor-pointer transition-colors flex items-center shrink-0"
          >
            <Clipboard className="w-3.5 h-3.5 mr-1.5" />
            Copy ID
          </button>
        </div>
      </div>

      {/* Items ordered */}
      {items.length > 0 && (
        <Card className="p-6 space-y-4">
          <h3 className="font-bold text-slate-400 text-xs uppercase tracking-wider border-b border-slate-100 pb-2.5 flex items-center">
            <Package className="w-4 h-4 text-blue-600 mr-2" />
            Items Ordered
          </h3>
          <div className="divide-y divide-slate-50">
            {items.map((item, i) => (
              <div key={item.id ?? i} className="flex items-center justify-between py-2.5 text-sm">
                <div className="space-y-0.5">
                  <p className="font-semibold text-slate-800">{item.product_title}</p>
                  <p className="text-xs text-slate-400">Qty: {item.quantity} × {formatCurrency(item.unit_price)}</p>
                </div>
                <span className="font-bold text-slate-900">{formatCurrency(item.total_price)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Shipping + Receipt side by side */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-6 space-y-4">
          <h3 className="font-bold text-slate-400 text-xs uppercase tracking-wider border-b border-slate-100 pb-2.5 flex items-center">
            <Truck className="w-4 h-4 text-blue-600 mr-2" />
            Shipping Destination
          </h3>
          <div className="space-y-2 text-sm text-slate-600">
            <p><strong className="text-slate-800">Recipient:</strong> {name}</p>
            <p><strong className="text-slate-800">Phone:</strong> {order.phone_number}</p>
            {order.email && <p><strong className="text-slate-800">Email:</strong> {order.email}</p>}
            <p><strong className="text-slate-800">Zone:</strong> {order.delivery_zone}</p>
            <p className="leading-relaxed"><strong className="text-slate-800">Address:</strong> {order.delivery_address}</p>
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <h3 className="font-bold text-slate-400 text-xs uppercase tracking-wider border-b border-slate-100 pb-2.5 flex items-center">
            <CreditCard className="w-4 h-4 text-blue-600 mr-2" />
            Receipt
          </h3>
          <div className="space-y-3 text-sm text-slate-600">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span className="font-bold text-slate-900">{formatCurrency(order.subtotal)}</span>
            </div>
            {(order.points_discount ?? 0) > 0 && (
              <div className="flex justify-between text-green-700">
                <span>Points discount:</span>
                <span className="font-bold">− {formatCurrency(order.points_discount!)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Delivery:</span>
              <span className="font-bold text-slate-900">{formatCurrency(order.delivery_fee)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-2.5 font-black text-slate-900">
              <span>Total:</span>
              <span className="text-blue-600 text-base">{formatCurrency(order.total_amount)}</span>
            </div>
            <div className="flex justify-between">
              <span>Payment:</span>
              <span className="font-semibold text-slate-700">
                {PAYMENT_METHOD_LABELS[order.payment_method] ?? order.payment_method}
              </span>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="font-bold">Status:</span>
              <Badge variant={order.payment_status === 'paid' ? 'success' : 'warning'}>
                {order.payment_status === 'paid' ? 'Paid' : 'Pending Payment'}
              </Badge>
            </div>
          </div>
        </Card>
      </div>

      {/* M-Pesa reminder */}
      {order.payment_method === 'mpesa' && order.payment_status !== 'paid' && (
        <Card className="p-6 bg-green-50 border-green-100 text-green-800 text-sm space-y-2.5">
          <h3 className="font-bold text-base flex items-center">
            <ShieldCheck className="w-5 h-5 text-green-600 mr-2" />
            M-Pesa Payment Reminder
          </h3>
          <p>Approve the STK prompt sent to your phone to complete payment:</p>
          <div className="p-3 bg-white/70 rounded-xl space-y-1 text-slate-800 text-sm inline-block">
            <p>Phone: <strong>{order.phone_number}</strong></p>
            <p>Amount: <strong>{formatCurrency(order.total_amount)}</strong></p>
          </div>
        </Card>
      )}

      {/* CTAs */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 border-t border-slate-100 pt-6">
        <Link
          to="/"
          className="text-sm font-bold text-slate-500 hover:text-slate-800 flex items-center justify-center sm:justify-start"
        >
          <ChevronLeft className="w-4 h-4 mr-1" />
          Back to Store
        </Link>
        <Button
          variant="primary"
          onClick={() => navigate(`/track-order?type=order&id=${orderId}`)}
          rightIcon={<ArrowRight className="w-4 h-4" />}
          className="py-3 px-6 font-bold"
        >
          Track Shipment
        </Button>
      </div>
    </div>
  );
};

export default OrderSuccessPage;
