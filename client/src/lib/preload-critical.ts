// Preload critical resources to improve initial loading
export function preloadCriticalResources() {
  // Preload critical API endpoints
  const criticalEndpoints = [
    '/api/user',
    '/api/csrf-token',
    '/api/webhook-signals/recent'
  ];

  criticalEndpoints.forEach(endpoint => {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'fetch';
    link.href = endpoint;
    link.crossOrigin = 'anonymous';
    document.head.appendChild(link);
  });

  // Preload critical fonts
  const fontPreloads = [
    '/fonts/inter-var.woff2',
    '/fonts/geist-sans.woff2'
  ];

  fontPreloads.forEach(font => {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'font';
    link.type = 'font/woff2';
    link.href = font;
    link.crossOrigin = 'anonymous';
    document.head.appendChild(link);
  });
}

// Preconnect to external services
export function preconnectExternalServices() {
  const services = [
    'https://api.stripe.com',
    'https://js.stripe.com'
  ];

  services.forEach(service => {
    const link = document.createElement('link');
    link.rel = 'preconnect';
    link.href = service;
    document.head.appendChild(link);
  });
}