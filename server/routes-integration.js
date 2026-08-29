/**
 * Routes Integration Module
 * 
 * This module integrates our CommonJS-based email verification service
 * with the main ESM-based application.
 */

// Import the email verification routes
const emailVerificationRoutes = require('./routes/email-verification.cjs');

/**
 * Register all CommonJS-based routes with the Express app
 * This function should be called from the main routes.ts file
 */
function registerCommonJSRoutes(app) {
  console.log('Registering CommonJS routes...');
  
  // Register email verification routes
  app.use('/api/email-verification', emailVerificationRoutes);
  
  // Log successful registration
  console.log('CommonJS routes registered successfully');
  
  return true;
}

// Export the registration function
module.exports = {
  registerCommonJSRoutes
};