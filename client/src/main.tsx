import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Global error handlers for deployment environments
window.addEventListener('unhandledrejection', function(event) {
  console.error('Unhandled promise rejection:', event.reason);
  console.error('Promise:', event.promise);
  
  // Prevent default browser behavior for unhandled rejections
  event.preventDefault();
  
  // Log additional context if available
  if (event.reason instanceof Error) {
    console.error('Error stack:', event.reason.stack);
  }
});

window.addEventListener('error', function(event) {
  console.error('Global error caught:', event.error);
  console.error('Error source:', event.filename, 'Line:', event.lineno, 'Column:', event.colno);
});

// Deployment URL optimization
const isDeploymentUrl = window.location.hostname.includes('replit.dev');

// Add deployment loading class early
if (isDeploymentUrl) {
  document.body.classList.add('deployment-loading');
}

// Create root and render, then hide loader after React is ready
const root = createRoot(document.getElementById("root")!);

// Hide the initial CSS loader only after React has rendered
root.render(<App />);

// Enhanced deployment loading reliability
const hideLoader = () => {
  const loader = document.getElementById('initial-loader');
  if (loader) {
    loader.style.display = 'none';
  }
  document.body.classList.add('react-loaded');
  
  // Mark deployment as loaded
  if (isDeploymentUrl) {
    document.body.classList.add('loaded');
    document.body.classList.remove('deployment-loading');
  }
};

// Multi-strategy loader hiding for deployment reliability
if (window.requestAnimationFrame) {
  requestAnimationFrame(() => {
    requestAnimationFrame(hideLoader);
  });
} else {
  setTimeout(hideLoader, 100);
}

// Additional fallbacks for deployment environments (extended delays)
setTimeout(hideLoader, isDeploymentUrl ? 1500 : 1000);
setTimeout(hideLoader, isDeploymentUrl ? 3000 : 2500);
