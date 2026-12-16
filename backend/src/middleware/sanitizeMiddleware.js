const stripDangerousKeys = (obj) => {
  if (Array.isArray(obj)) {
    return obj.map(stripDangerousKeys);
  }
  if (obj && typeof obj === 'object' && !(obj instanceof Date)) {
    const clean = {};
    for (const [key, val] of Object.entries(obj)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      clean[key] = stripDangerousKeys(val);
    }
    return clean;
  }
  if (typeof obj === 'string') {
    // Basic XSS script tag neutralization for stored strings
    return obj.replace(/<\s*script[^>]*>.*?<\s*\/\s*script\s*>/gis, '').trim();
  }
  return obj;
};

export const sanitizeRequest = (req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = stripDangerousKeys(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = stripDangerousKeys(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = stripDangerousKeys(req.params);
  }
  next();
};
