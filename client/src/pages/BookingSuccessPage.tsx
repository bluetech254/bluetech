import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { getBookingById } from '../api/bookings';
import { Booking } from '../types';
import Loading from '../components/common/Loading';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import {
  CheckCircle, Clipboard, Smartphone, Settings,
  ArrowRight, MapPin, ChevronLeft,
} from 'lucide-react';
import toast from 'react-hot-toast';

export const BookingSuccessPage = () => {
  const navigate = useNavigate();
  const { bookingId } = useParams<{ bookingId: string }>();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!bookingId) return;
    getBookingById(bookingId)
      .then(data => setBooking(data))
      .catch(err => {
        console.error('Failed to load booking:', err);
        toast.error('Failed to load booking details.');
      })
      .finally(() => setLoading(false));
  }, [bookingId]);

  const copyBookingId = () => {
    if (!bookingId) return;
    navigator.clipboard.writeText(bookingId);
    toast.success('Booking reference copied!');
  };

  if (loading) return <Loading fullScreen message="Loading booking confirmation..." />;

  if (!booking) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <h2 className="text-xl font-bold text-red-600">Booking Not Found</h2>
        <p className="text-sm text-slate-500">We could not load your booking details.</p>
        <Link to="/" className="text-sm font-semibold text-blue-600 hover:underline">Return Home</Link>
      </div>
    );
  }

  const name = booking.full_name || '—';
  const device = [booking.device_type, booking.device_model].filter(Boolean).join(' ');
  const isPickup = booking.fulfillment_type === 'pickup';

  return (
    <div className="max-w-2xl mx-auto py-10 space-y-6 animate-fade-in text-left">

      {/* Hero */}
      <div className="bg-white border border-slate-100 rounded-3xl p-8 text-center shadow-lg space-y-5">
        <div className="w-20 h-20 bg-green-50 text-green-500 rounded-full flex items-center justify-center mx-auto shadow-inner">
          <CheckCircle className="w-11 h-11" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Repair Booking Confirmed!
          </h1>
          <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
            Your booking at <strong>Fixit Blue Technology</strong> has been submitted. We'll contact you to confirm the appointment.
          </p>
        </div>

        {/* Copyable reference */}
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 inline-flex flex-col sm:flex-row items-center justify-between gap-4 w-full max-w-md mx-auto text-left">
          <div className="space-y-0.5">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Booking Reference</span>
            <span className="font-mono font-bold text-slate-800 text-sm break-all">{bookingId}</span>
          </div>
          <button
            onClick={copyBookingId}
            className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 cursor-pointer transition-colors flex items-center shrink-0"
          >
            <Clipboard className="w-3.5 h-3.5 mr-1.5" />
            Copy Ref
          </button>
        </div>
      </div>

      {/* Device + Appointment details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Device info */}
        <Card className="p-6 space-y-4">
          <h3 className="font-bold text-slate-400 text-xs uppercase tracking-wider border-b border-slate-100 pb-2.5 flex items-center">
            <Smartphone className="w-4 h-4 text-blue-600 mr-2" />
            Device Details
          </h3>
          <div className="space-y-2.5 text-sm text-slate-600">
            <div>
              <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Customer</p>
              <p className="font-bold text-slate-800">{name}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Phone</p>
              <p className="font-semibold text-slate-700">{booking.phone_number}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Device</p>
              <p className="font-bold text-slate-800 capitalize">{device || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Issue Reported</p>
              <p className="leading-relaxed text-slate-700">"{booking.issue_description}"</p>
            </div>
          </div>
        </Card>

        {/* Fulfillment info */}
        <Card className="p-6 space-y-4">
          <h3 className="font-bold text-slate-400 text-xs uppercase tracking-wider border-b border-slate-100 pb-2.5 flex items-center">
            <MapPin className="w-4 h-4 text-blue-600 mr-2" />
            Fulfillment
          </h3>
          <div className="space-y-2.5 text-sm text-slate-600">
            <div>
              <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Type</p>
              <p className="font-bold text-slate-800 capitalize">
                {isPickup ? '🚐 Pickup — we collect from you' : '🏪 Drop-off — bring to our shop'}
              </p>
            </div>
            {isPickup && booking.pickup_address && (
              <div>
                <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Pickup Address</p>
                <p className="text-slate-700 leading-relaxed">{booking.pickup_address}</p>
              </div>
            )}
            {!isPickup && (
              <div>
                <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Our Location</p>
                <p className="text-slate-700 leading-relaxed">1KM behind Kenyatta University, Nairobi</p>
              </div>
            )}
            <div className="pt-1 flex items-center justify-between">
              <span className="font-bold text-xs text-slate-400 uppercase tracking-wider">Status</span>
              <Badge variant="info" className="capitalize">{booking.status}</Badge>
            </div>
          </div>
        </Card>
      </div>

      {/* What happens next */}
      <Card className="p-6 space-y-4">
        <h3 className="font-bold text-slate-400 text-xs uppercase tracking-wider border-b border-slate-100 pb-2.5 flex items-center">
          <Settings className="w-4 h-4 text-blue-600 mr-2" />
          What Happens Next
        </h3>
        <ol className="relative border-l border-slate-200 ml-4 space-y-5 text-sm text-slate-600">
          {[
            {
              title: 'SMS Confirmation',
              desc: 'Our team will confirm your booking and appointment slot via SMS.',
            },
            {
              title: isPickup ? 'We Collect Your Device' : 'Drop Off Your Device',
              desc: isPickup
                ? `A rider will come to ${booking.pickup_address || 'your address'} to pick up your device.`
                : 'Bring your device to our Nairobi workshop. No appointment needed once confirmed.',
            },
            {
              title: 'Diagnosis & Repair',
              desc: 'Our technicians diagnose and repair your device. You\'ll receive SMS updates at every step.',
            },
            {
              title: 'Collection / Re-delivery',
              desc: 'Once repaired and tested, your device is returned to you.',
            },
          ].map((step, i) => (
            <li key={i} className="pl-6 relative">
              <span className="absolute left-0 top-0.5 -ml-[29px] w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-[10px] flex items-center justify-center">
                {i + 1}
              </span>
              <p className="font-bold text-slate-900">{step.title}</p>
              <p className="text-xs text-slate-500 mt-0.5">{step.desc}</p>
            </li>
          ))}
        </ol>
      </Card>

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
          onClick={() => navigate(`/track-order?type=repair&id=${bookingId}`)}
          rightIcon={<ArrowRight className="w-4 h-4" />}
          className="py-3 px-6 font-bold"
        >
          Track Repair Progress
        </Button>
      </div>
    </div>
  );
};

export default BookingSuccessPage;
