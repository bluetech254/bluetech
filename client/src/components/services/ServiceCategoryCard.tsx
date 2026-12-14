import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';

// Per-category hero images (Unsplash, free, no key)
const CATEGORY_IMAGES: Record<string, string> = {
  // Phone
  'Phone Screen & Display':       'https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=600&q=80',
  'Phone Battery & Power':        'https://images.unsplash.com/photo-1609429019995-8c40f49535a5?w=600&q=80',
  'Phone Charging & Port':        'https://images.unsplash.com/photo-1583394293214-0b9d99d5a2d3?w=600&q=80',
  'Phone Camera':                 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?w=600&q=80',
  'Phone Back Glass & Housing':   'https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?w=600&q=80',
  'Phone Motherboard':            'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&q=80',
  'Phone Speaker & Audio':        'https://images.unsplash.com/photo-1548921441-a73ce7f69a30?w=600&q=80',
  'Phone Network & Connectivity': 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80',
  'Phone Water Damage':           'https://images.unsplash.com/photo-1534536281715-e28d76689b4d?w=600&q=80',
  'Phone Buttons & Controls':     'https://images.unsplash.com/photo-1491933382434-500287f9b54b?w=600&q=80',
  'Phone SIM Tray':               'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?w=600&q=80',
  'Phone Security & Account':     'https://images.unsplash.com/photo-1555532538-dcdbd01d373d?w=600&q=80',
  'Phone Setup & Accessories':    'https://images.unsplash.com/photo-1556656793-08538906a9f8?w=600&q=80',
  // Laptop
  'Laptop Screen / Display':      'https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?w=600&q=80',
  'Laptop Battery / Charging':    'https://images.unsplash.com/photo-1588702547919-26089e690ecc?w=600&q=80',
  'Laptop Keyboard / Touchpad':   'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600&q=80',
  'Laptop Motherboard':           'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&q=80',
  'Laptop Overheating':           'https://images.unsplash.com/photo-1555617981-dac3880eac6e?w=600&q=80',
  'Laptop RAM':                   'https://images.unsplash.com/photo-1562976540-1502c2145186?w=600&q=80',
  'Laptop SSD Storage':           'https://images.unsplash.com/photo-1597138804456-e7dca7f59d54?w=600&q=80',
  'Laptop HDD Storage':           'https://images.unsplash.com/photo-1597138804456-e7dca7f59d54?w=600&q=80',
  'Laptop Data Recovery':         'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=600&q=80',
  'Laptop OS / Windows':          'https://images.unsplash.com/photo-1593642634524-b40b5baae6bb?w=600&q=80',
  'Laptop Casing':                'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=600&q=80',
  'Laptop Speaker':               'https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?w=600&q=80',
  'Laptop Camera':                'https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?w=600&q=80',
  'Laptop USB / Ports':           'https://images.unsplash.com/photo-1588702547919-26089e690ecc?w=600&q=80',
  'Laptop Water Damage':          'https://images.unsplash.com/photo-1534536281715-e28d76689b4d?w=600&q=80',
  'Laptop WiFi / Bluetooth':      'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80',
  // Tablet
  'Tablet Screen & Display':      'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=600&q=80',
  'Tablet Battery & Power':       'https://images.unsplash.com/photo-1609429019995-8c40f49535a5?w=600&q=80',
  'Tablet Charging & Port':       'https://images.unsplash.com/photo-1583394293214-0b9d99d5a2d3?w=600&q=80',
  'Tablet Casing & Housing':      'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=600&q=80',
  'Tablet Software & OS':         'https://images.unsplash.com/photo-1593642634524-b40b5baae6bb?w=600&q=80',
  // TV
  'TV Screen & Display':          'https://images.unsplash.com/photo-1593784991095-a205069470b6?w=600&q=80',
  'TV Power & Motherboard':       'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&q=80',
  'TV Ports & Connectivity':      'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80',
  'TV Software & Settings':       'https://images.unsplash.com/photo-1593784991095-a205069470b6?w=600&q=80',
  // Smartwatch
  'Smartwatch Screen & Display':  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80',
  'Smartwatch Battery & Power':   'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80',
  'Smartwatch Buttons & Crown':   'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80',
  'Smartwatch Charging & Port':   'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80',
  'Smartwatch Software & OS':     'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80',
  // Gaming Console
  'Gaming Console Ports & AV':     'https://images.unsplash.com/photo-1612287230202-1ff1d85d1bdf?w=600&q=80',
  'Gaming Console Disc & Storage': 'https://images.unsplash.com/photo-1612287230202-1ff1d85d1bdf?w=600&q=80',
  'Gaming Console Overheating':    'https://images.unsplash.com/photo-1612287230202-1ff1d85d1bdf?w=600&q=80',
  'Gaming Console Controller':     'https://images.unsplash.com/photo-1612287230202-1ff1d85d1bdf?w=600&q=80',
  'Gaming Console Software':       'https://images.unsplash.com/photo-1612287230202-1ff1d85d1bdf?w=600&q=80',
};

// Fallback gradient per device prefix
const FALLBACK_GRADIENT: Record<string, string> = {
  Phone:   'from-blue-500 to-indigo-600',
  Laptop:  'from-slate-600 to-slate-800',
  Tablet:  'from-purple-500 to-violet-700',
  TV:      'from-gray-600 to-gray-900',
  Smartwatch: 'from-rose-500 to-pink-700',
  Gaming:  'from-green-500 to-emerald-700',
};

function getGradient(category: string) {
  const device = category.split(' ')[0];
  return FALLBACK_GRADIENT[device] ?? 'from-blue-500 to-blue-700';
}

// Strip device prefix so label reads "Screen & Display" not "Phone Screen & Display"
function shortLabel(category: string): string {
  const devices = ['Gaming Console', 'Smartwatch', 'Laptop', 'Phone', 'Tablet', 'TV'];
  for (const d of devices) {
    if (category.startsWith(d + ' ')) return category.slice(d.length + 1);
  }
  return category;
}

interface Props {
  key?: React.Key;
  category: string;
  serviceCount: number;
  index: number;
  onClick: (category: string) => void;
}

export const ServiceCategoryCard = ({ category, serviceCount, index, onClick }: Props) => {
  const [imgErr, setImgErr] = useState(false);
  const imgSrc   = CATEGORY_IMAGES[category] ?? '';
  const gradient = getGradient(category);
  const label    = shortLabel(category);
  const delay    = `${(index % 6) * 70}ms`;

  return (
    <button
      type="button"
      onClick={() => onClick(category)}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-100
                 shadow-sm hover:shadow-xl hover:-translate-y-1 active:scale-95
                 transition-all duration-300 cursor-pointer text-left w-full
                 animate-fade-in"
      style={{ animationDelay: delay, animationFillMode: 'both' }}
    >
      {/* ── Hero image / gradient ─────────────────────────────────────────── */}
      <div className="relative h-28 sm:h-32 overflow-hidden">
        {imgSrc && !imgErr ? (
          <img
            src={imgSrc}
            alt={label}
            onError={() => setImgErr(true)}
            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
          />
        ) : (
          <div className={`w-full h-full bg-gradient-to-br ${gradient}
                           group-hover:scale-110 transition-transform duration-500`} />
        )}

        {/* Gradient overlay — always dark at bottom */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

        {/* Service count badge — top left */}
        <span className="absolute top-2 left-2 text-[10px] font-bold text-white
                         bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-full">
          {serviceCount} service{serviceCount !== 1 ? 's' : ''}
        </span>

        {/* Arrow — appears on hover */}
        <span className="absolute top-2 right-2 opacity-0 group-hover:opacity-100
                         transition-opacity duration-200 bg-white/90 rounded-full p-1">
          <ArrowRight className="w-3 h-3 text-blue-600" />
        </span>
      </div>

      {/* ── Label ─────────────────────────────────────────────────────────── */}
      <div className="bg-white px-3 py-2.5 flex-1 flex items-center">
        <span className="text-xs sm:text-sm font-bold text-slate-800 group-hover:text-blue-600
                         transition-colors leading-snug line-clamp-2">
          {label}
        </span>
      </div>
    </button>
  );
};

export default ServiceCategoryCard;
