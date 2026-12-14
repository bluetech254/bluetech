/**
 * utils/whatsapp.ts — Build wa.me deep-links that open WhatsApp with a pre-typed message.
 *
 * No backend required. The user reviews the message and hits Send themselves.
 */

/** Business WhatsApp number in international format (no + or spaces). */
export const BUSINESS_WHATSAPP = '254707454182';

/** Open a wa.me link in a new tab. */
export const openWhatsApp = (message: string): void => {
  const url = `https://wa.me/${BUSINESS_WHATSAPP}?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
};

const fmt = (n: number) => `KES ${n.toLocaleString('en-KE')}`;

// ─── Order message ─────────────────────────────────────────────────────────────

export interface OrderWhatsAppParams {
  items: { name: string; quantity: number; price: number }[];
  subtotal: number;
  deliveryZone?: string;
  deliveryFee?: number;
  total: number;
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  notes?: string;
}

export const buildOrderMessage = ({
  items,
  subtotal,
  deliveryZone,
  deliveryFee,
  total,
  customerName,
  customerPhone,
  deliveryAddress,
  notes,
}: OrderWhatsAppParams): string => {
  const itemLines = items.map(
    (it, i) =>
      `${i + 1}. ${it.name}\n    Qty: ${it.quantity}  x  ${fmt(it.price)}  =  *${fmt(it.price * it.quantity)}*`
  );

  const lines: string[] = [
    '━━━━━━━━━━━━━━━━━━━━━━━',
    '🔵 *FIXIT BLUE TECHNOLOGY*',
    '    _Order Request_',
    '━━━━━━━━━━━━━━━━━━━━━━━',
    '',
    '🛒 *Items*',
    ...itemLines,
    '',
    `🧾 Subtotal:    ${fmt(subtotal)}`,
  ];

  if (deliveryZone) {
    lines.push(`🚚 Delivery (${deliveryZone}):  ${fmt(deliveryFee ?? 0)}`);
  }

  lines.push(`💰 *Total:      ${fmt(total)}*`);

  lines.push(
    '',
    '📍 *Delivery Details*',
    `    Name:    ${customerName    || '_[Your full name]_'}`,
    `    Address: ${deliveryAddress || '_[Your delivery address]_'}`,
    `    Phone:   ${customerPhone   || '_[Your phone number]_'}`,
  );

  if (notes) {
    lines.push('');
    lines.push('📝 *Notes*');
    lines.push(`    ${notes}`);
  }

  lines.push(
    '',
    '━━━━━━━━━━━━━━━━━━━━━━━',
    '_We will confirm stock availability and payment details within *30 minutes* during business hours._',
    '',
    '📍 *Tom Mboya St, Nairobi CBD*',
    '⏰ Mon – Sat: 8am – 7pm',
  );

  return lines.join('\n');
};

export interface ProductEnquiryParams {
  productName: string;
  brand?: string;
  price?: number;
  productUrl?: string;
}

export const buildProductEnquiryMessage = ({
  productName,
  brand,
  price,
  productUrl,
}: ProductEnquiryParams): string => {
  const lines: string[] = [
    `Hi, is this product still available?`,
    '',
    `Product: ${productName}${brand ? ` (${brand})` : ''}`,
  ];
  if (price)      lines.push(`Price: KES ${price.toLocaleString('en-KE')}`);
  if (productUrl) lines.push(`Link: ${productUrl}`);
  return lines.join('\n');
};

export interface BookingWhatsAppParams {
  serviceName?: string;
  deviceType?: string;
  deviceBrand?: string;
  deviceModel?: string;
  issueDescription?: string;
  customerName?: string;
  customerPhone?: string;
  preferredDate?: string;
  preferredTime?: string;
  notes?: string;
}

export const buildBookingMessage = ({
  serviceName,
  deviceType,
  deviceBrand,
  deviceModel,
  issueDescription,
  customerName,
  customerPhone,
  preferredDate,
  preferredTime,
  notes,
}: BookingWhatsAppParams): string => {
  // Strip device prefix for a natural read
  const devicePrefixes = ['Gaming Console', 'Smartwatch', 'Laptop', 'Phone', 'Tablet', 'TV'];
  let device   = deviceBrand || '';
  let category = deviceType  || '';
  let devicePrefix = '';
  for (const prefix of devicePrefixes) {
    if (category.startsWith(prefix)) {
      devicePrefix = prefix;
      category = category.slice(prefix.length).trim();
      break;
    }
  }

  // If no form data at all — short opener from service card click
  const hasFormData = customerName || customerPhone || issueDescription || deviceBrand || deviceModel || preferredDate;
  if (!hasFormData) {
    const what = [serviceName, category].filter(Boolean).join(' - ');
    const on   = devicePrefix ? ` on my ${devicePrefix}` : '';
    return `Hi, I'd like to inquire about ${what}${on}. Are you available?`;
  }

  // Full prefilled message from booking form
  const lines: string[] = [
    'Hi, I would like to book a repair.',
    '',
  ];

  if (serviceName || category) {
    lines.push(`Service: ${[serviceName, category].filter(Boolean).join(' - ')}`);
  }

  const deviceLine = [devicePrefix || deviceType, deviceBrand, deviceModel].filter(Boolean).join(' - ');
  if (deviceLine) lines.push(`Device: ${deviceLine}`);

  if (issueDescription) lines.push(`Issue: ${issueDescription}`);

  if (customerName)  lines.push(`Name: ${customerName}`);
  if (customerPhone) lines.push(`Phone: ${customerPhone}`);

  if (preferredDate || preferredTime) {
    const appt = [preferredDate, preferredTime].filter(Boolean).join(' at ');
    lines.push(`Appointment: ${appt}`);
  }

  if (notes) lines.push(`Notes: ${notes}`);

  return lines.join('\n');
};
