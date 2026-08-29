import express from 'express';
import { CoinbaseAPI, CoinbaseCredentials } from '../services/coinbase-api';

const router = express.Router();

// Middleware to check if user is authenticated
const isAuthenticated = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (req.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ error: 'Not authenticated' });
};

/**
 * Validate Coinbase Advanced API credentials
 * This endpoint validates API credentials against the Coinbase Advanced API (v3)
 */
router.post('/api/exchange/coinbase/validate', isAuthenticated, async (req: express.Request, res: express.Response) => {
  try {
    const { apiKey, apiSecret } = req.body;
    
    if (!apiKey || !apiSecret) {
      return res.status(400).json({ 
        success: false, 
        message: 'API key and secret are required' 
      });
    }

    const credentials: CoinbaseCredentials = {
      apiKey,
      apiSecret
    };

    console.log('Validating Coinbase Advanced API credentials');
    
    try {
      const coinbaseApi = new CoinbaseAPI(credentials);
      const isValid = await coinbaseApi.verifyCredentials();
      
      if (isValid) {
        console.log('Successfully verified Coinbase Advanced API credentials');
        return res.json({ 
          success: true,
          message: 'API credentials are valid'
        });
      } else {
        console.log('Coinbase Advanced API credential verification failed');
        return res.status(401).json({ 
          success: false,
          message: 'Invalid API credentials'
        });
      }
    } catch (verifyError) {
      console.error('Error during credential verification:', verifyError);
      return res.status(401).json({ 
        success: false,
        message: verifyError instanceof Error ? verifyError.message : 'Authentication failed'
      });
    }
  } catch (error) {
    console.error('Error validating Coinbase credentials:', error);
    return res.status(500).json({ 
      success: false, 
      message: error instanceof Error ? error.message : 'An unknown error occurred' 
    });
  }
});

/**
 * Test buy signal with Coinbase Advanced API
 * This endpoint makes a test market buy order using the Advanced API
 */
router.post('/api/exchange/coinbase/test-buy', isAuthenticated, async (req: express.Request, res: express.Response) => {
  try {
    const { apiKey, apiSecret, symbol, amount } = req.body;
    
    if (!apiKey || !apiSecret || !symbol) {
      return res.status(400).json({ 
        success: false, 
        message: 'API key, secret, and symbol are required' 
      });
    }

    const credentials: CoinbaseCredentials = {
      apiKey,
      apiSecret
    };

    const coinbaseApi = new CoinbaseAPI(credentials);
    
    // First verify credentials
    const isValid = await coinbaseApi.verifyCredentials();
    if (!isValid) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid API credentials' 
      });
    }

    // Get current market price
    const price = await coinbaseApi.getMarketPrice(symbol);
    
    // Use a very small amount for test orders (0.0001 BTC or equivalent)
    const testAmount = amount || 0.0001;
    
    // Execute a test buy order
    const orderResult = await coinbaseApi.testBuyOrder(symbol, testAmount);
    
    return res.json({
      success: true,
      message: 'Test buy order executed successfully',
      data: {
        price,
        order: orderResult,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error executing test buy:', error);
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'An unknown error occurred'
    });
  }
});

/**
 * Test sell signal with Coinbase Advanced API
 * This endpoint makes a test market sell order using the Advanced API
 */
router.post('/api/exchange/coinbase/test-sell', isAuthenticated, async (req: express.Request, res: express.Response) => {
  try {
    const { apiKey, apiSecret, symbol, amount } = req.body;
    
    if (!apiKey || !apiSecret || !symbol) {
      return res.status(400).json({ 
        success: false, 
        message: 'API key, secret, and symbol are required' 
      });
    }

    const credentials: CoinbaseCredentials = {
      apiKey,
      apiSecret
    };

    const coinbaseApi = new CoinbaseAPI(credentials);
    
    // First verify credentials
    const isValid = await coinbaseApi.verifyCredentials();
    if (!isValid) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid API credentials' 
      });
    }

    // Get current market price
    const price = await coinbaseApi.getMarketPrice(symbol);
    
    // Use a very small amount for test orders (0.0001 BTC or equivalent)
    const testAmount = amount || 0.0001;
    
    // Execute a test sell order
    const orderResult = await coinbaseApi.testSellOrder(symbol, testAmount);
    
    return res.json({
      success: true,
      message: 'Test sell order executed successfully',
      data: {
        price,
        order: orderResult,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error executing test sell:', error);
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'An unknown error occurred'
    });
  }
});

/**
 * Get current market price from Coinbase Advanced API
 * This endpoint fetches the current price for a trading pair
 */
router.get('/api/exchange/coinbase/price/:symbol', isAuthenticated, async (req: express.Request, res: express.Response) => {
  try {
    const { symbol } = req.params;
    const { apiKey, apiSecret } = req.query as {
      apiKey?: string;
      apiSecret?: string;
    };
    
    if (!apiKey || !apiSecret || !symbol) {
      return res.status(400).json({ 
        success: false, 
        message: 'API key, secret, and symbol are required' 
      });
    }

    const credentials: CoinbaseCredentials = {
      apiKey,
      apiSecret
    };

    const coinbaseApi = new CoinbaseAPI(credentials);
    const price = await coinbaseApi.getMarketPrice(symbol);
    
    return res.json({
      success: true,
      data: {
        price,
        symbol,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error fetching market price:', error);
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'An unknown error occurred'
    });
  }
});

/**
 * Get user balances from Coinbase Advanced API
 * This endpoint fetches all account balances
 */
router.post('/api/exchange/coinbase/balances', isAuthenticated, async (req: express.Request, res: express.Response) => {
  try {
    const { apiKey, apiSecret } = req.body;
    
    if (!apiKey || !apiSecret) {
      return res.status(400).json({ 
        success: false, 
        message: 'API key and secret are required' 
      });
    }

    const credentials: CoinbaseCredentials = {
      apiKey,
      apiSecret
    };

    const coinbaseApi = new CoinbaseAPI(credentials);
    const balances = await coinbaseApi.getBalances();
    
    return res.json({
      success: true,
      data: {
        balances,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error fetching balances:', error);
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'An unknown error occurred'
    });
  }
});

export default router;