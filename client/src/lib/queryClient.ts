import { QueryClient, QueryFunction } from "@tanstack/react-query";
import { getCsrfToken, fetchCsrfToken } from './csrf';

// Utility for checking if response is ok
async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status}: ${text}`);
  }
}

// Check if the error is related to CSRF
function isCsrfError(error: any): boolean {
  const errorStr = String(error).toLowerCase();
  return errorStr.includes('csrf') || 
         errorStr.includes('forbidden') || 
         errorStr.includes('403') ||
         errorStr.includes('invalid token');
}

// Enhanced HTTP request with CSRF retry logic
export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  // Try the request with the current token
  try {
    return await makeApiRequest(method, url, data);
  } catch (error) {
    // If it's a CSRF error, try refreshing the token and retry once
    if (isCsrfError(error)) {
      console.log('CSRF error detected, refreshing token and retrying request...');
      const newToken = await fetchCsrfToken();
      
      if (newToken) {
        console.log('Successfully obtained new CSRF token, retrying request...');
        return await makeApiRequest(method, url, data);
      } else {
        console.error('Failed to obtain new CSRF token');
      }
    }
    
    // Re-throw the original error
    throw error;
  }
}

// Core API request implementation
async function makeApiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  // Get the CSRF token if available
  const csrfToken = getCsrfToken();
  
  // Enhanced headers for better session persistence
  const headers: Record<string, string> = {
    "Accept": "application/json",
    "Cache-Control": "no-cache",
    "Pragma": "no-cache"
  };
  
  // Add CSRF token if available
  if (csrfToken) {
    headers["X-CSRF-Token"] = csrfToken;
  }
  
  // Only add JWT Authorization header for specific endpoints that require it
  // Bot operations (copy/launch) use session auth, not JWT
  const requiresJWT = url.includes('/api/account-info') || 
                     url.includes('/api/webhook-signals') ||
                     url.includes('/api/user') ||
                     url.includes('/api/bots') ||
                     url.includes('/api/admin');
                     
  if (requiresJWT) {
    const authToken = sessionStorage.getItem('authToken');
    console.log(`Auth token check for ${url}:`, { 
      requiresJWT, 
      hasToken: !!authToken, 
      tokenLength: authToken?.length 
    });
    if (authToken) {
      headers["Authorization"] = `Bearer ${authToken}`;
    } else {
      console.warn(`No auth token found for ${url} - this request may fail`);
    }
  }
  
  if (data) {
    headers["Content-Type"] = "application/json";
  }
  
  console.log(`Making ${method} request to ${url} with headers:`, headers);
  
  const res = await fetch(url, {
    method,
    headers: headers,
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
    cache: "no-cache"
  });
  
  console.log(`Response from ${url}: ${res.status} ${res.statusText}`);

  if (res.status === 401) {
    console.log(`API request to ${url} failed with 401`);
    // For 401 errors, try to refresh authentication
    if (url.includes('/publish')) {
      console.log('Authentication failed for publish request, attempting to refresh session...');
      // Try to refresh the page to re-establish authentication
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    }
  } else if (res.status === 403) {
    console.error(`API request to ${url} failed with 403 Forbidden - possible CSRF issue`);
    // Check response for CSRF error messages
    const text = await res.text();
    if (text.toLowerCase().includes('csrf')) {
      throw new Error('CSRF validation failed');
    }
    throw new Error(`403 Forbidden: ${text}`);
  } else if (!res.ok) {
    console.error(`API request to ${url} failed with status: ${res.status}`);
  } else {
    console.log(`API request to ${url} successful`);
  }

  await throwIfResNotOk(res);
  return res;
}

// Type for how to handle unauthorized responses
type UnauthorizedBehavior = "returnNull" | "throw";

// Robust query function factory with retry logic and CSRF handling
export const getQueryFn = <T>(options: { on401: UnauthorizedBehavior }): QueryFunction<T> => {
  return async ({ queryKey }) => {
    console.log(`Making query request to: ${queryKey[0]}`);
    
    // Make more robust retry logic for network errors
    let retries = 0;
    const maxRetries = 3;
    let lastError: any = null;
    let csrfRetryAttempted = false;
    
    while (retries < maxRetries) {
      try {
        // Get a fresh CSRF token if we had a CSRF error and haven't tried refreshing yet
        if (retries > 0 && isCsrfError(lastError) && !csrfRetryAttempted) {
          console.log('CSRF error detected, fetching fresh token...');
          await fetchCsrfToken();
          csrfRetryAttempted = true;
        }
        
        // Get the current CSRF token
        const csrfToken = getCsrfToken();
        
        const authToken = sessionStorage.getItem('authToken');
        const res = await fetch(queryKey[0] as string, {
          credentials: "include",
          headers: {
            "Accept": "application/json",
            "Cache-Control": "no-cache",
            "Pragma": "no-cache",
            ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
            ...(authToken ? { "Authorization": `Bearer ${authToken}` } : {})
          },
          cache: "no-cache", // Don't use cached requests
          // Add reasonable timeout to prevent hanging requests
          signal: AbortSignal.timeout(15000) // 15 second timeout
        });

        // Log detailed information about the response
        console.log(`Query response from ${queryKey[0]}: status=${res.status}`);
        
        if (res.status === 401) {
          console.warn(`Authentication error when accessing ${queryKey[0]}`);
          if (options.on401 === "returnNull") {
            console.log(`Returning null due to 401 from ${queryKey[0]} (configured behavior)`);
            return null;
          }
          // Don't throw error immediately - allow retry logic to work
          lastError = new Error("Not authenticated");
          retries++;
          continue;
        }
        
        if (res.status === 403) {
          const text = await res.text();
          console.error(`Forbidden (403) response from ${queryKey[0]}: ${text}`);
          
          // Check if it's a CSRF error and we haven't tried refreshing yet
          if (text.toLowerCase().includes('csrf') && !csrfRetryAttempted) {
            console.log('CSRF validation failed, will try with fresh token');
            lastError = new Error('CSRF validation failed');
            retries++;
            continue;
          }
          
          throw new Error(`Forbidden: ${text}`);
        }

        if (!res.ok) {
          console.error(`Non-OK response from ${queryKey[0]}: ${res.status}`);
          const text = await res.text();
          throw new Error(`${res.status}: ${text}`);
        }

        const contentType = res.headers.get('content-type');
        const responseText = await res.text();
        
        // Check if response is HTML instead of JSON
        if (!contentType?.includes('application/json') || responseText.trim().startsWith('<!DOCTYPE')) {
          console.error('Expected JSON but received HTML:', responseText.substring(0, 200));
          throw new Error('Server returned HTML instead of JSON - check server logs');
        }
        
        try {
          return JSON.parse(responseText);
        } catch (error) {
          console.error('JSON parse error:', error, 'Response:', responseText.substring(0, 200));
          throw new Error('Invalid JSON response from server');
        }
        
      } catch (error) {
        lastError = error;
        console.warn(`Fetch attempt ${retries + 1}/${maxRetries} failed for ${queryKey[0]}:`, error);
        retries++;
        
        if (retries < maxRetries) {
          // Exponential backoff with jitter
          const delay = Math.min(1000 * Math.pow(2, retries) + Math.random() * 1000, 10000);
          console.log(`Retrying in ${Math.round(delay)}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    
    // If we got here, all retries failed
    console.error(`All ${maxRetries} fetch attempts failed for ${queryKey[0]}`);
    throw lastError || new Error(`Failed to fetch ${queryKey[0]} after ${maxRetries} attempts`);
  };
};

// Pre-emptively try to fetch a CSRF token on page load with error handling
setTimeout(async () => {
  try {
    if (!getCsrfToken()) {
      console.log('No CSRF token found, pre-emptively fetching one...');
      const token = await fetchCsrfToken();
      if (token) {
        console.log('Successfully obtained CSRF token');
      } else {
        console.warn('Failed to obtain CSRF token, continuing without it');
      }
    }
  } catch (e) {
    console.warn('Pre-emptive CSRF token fetch failed:', e);
    // Don't throw or propagate this error - it's not critical
  }
}, 1000);

// Configure and export query client instance with error handling
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "returnNull" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 1, // Only retry once to prevent endless requests
      retryDelay: 1000, // 1 second delay between retries
    },
    mutations: {
      retry: 1, // Only retry once for mutations
      retryDelay: 1000,
    },
  },
});

// Add global error handlers to prevent unhandled promise rejections
queryClient.getQueryCache().subscribe((event) => {
  if (event.type === 'observerResultsUpdated' && event.query.state.error) {
    console.warn('Query error caught by global handler:', event.query.state.error);
  }
});

queryClient.getMutationCache().subscribe((event) => {
  if (event.type === 'updated' && event.mutation.state.error) {
    console.warn('Mutation error caught by global handler:', event.mutation.state.error);
  }
});