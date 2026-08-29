/**
 * CSRF Token Utilities
 * 
 * This module provides utilities for working with CSRF tokens in the frontend.
 * It handles retrieving tokens from cookies, headers, or HTTP headers and including them in API requests.
 */

/**
 * Create a function to actively fetch a CSRF token from the server
 * This is used when a token isn't already available in the DOM or cookies
 */
export async function fetchCsrfToken(): Promise<string | null> {
  try {
    // Return cached token if still valid
    if (cachedCsrfToken && (Date.now() - tokenFetchTime) < TOKEN_CACHE_DURATION) {
      return cachedCsrfToken;
    }
    
    // Skip CSRF fetch if already in progress to prevent multiple requests
    if ((window as any).csrfFetchInProgress) {
      return cachedCsrfToken; // Return cached token instead of null
    }
    (window as any).csrfFetchInProgress = true;
    
    // Make a GET request to a protected endpoint that will return X-CSRF-Token header
    const response = await fetch('/api/csrf-token', {
      method: 'GET',
      credentials: 'include',
      headers: {
        'Accept': 'application/json',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      }
    });
    
    if (!response.ok) {
      console.warn(`CSRF token fetch failed with status: ${response.status}`);
      return null;
    }
    
    // Check if the response has the CSRF token header
    const token = response.headers.get('X-CSRF-Token');
    if (token) {
      // Store it in a meta tag for future use
      let metaTag = document.querySelector('meta[name="csrf-token"]');
      if (!metaTag) {
        metaTag = document.createElement('meta');
        metaTag.setAttribute('name', 'csrf-token');
        document.head.appendChild(metaTag);
      }
      metaTag.setAttribute('content', token);
      cachedCsrfToken = token;
      tokenFetchTime = Date.now();
      return token;
    }
    
    return null;
  } catch (error) {
    console.error('Error fetching CSRF token:', error);
    return null;
  } finally {
    (window as any).csrfFetchInProgress = false;
  }
}

// Cache CSRF token to avoid repeated fetches
let cachedCsrfToken: string | null = null;
let tokenFetchTime: number = 0;
const TOKEN_CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

/**
 * Extract the CSRF token from multiple possible sources
 * @returns The CSRF token if found, null otherwise
 */
export function getCsrfToken(): string | null {
  // Return cached token if still valid
  if (cachedCsrfToken && (Date.now() - tokenFetchTime) < TOKEN_CACHE_DURATION) {
    return cachedCsrfToken;
  }
  
  // First try to get the token from meta tag (preferred for SPA apps)
  const csrfTokenMeta = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
  if (csrfTokenMeta) {
    cachedCsrfToken = csrfTokenMeta;
    tokenFetchTime = Date.now();
    return csrfTokenMeta;
  }
  
  // Then try to get it from the cookie (most reliable fallback)
  const cookies = document.cookie.split(';');
  for (const cookie of cookies) {
    const [name, value] = cookie.trim().split('=');
    if (name === '_csrf') {
      const token = decodeURIComponent(value);
      cachedCsrfToken = token;
      tokenFetchTime = Date.now();
      return token;
    }
  }
  
  // Skip DOM queries for better performance
  return null;
}

/**
 * Add CSRF token to fetch request options
 * @param options The fetch request options
 * @returns The updated fetch request options with CSRF token
 */
export function addCsrfToken(options: RequestInit = {}): RequestInit {
  const token = getCsrfToken();
  if (!token) {
    console.warn('No CSRF token found. Form submissions may be rejected.');
    return options;
  }
  
  const headers = {
    ...options.headers,
    'X-CSRF-Token': token
  };
  
  return {
    ...options,
    headers
  };
}

/**
 * Helper function to make API requests with CSRF protection
 * @param url The URL to fetch
 * @param options The fetch request options
 * @returns Promise with the fetch response
 */
export async function fetchWithCsrf(url: string, options: RequestInit = {}): Promise<Response> {
  const csrfOptions = addCsrfToken(options);
  return fetch(url, csrfOptions);
}