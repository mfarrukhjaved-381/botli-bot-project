/**
 * Session Bridge for Cross-Context Authentication
 * Handles session synchronization between preview and expanded windows
 */

interface SessionData {
  authenticated: boolean;
  userId?: number;
  timestamp: number;
}

const SESSION_KEY = 'botli_session_data';
const SESSION_TIMEOUT = 5 * 60 * 1000; // 5 minutes

export function saveSessionData(data: SessionData) {
  try {
    const sessionData = {
      ...data,
      timestamp: Date.now()
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
  } catch (error) {
    console.warn('Failed to save session data:', error);
  }
}

export function getSessionData(): SessionData | null {
  try {
    const stored = localStorage.getItem(SESSION_KEY);
    if (!stored) return null;
    
    const data = JSON.parse(stored);
    
    // Check if session data is expired
    if (Date.now() - data.timestamp > SESSION_TIMEOUT) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    
    return data;
  } catch (error) {
    console.warn('Failed to get session data:', error);
    return null;
  }
}

export function clearSessionData() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch (error) {
    console.warn('Failed to clear session data:', error);
  }
}

export async function syncSessionWithServer(): Promise<boolean> {
  try {
    const response = await fetch('/api/user', {
      credentials: 'include',
      headers: {
        'Accept': 'application/json',
      }
    });
    
    if (response.ok) {
      const userData = await response.json();
      saveSessionData({
        authenticated: true,
        userId: userData.id,
        timestamp: Date.now()
      });
      return true;
    } else {
      clearSessionData();
      return false;
    }
  } catch (error) {
    console.warn('Failed to sync session with server:', error);
    clearSessionData();
    return false;
  }
}

// Auto-sync session on page load
if (typeof window !== 'undefined') {
  window.addEventListener('load', () => {
    syncSessionWithServer();
  });
  
  // Listen for storage changes from other windows/tabs
  window.addEventListener('storage', (event) => {
    if (event.key === SESSION_KEY) {
      // Session updated in another window, trigger re-authentication check
      window.dispatchEvent(new CustomEvent('session-updated'));
    }
  });
}