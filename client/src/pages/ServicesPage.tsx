import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { getRepairServices, getRepairServiceCategories } from '../api/services';
import { RepairService } from '../types';
import ServiceGrid from '../components/services/ServiceGrid';
import ServiceCategoryCard from '../components/services/ServiceCategoryCard';
import WishlistTray from '../components/wishlist/WishlistTray';
import {
  Shield, CheckCircle, Search, X, ChevronLeft,
  Smartphone, Laptop, Tablet, Tv, Watch, Headphones, Gamepad2, Speaker, Camera, Wrench,
} from 'lucide-react';

const DEBOUNCE_MS = 350;

// Icon + label for every known device prefix.
// `order` controls tab position — lower = further left.
// Add an entry here whenever a new device type is seeded in the DB.
const DEVICE_META: Record<string, { label: string; icon: React.ElementType; order: number }> = {
  Phone:            { label: 'Phones',       icon: Smartphone, order: 1 },
  Laptop:           { label: 'Laptops',      icon: Laptop,     order: 2 },
  Tablet:           { label: 'Tablets',      icon: Tablet,     order: 3 },
  TV:               { label: 'TVs',          icon: Tv,         order: 4 },
  Smartwatch:       { label: 'Smartwatches', icon: Watch,      order: 5 },
  'Gaming Console': { label: 'Gaming',       icon: Gamepad2,   order: 6 },
  Earphone:         { label: 'Earphones',    icon: Headphones, order: 7 },
  Speaker:          { label: 'Speakers',     icon: Speaker,    order: 8 },
  Camera:           { label: 'Cameras',      icon: Camera,     order: 9 },
};

// Fallback for any prefix not in DEVICE_META
const DEFAULT_DEVICE_META = { label: '', icon: Wrench, order: 99 };

export const ServicesPage = () => {
  const location = useLocation();

  const [allServices, setAllServices] = useState<RepairService[]>([]);
  const [loading, setLoading]         = useState(true);
  const [categories, setCategories]   = useState<string[]>([]);

  const [selectedDevice,   setSelectedDevice]   = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | undefined>(undefined);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery,  setSearchQuery]  = useState('');

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Derive device tabs dynamically from live categories ────────────────────
  // Extract the first word (or known multi-word prefix) from each category string
  const deviceTabs = useMemo(() => {
    const seen = new Map<string, number>(); // prefix → category count
    for (const cat of categories) {
      // Try multi-word prefixes first (longest match wins)
      const knownPrefix = Object.keys(DEVICE_META)
        .sort((a, b) => b.length - a.length)        // longest first
        .find(p => cat.startsWith(p));
      const prefix = knownPrefix ?? cat.split(' ')[0];
      seen.set(prefix, (seen.get(prefix) ?? 0) + 1);
    }
    return Array.from(seen.entries())
      .map(([prefix, count]) => ({
        prefix,
        count,
        ...(DEVICE_META[prefix] ?? { ...DEFAULT_DEVICE_META, label: prefix, order: 99 }),
      }))
      .sort((a, b) => a.order - b.order);
  }, [categories]);

  // Default to first tab once tabs are known
  useEffect(() => {
    if (deviceTabs.length > 0 && selectedDevice === null) {
      setSelectedDevice(deviceTabs[0].prefix);
    }
  }, [deviceTabs, selectedDevice]);

  // Pick up ?category= from URL on mount
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const catParam = params.get('category');
    if (catParam) {
      // Infer device from the category prefix
      const knownPrefix = Object.keys(DEVICE_META)
        .sort((a, b) => b.length - a.length)
        .find(p => catParam.startsWith(p));
      if (knownPrefix) setSelectedDevice(knownPrefix);
      else setSelectedDevice(catParam.split(' ')[0]);
      setSelectedCategory(catParam);
    }
  }, [location]);

  // Load all categories once
  useEffect(() => {
    getRepairServiceCategories()
      .then(cats => setCategories(Array.isArray(cats) ? cats : []))
      .catch(() => setCategories([]));
  }, []);

  // Debounce search
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setSearchQuery(searchInput.trim()), DEBOUNCE_MS);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [searchInput]);

  // Fetch ALL services once; filter client-side by device tab
  useEffect(() => {
    setLoading(true);
    getRepairServices({ limit: 500 })
      .then(data => setAllServices(data || []))
      .catch(err => console.error('Failed to load repair services:', err))
      .finally(() => setLoading(false));
  }, []);

  // Categories for the active device tab
  const deviceCategories = useMemo(() => {
    if (!selectedDevice) return categories;
    return categories.filter(c => c.startsWith(selectedDevice));
  }, [categories, selectedDevice]);

  // Services scoped to active device + optional category/search filter
  const visibleServices = useMemo(() => {
    let list = allServices;
    if (selectedDevice) list = list.filter(s => s.category?.startsWith(selectedDevice));
    if (selectedCategory) list = list.filter(s => s.category === selectedCategory);
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter(s =>
        s.name?.toLowerCase().includes(q) ||
        s.category?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [allServices, selectedDevice, selectedCategory, searchQuery]);

  // Grouped by sub-category for the default (no extra filter) view
  const groupedServices = useMemo<Record<string, RepairService[]>>(() => {
    if (selectedCategory || searchQuery) return {};
    return visibleServices.reduce<Record<string, RepairService[]>>((acc, s) => {
      const key = s.category || 'Other';
      if (!acc[key]) acc[key] = [];
      acc[key].push(s);
      return acc;
    }, {});
  }, [visibleServices, selectedCategory, searchQuery]);

  const handleDeviceSelect = useCallback((prefix: string) => {
    setSelectedDevice(prefix);
    setSelectedCategory(undefined);
    setSearchInput('');
    setSearchQuery('');
  }, []);

  const handleCategorySelect = useCallback((cat: string | undefined) => {
    setSelectedCategory(cat);
    setSearchInput('');
    setSearchQuery('');
  }, []);

  const activeTab    = deviceTabs.find(t => t.prefix === selectedDevice);
  const activeLabel  = activeTab?.label ?? selectedDevice ?? 'All';

  // Ticker — stripped of device prefix for readability
  const tickerItems  = ['All', ...deviceCategories];
  const ticker       = [...tickerItems, ...tickerItems, ...tickerItems];

  return (
    <div className="space-y-6 animate-fade-in text-left">

      {/* ── Search bar ───────────────────────────────────────────────────────── */}
      <div className="relative max-w-xl">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
        <input
          type="search"
          value={searchInput}
          onChange={e => setSearchInput(e.target.value)}
          placeholder={`Search ${activeLabel.toLowerCase()} repair services…`}
          className="w-full pl-9 pr-9 py-2.5 text-sm rounded-xl border border-slate-200 bg-white shadow-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
        />
        {searchInput && (
          <button
            type="button"
            onClick={() => { setSearchInput(''); setSearchQuery(''); }}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* ── Device tab strip ─────────────────────────────────────────────────── */}
      <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-hide">
        {deviceTabs.map(({ prefix, label, icon: Icon, count }) => {
          const active = selectedDevice === prefix;
          return (
            <button
              key={prefix}
              onClick={() => handleDeviceSelect(prefix)}
              className={`flex items-center gap-2.5 px-5 py-3 rounded-2xl font-bold text-sm whitespace-nowrap transition-all flex-shrink-0 cursor-pointer border-2 ${
                active
                  ? 'bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-200'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-blue-600'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'text-white' : 'text-slate-400'}`} />
              {label || prefix}
              <span className={`text-xs font-semibold rounded-full px-2 py-0.5 ${
                active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
              }`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* ── Listing ──────────────────────────────────────────────────────────── */}
      <div className="space-y-4 pb-8">

        {/* Header row — back button when drilled into a category */}
        <div className="flex items-center gap-3">
          {selectedCategory && (
            <button
              type="button"
              onClick={() => setSelectedCategory(undefined)}
              className="flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Back
            </button>
          )}
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight capitalize">
              {selectedCategory
                ? `${selectedCategory} Repairs`
                : searchQuery
                ? `Results for "${searchQuery}"`
                : `${activeLabel} Repair Services`}
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              {selectedCategory || searchQuery
                ? 'Select a service to book a repair.'
                : 'Pick a repair category to get started.'}
            </p>
          </div>
        </div>

        {/* Category card grid — shown when no category or search is active */}
        {!selectedCategory && !searchQuery && (
          loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="rounded-2xl overflow-hidden border border-slate-100 shadow-sm animate-pulse">
                  <div className="h-28 sm:h-32 bg-slate-200" />
                  <div className="bg-white p-3">
                    <div className="h-3 bg-slate-100 rounded w-3/4" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
              {deviceCategories.map((cat, i) => {
                const count = groupedServices[cat]?.length ?? 0;
                return (
                  <ServiceCategoryCard
                    key={cat}
                    category={cat}
                    serviceCount={count}
                    index={i}
                    onClick={handleCategorySelect}
                  />
                );
              })}
            </div>
          )
        )}

        {/* Flat service list — shown when a category is selected or search is active */}
        {(selectedCategory || searchQuery) && (
          <ServiceGrid services={visibleServices} isLoading={loading} />
        )}

      </div>

      {/* ── Warranty Banner ───────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 border border-slate-100 rounded-2xl p-6 sm:p-8 items-center">
        <div className="space-y-3">
          <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">The Fixit Blue Technology Certified Repair Guarantee</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Clean workshop with anti-static safeguards. OEM-grade spare components on every job.
          </p>
        </div>
        <ul className="space-y-3 text-sm font-semibold text-slate-700">
          {[
            'Up to 90 Days post-repair warranty on parts',
            'Zero diagnostics fees if repair is executed',
            'Real-time booking and workflow timeline updates',
            'Secure data handling on all hardware interventions',
          ].map(item => (
            <li key={item} className="flex items-center space-x-2.5">
              <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <WishlistTray />

    </div>
  );
};

export default ServicesPage;
