import httpClient from '../../api/httpClient';
import { CATEGORIES } from '../public/profileFields';

export { CATEGORIES };
export const CONDITIONS = {
  unused_offcut: 'Unused offcut',
  unused_surplus: 'Unused surplus',
  clean_regrind: 'Clean regrind',
  reusable_grade_a: 'Reusable grade A',
  dry_baled: 'Dry baled',
  other_clean: 'Other clean material',
};
export const MODES = {
  sale: 'Sale',
  exchange: 'Exchange',
  donation: 'Donation',
};
export const UNITS = ['MT', 'kg', 'Unit', 'Roll', 'Litre'];
export const STATUS = {
  active: 'Active',
  paused: 'Paused',
  reserved: 'Reserved',
  fulfilled: 'Fulfilled',
  withdrawn: 'Withdrawn',
  moderated: 'Moderated',
};
export const formatNumber = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 4,
}).format;
const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});
const uploadPath = /^\/uploads\/materials\/[a-f0-9-]{36}\.webp$/;

const cloudPath =
  /^https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/image\/upload\/v\d+\/wastematch\/materials\/[a-f0-9-]{36}\.webp$/;

export function paymentLabel(value) {
  if (value === 'cod') return 'Cash on Delivery (COD)';
  if (value === 'online') return 'Online Payment';
  return 'Not specified';
}

export function priceLabel(material) {
  return material.transactionMode === 'sale'
    ? `${money.format(material.pricePerUnit)} / ${material.unit}`
    : MODES[material.transactionMode];
}

export function materialImage(image) {
  if (cloudPath.test(image?.url)) return image.url;
  if (!image?.url || !uploadPath.test(image.url)) return null;
  const api = new URL(
    httpClient.defaults.baseURL || '/api',
    window.location.origin,
  );
  return new URL(image.url, api).href;
}

export function marketplaceLink(category) {
  return '/marketplace?' + new URLSearchParams({ category }).toString();
}
