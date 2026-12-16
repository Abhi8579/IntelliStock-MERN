import crypto from 'crypto';

const randomSuffix = (len = 4) =>
  crypto.randomBytes(Math.ceil(len / 2)).toString('hex').toUpperCase().slice(0, len);

export const generateCode = (prefix) => {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  return `${prefix}-${datePart}-${randomSuffix(4)}`;
};

export const generateSKU = (categoryCode = 'PRD') => {
  const clean = String(categoryCode).replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 3) || 'PRD';
  return `IS-${clean}-${randomSuffix(6)}`;
};

export const generateBarcode = () => {
  // Valid 13-digit EAN-13 style numeric barcode
  const base = `890${Math.floor(100000000 + Math.random() * 900000000)}`;
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    sum += Number(base[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return `${base}${checkDigit}`;
};

export const generateEmployeeCode = (role) => {
  const prefix = role === 'admin' ? 'ADM' : role === 'manager' ? 'MGR' : 'EMP';
  return `${prefix}-${randomSuffix(5)}`;
};
