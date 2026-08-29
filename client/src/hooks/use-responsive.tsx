import { useState, useEffect } from 'react';

// Responsive Hook - Consolidates mobile detection and iframe detection
export function useResponsive() {
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);
  const [screenWidth, setScreenWidth] = useState(0);
  const [screenHeight, setScreenHeight] = useState(0);

  useEffect(() => {
    // Check if running in iframe
    const checkIframe = () => {
      try {
        return window.self !== window.top;
      } catch (e) {
        return true;
      }
    };

    // Update responsive state
    const updateResponsiveState = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      
      setScreenWidth(width);
      setScreenHeight(height);
      
      // Mobile: < 768px
      setIsMobile(width < 768);
      
      // Tablet: 768px - 1024px
      setIsTablet(width >= 768 && width < 1024);
      
      // Desktop: >= 1024px
      setIsDesktop(width >= 1024);
      
      // Iframe detection
      setIsInIframe(checkIframe());
    };

    // Initial check
    updateResponsiveState();

    // Add resize listener
    const handleResize = () => {
      updateResponsiveState();
    };

    window.addEventListener('resize', handleResize);
    
    // Cleanup
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // Utility functions
  const isSmallScreen = isMobile || isTablet;
  const isLargeScreen = isDesktop;
  const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

  return {
    // Screen size states
    isMobile,
    isTablet,
    isDesktop,
    isSmallScreen,
    isLargeScreen,
    
    // Device detection
    isInIframe,
    isTouchDevice,
    
    // Screen dimensions
    screenWidth,
    screenHeight,
    
    // Responsive utilities
    getResponsiveValue: <T>(mobile: T, tablet: T, desktop: T): T => {
      if (isMobile) return mobile;
      if (isTablet) return tablet;
      return desktop;
    },
    
    // Breakpoint utilities
    isBreakpoint: (breakpoint: 'sm' | 'md' | 'lg' | 'xl') => {
      switch (breakpoint) {
        case 'sm': return screenWidth >= 640;
        case 'md': return screenWidth >= 768;
        case 'lg': return screenWidth >= 1024;
        case 'xl': return screenWidth >= 1280;
        default: return false;
      }
    },
  };
}

// Legacy exports for backward compatibility
export function useMobile() {
  const { isMobile, isTablet, isSmallScreen, screenWidth } = useResponsive();
  
  return {
    isMobile,
    isTablet,
    isSmallScreen,
    screenWidth,
  };
}

export function useIframeDetection() {
  const { isInIframe } = useResponsive();
  
  return {
    isInIframe,
  };
}