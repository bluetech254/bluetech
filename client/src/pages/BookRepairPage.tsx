import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { getRepairServiceById } from '../api/services';
import { createBooking } from '../api/bookings';
import { RepairService } from '../types';
import { bookingSchema } from '../utils/validation';
import Loading from '../components/common/Loading';
import Input from '../components/common/Input';
import Select from '../components/common/Select';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import { ChevronLeft, Calendar, User, Smartphone, Laptop, Tv, Camera, Speaker, Cpu, AlertCircle, FileText, CheckCircle, ShieldAlert, Loader2, ChevronRight, Search, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { buildBookingMessage, openWhatsApp } from '../utils/whatsapp';

const DEVICE_CATEGORIES = [
  { type: 'phone',   label: 'Phone',   icon: Smartphone },
  { type: 'laptop',  label: 'Laptop',  icon: Laptop },
  { type: 'tv',      label: 'TV',      icon: Tv },
  { type: 'camera',  label: 'Camera',  icon: Camera },
  { type: 'speaker', label: 'Speaker', icon: Speaker },
  { type: 'gadget',  label: 'Gadget',  icon: Cpu },
];

import { API_BASE_URL } from '../utils/constants';
const API_BASE = API_BASE_URL;

export const BookRepairPage = () => {
  const { serviceId } = useParams<{ serviceId: string }>();
  const navigate = useNavigate();
  const [service, setService] = useState<RepairService | null>(null);
  const [loadingService, setLoadingService] = useState(!!serviceId); // only show loading if there's a serviceId to fetch
  const [submitting, setSubmitting] = useState(false);

  // Device selection state — progressive: category → brand → model
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [brands, setBrands] = useState<any[]>([]);
  const [models, setModels] = useState<any[]>([]);
  const [selectedBrand, setSelectedBrand] = useState<any>(null);
  const [selectedModel, setSelectedModel] = useState<any>(null);
  const [loadingBrands, setLoadingBrands] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelSearch, setModelSearch] = useState('');
  const [fulfillmentType, setFulfillmentType] = useState<'dropoff' | 'pickup'>('dropoff');
  const [pickupAddress, setPickupAddress] = useState('');
  const [fulfillmentError, setFulfillmentError] = useState('');

  const [paymentModal, setPaymentModal] = useState<{
    bookingId: string; amount: number; email: string; reference: string; servicePrice: number;
  } | null>(null);

  const tomorrowStr = new Date(Date.now() + 86400000).toISOString().split('T')[0];

  useEffect(() => {
    if (!serviceId) return;
    getRepairServiceById(serviceId)
      .then(setService)
      .catch(() => { toast.error('Service not found.'); navigate('/services'); })
      .finally(() => setLoadingService(false));

    // brands loaded on category select, not here
  }, [serviceId, navigate]);

  const handleCategorySelect = async (type: string) => {
    setSelectedCategory(type);
    setSelectedBrand(null);
    setSelectedModel(null);
    setBrands([]);
    setModels([]);
    setLoadingBrands(true);
    try {
      const r = await fetch(`${API_BASE}/devices/brands?device_type=${type}`);
      const d = await r.json();
      setBrands(d.data ?? []);
    } catch {}
    finally { setLoadingBrands(false); }
  };

  const handleBrandSelect = async (brand: any, category: string | null) => {
    setSelectedBrand(brand);
    setSelectedModel(null);
    setModels([]);
    setModelSearch('');
    setLoadingModels(true);
    try {
      const categoryParam = category ? `?device_type=${category}` : '';
      const modelsRes = await fetch(`${API_BASE}/devices/brands/${brand.id}/models${categoryParam}`).then(r => r.json());
      setModels(modelsRes.data ?? []);
    } catch (e) { console.error('Brand select error:', e); }
    finally { setLoadingModels(false); }
  };

  const handleModelSelect = async (model: any) => {
    setSelectedModel(model);
  };

  const { register, handleSubmit, watch, formState: { errors } } = useForm({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      customer_name: '', customer_phone: '', customer_email: '',
      device_brand: '', device_model: '', issue_description: '',
      preferred_date: tomorrowStr, preferred_time: '', notes: '', terms_accepted: false,
    }
  });

  const onSubmit = async (formData: any) => {
    setSubmitting(true);
    const toastId = toast.loading('Submitting your repair booking...');
    try {
      let phoneNumber = formData.customer_phone.trim();
      if (phoneNumber.startsWith('0')) phoneNumber = phoneNumber.substring(1);
      if (!phoneNumber.startsWith('254')) phoneNumber = '254' + phoneNumber;

      if (fulfillmentType === 'pickup' && pickupAddress.trim().length < 10) {
        toast.error('Please provide a pickup address (min 10 chars) for pickup service.', { id: toastId });
        setFulfillmentError('Pickup address is required for pickup (min 10 chars).');
        setSubmitting(false);
        return;
      }
      setFulfillmentError('');

      const response = await createBooking({
        full_name: formData.customer_name,
        phone_number: phoneNumber,
        device_type: selectedBrand?.name ?? formData.device_brand,
        device_model: (selectedModel?.name ?? formData.device_model) || undefined,
        issue_description: formData.issue_description,
        fulfillment_type: fulfillmentType,
        pickup_address: fulfillmentType === 'pickup' ? pickupAddress.trim() : undefined,
      });

      toast.success(
        fulfillmentType === 'pickup'
          ? 'Booking created! We will pick up your device (KSH 5 pickup fee).'
          : 'Booking created! Please drop off your device at the shop.',
        { id: toastId }
      );
      navigate(`/booking-success/${response.id}`);
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      let msg = 'Failed to submit booking.';
      if (typeof detail === 'string') {
        msg = detail;
      } else if (Array.isArray(detail) && detail.length > 0) {
        const first = detail[0];
        const field = first.loc?.slice(-1)[0] ?? '';
        msg = field ? `${field}: ${first.msg}` : first.msg;
      } else if (err.response?.data?.message) {
        msg = err.response.data.message;
      }
      toast.error(msg, { id: toastId });
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    document.body.style.overflow = paymentModal ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, []);

  if (loadingService) return <Loading fullScreen message="Loading service details..." />;

  return (
    <div className="space-y-6 py-4 sm:py-6 animate-fade-in text-left">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
        <h1 className="text-xl sm:text-3xl font-extrabold text-slate-900 mt-1">Book Tech Repair</h1>
        <Link to="/services" className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center">
          <ChevronLeft className="w-4 h-4 mr-1" />Back to Services
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

        {/* Service Summary */}
        <div className="lg:col-span-1 lg:order-2 lg:sticky lg:top-24">
          <Card className="p-4 sm:p-6 border border-slate-100 bg-white space-y-4">
            <h3 className="font-bold text-slate-400 text-xs border-b border-slate-100 pb-3">Repair Summary</h3>
            <div className="space-y-1">
              <h4 className="font-extrabold text-slate-900 text-base leading-tight">
                {service?.name ?? 'General Repair Booking'}
              </h4>
              {service?.category && (
                <span className="inline-block bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-0.5 rounded-md capitalize">{service.category}</span>
              )}
            </div>
            <div className="border-t border-b border-slate-100 py-3 space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-500">Duration</span>
                <span className="font-bold text-slate-800">{service?.estimated_duration || '1–3 Hours'}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-500">Warranty</span>
                <span className="font-bold text-slate-800">{service?.warranty_period || '90 Days'}</span>
              </div>
            </div>
            {selectedBrand && (
              <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1">
                <p className="font-bold text-slate-600">Selected Device</p>
                <p className="text-slate-800">{selectedBrand.name} {selectedModel ? `· ${selectedModel.name}` : ''}</p>
              </div>
            )}
            <ul className="space-y-2 text-xs text-slate-600">
              {['Free full diagnostics','Genuine OEM-grade parts','Certified inspection & test'].map(item => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle className="w-3.5 h-3.5 text-green-500 flex-shrink-0 mt-0.5" />{item}
                </li>
              ))}
            </ul>
            <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl flex items-start gap-2 text-[11px] text-blue-800 leading-relaxed">
              <ShieldAlert className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
              No diagnostics fees if repair is completed in our workshop.
            </div>
          </Card>
        </div>

        {/* Form */}
        <div className="lg:col-span-2 lg:order-1 space-y-4">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">

            {/* Step 1: Device */}
            <Card className="p-4 sm:p-6 space-y-4">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-blue-600" />Step 1: Select Your Device
              </h2>

              {/* Selected device breadcrumb */}
              {(selectedCategory || selectedBrand) && (
                <div className="flex items-center gap-1.5 text-xs text-slate-500 flex-wrap">
                  {selectedCategory && (
                    <button type="button" onClick={() => { setSelectedCategory(null); setSelectedBrand(null); setSelectedModel(null); setBrands([]); setModels([]); }}
                      className="text-blue-600 font-semibold hover:underline">
                      {DEVICE_CATEGORIES.find(c => c.type === selectedCategory)?.label}
                    </button>
                  )}
                  {selectedBrand && (
                    <>
                      <ChevronRight className="w-3 h-3" />
                      <button type="button" onClick={() => { setSelectedBrand(null); setSelectedModel(null); setModels([]); }}
                        className="text-blue-600 font-semibold hover:underline">
                        {selectedBrand.name}
                      </button>
                    </>
                  )}
                  {selectedModel && (
                    <>
                      <ChevronRight className="w-3 h-3" />
                      <span className="font-semibold text-slate-700">{selectedModel.name}</span>
                    </>
                  )}
                </div>
              )}

              {/* Step A: Device category */}
              {!selectedCategory && (
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-3">What type of device? <span className="text-red-500">*</span></p>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {DEVICE_CATEGORIES.map(({ type, label, icon: Icon }) => (
                      <button key={type} type="button" onClick={() => handleCategorySelect(type)}
                        className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border-2 border-slate-100 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-600 hover:bg-blue-50 transition-all">
                        <Icon className="w-5 h-5" />
                        <span className="text-[11px] font-bold">{label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Step B: Brand picker */}
              {selectedCategory && !selectedBrand && (
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-3">Select Brand <span className="text-red-500">*</span></p>
                  {loadingBrands ? (
                    <div className="flex items-center gap-2 text-sm text-slate-400"><Loader2 className="w-4 h-4 animate-spin" />Loading brands...</div>
                  ) : brands.length === 0 ? (
                    <p className="text-sm text-slate-400">No brands found for this category.</p>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                      {brands.map(brand => (
                        <button key={brand.id} type="button" onClick={() => handleBrandSelect(brand, selectedCategory)}
                          className="px-2 py-2.5 rounded-xl border-2 border-slate-100 bg-white text-xs font-bold text-slate-600 hover:border-blue-300 hover:text-blue-600 hover:bg-blue-50 transition-all truncate text-center">
                          {brand.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Step C: Model picker with search */}
              {selectedBrand && (
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-2">
                    {selectedBrand.name} Model <span className="text-red-500">*</span>
                  </p>
                  {loadingModels ? (
                    <div className="flex items-center gap-2 text-sm text-slate-400">
                      <Loader2 className="w-4 h-4 animate-spin" />Loading models...
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {/* Search input — always visible once a brand is chosen */}
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        <input
                          type="text"
                          value={modelSearch}
                          onChange={e => { setModelSearch(e.target.value); setSelectedModel(null); }}
                          placeholder={selectedModel ? selectedModel.name : `Search ${selectedBrand.name} models...`}
                          className="w-full pl-9 pr-4 py-2.5 border-2 border-slate-200 focus:border-blue-500 rounded-lg outline-none text-sm bg-white"
                        />
                        {(modelSearch || selectedModel) && (
                          <button
                            type="button"
                            onClick={() => { setModelSearch(''); setSelectedModel(null); }}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Selected model badge — shown below search when a model is picked and not actively searching */}
                      {selectedModel && !modelSearch && (
                        <div className="flex items-center gap-2 px-3 py-2 bg-blue-50 border-2 border-blue-400 rounded-lg">
                          <CheckCircle className="w-4 h-4 text-blue-500 shrink-0" />
                          <span className="text-sm font-semibold text-blue-700 flex-1">
                            {selectedModel.name}{selectedModel.release_year ? ` (${selectedModel.release_year})` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => { setSelectedModel(null); setModelSearch(''); }}
                            className="text-blue-400 hover:text-blue-700"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      {/* Filtered model list — shown when searching or no model selected yet */}
                      {(!selectedModel || modelSearch) && (() => {
                        const filtered = models.filter(m =>
                          m.name.toLowerCase().includes(modelSearch.toLowerCase())
                        );
                        return (
                          <div className="max-h-52 overflow-y-auto rounded-lg border-2 border-slate-100 divide-y divide-slate-50">
                            {filtered.length === 0 ? (
                              <p className="text-sm text-slate-400 text-center py-4">
                                No models match &quot;{modelSearch}&quot;
                              </p>
                            ) : (
                              filtered.map(m => (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => { handleModelSelect(m); setModelSearch(''); }}
                                  className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
                                    selectedModel?.id === m.id
                                      ? 'bg-blue-50 text-blue-700 font-semibold'
                                      : 'text-slate-700 hover:bg-slate-50'
                                  }`}
                                >
                                  {m.name}
                                  {m.release_year && (
                                    <span className="ml-1.5 text-xs text-slate-400">({m.release_year})</span>
                                  )}
                                </button>
                              ))
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}

              {/* Issue description */}
              <div>
                <label htmlFor="issue_description" className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Issue Description <span className="text-red-500">*</span>
                </label>
                <textarea id="issue_description" rows={3}
                  placeholder="Describe the problem — cracked screen, won't charge, water damage..."
                  className={`w-full py-3 px-4 border-2 rounded-lg outline-none transition-all text-sm bg-white ${
                    errors.issue_description ? 'border-red-500' : 'border-slate-200 focus:border-blue-500'
                  }`}
                  {...register('issue_description')}
                />
                {errors.issue_description && (
                  <div className="flex items-center text-red-600 text-xs mt-1 gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />{String(errors.issue_description.message)}
                  </div>
                )}
              </div>
            </Card>

            {/* Step 2: Contact */}
            <Card className="p-4 sm:p-6 space-y-4">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
                <User className="w-4 h-4 text-blue-600" />Step 2: How will we get your device?
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => { setFulfillmentType('dropoff'); setFulfillmentError(''); }}
                  className={`p-4 rounded-xl border-2 text-left transition-all ${fulfillmentType === 'dropoff' ? 'border-blue-500 bg-blue-50' : 'border-slate-100 hover:border-blue-300'}`}
                >
                  <p className="text-sm font-black text-slate-900">Drop-off at shop</p>
                  <p className="text-xs text-slate-500 mt-1">You bring your device to us — no delivery fee.</p>
                  <p className="text-xs font-bold text-blue-600 mt-2">Free · Service only</p>
                </button>
                <button
                  type="button"
                  onClick={() => { setFulfillmentType('pickup'); setFulfillmentError(''); }}
                  className={`p-4 rounded-xl border-2 text-left transition-all ${fulfillmentType === 'pickup' ? 'border-blue-500 bg-blue-50' : 'border-slate-100 hover:border-blue-300'}`}
                >
                  <p className="text-sm font-black text-slate-900">Pickup from you</p>
                  <p className="text-xs text-slate-500 mt-1">We collect your device from your address.</p>
                  <p className="text-xs font-bold text-blue-600 mt-2">KSH 5 pickup fee</p>
                </button>
              </div>
              {fulfillmentType === 'pickup' && (
                <div>
                  <label htmlFor="pickup_address" className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Pickup Address <span className="text-red-500">*</span>
                  </label>
                  <textarea id="pickup_address" rows={2}
                    value={pickupAddress}
                    onChange={e => setPickupAddress(e.target.value)}
                    placeholder="E.g. Nairobi CBD, Kimathi Street, Fixit Blue Technology Building, Floor 2..."
                    className="w-full py-3 px-4 border-2 border-slate-200 focus:border-blue-500 rounded-lg outline-none text-sm bg-white"
                  />
                  {fulfillmentError && <p className="text-red-600 text-xs mt-1">{fulfillmentError}</p>}
                </div>
              )}
            </Card>

            {/* Step 3: Contact */}
            <Card className="p-4 sm:p-6 space-y-4">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
                <User className="w-4 h-4 text-blue-600" />Step 3: Contact Information
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input id="customer_name" label="Full Name (required)" placeholder="e.g. Dennis Mutua"
                  error={errors.customer_name?.message} {...register('customer_name')} />
                <Input id="customer_phone" label="Phone Number (required)" placeholder="07XXXXXXXX"
                  error={errors.customer_phone?.message} {...register('customer_phone')} />
              </div>
              <Input id="customer_email" label="Email Address (optional)" type="email"
                placeholder="e.g. dennis@example.com"
                error={errors.customer_email?.message} {...register('customer_email')} />
            </Card>

            {/* Step 4: Appointment */}
            <Card className="p-4 sm:p-6 space-y-4">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-600" />Step 4: Appointment
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input id="preferred_date" type="date" min={tomorrowStr} label="Preferred Date (required)"
                  error={errors.preferred_date?.message} {...register('preferred_date')} />
                <Select id="preferred_time" label="Time Slot (required)" placeholder="-- Choose Time --"
                  error={errors.preferred_time?.message}
                  options={[
                    { value: 'Morning', label: 'Morning (08:00 AM – 12:00 PM)' },
                    { value: 'Afternoon', label: 'Afternoon (12:00 PM – 04:00 PM)' },
                    { value: 'Evening', label: 'Evening (04:00 PM – 08:00 PM)' },
                  ]}
                  {...register('preferred_time')}
                />
              </div>
              <div>
                <label htmlFor="notes" className="block text-sm font-semibold text-slate-700 mb-1.5">Additional Notes (optional)</label>
                <textarea id="notes" rows={2}
                  placeholder="E.g. Call before coming, urgent, prefer home pickup..."
                  className="w-full py-3 px-4 border-2 border-slate-200 focus:border-blue-500 rounded-lg outline-none text-sm bg-white"
                  {...register('notes')}
                />
              </div>
            </Card>

            {/* Step 5: Submit */}
            <Card className="p-4 sm:p-6 space-y-4">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600" />Step 5: Confirm Booking
              </h2>
              <div className="flex items-start gap-3">
                <input type="checkbox" id="terms_accepted"
                  className="w-4 h-4 text-blue-600 border-slate-200 rounded mt-0.5 cursor-pointer flex-shrink-0"
                  {...register('terms_accepted')}
                />
                <label htmlFor="terms_accepted" className="text-xs text-slate-600 select-none leading-relaxed">
                  I agree to the Fixit Blue Technology terms of service and authorize technicians to inspect and handle my device.
                </label>
              </div>
              {errors.terms_accepted && (
                <div className="flex items-center text-red-600 text-xs gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />{String(errors.terms_accepted.message)}
                </div>
              )}
              <Button type="submit" variant="primary" disabled={submitting}
                className="w-full py-3.5 text-sm font-bold tracking-wide uppercase flex items-center justify-center gap-2">
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {submitting ? 'Submitting...' : 'Schedule Repair Booking'}
              </Button>

              {/* Book via WhatsApp — alternative path */}
              <div className="relative flex items-center gap-3 py-1">
                <div className="flex-1 h-px bg-slate-100" />
                <span className="text-xs font-semibold text-slate-400">or</span>
                <div className="flex-1 h-px bg-slate-100" />
              </div>
              <button
                type="button"
                onClick={() => {
                  const vals = watch();
                  const msg = buildBookingMessage({
                    serviceName:      service?.name,
                    deviceType:       selectedCategory ?? undefined,
                    deviceBrand:      selectedBrand?.name,
                    deviceModel:      selectedModel?.name,
                    issueDescription: vals.issue_description || undefined,
                    customerName:     vals.customer_name    || undefined,
                    customerPhone:    vals.customer_phone   || undefined,
                    preferredDate:    vals.preferred_date   || undefined,
                    preferredTime:    vals.preferred_time   || undefined,
                    notes:            vals.notes            || undefined,
                  });
                  openWhatsApp(msg);
                }}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl border-2 border-green-500 text-green-600 bg-white hover:bg-green-50 font-bold text-sm transition-colors cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current flex-shrink-0" xmlns="http://www.w3.org/2000/svg">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
                Book via WhatsApp
              </button>
            </Card>

          </form>
        </div>
      </div>

      </div>
  );
};

export default BookRepairPage;
