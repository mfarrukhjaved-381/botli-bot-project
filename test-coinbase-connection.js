#!/usr/bin/env node

// Quick test script to verify standard Coinbase Advanced API connection
// This uses the standard Advanced Trading API format (not CDP)

const crypto = require('crypto');

async function testCoinbaseConnection(apiKey, apiSecret) {
  console.log('🧪 Testing standard Coinbase Advanced Trading API connection...');
  console.log(`📋 API Key format: ${apiKey.substring(0, 20)}...`);
  console.log(`🔑 Private Key length: ${apiSecret.length} chars`);
  
  try {
    // Standard Advanced Trading API JWT format
    const method = 'GET';
    const endpoint = '/accounts';
    const uri = `${method} api.coinbase.com/api/v3/brokerage${endpoint}`;
    
    const payload = {
      iss: "cdp",
      nbf: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 120,
      sub: apiKey,
      uri: uri
    };
    
    console.log('📝 JWT Payload:', JSON.stringify(payload, null, 2));
    
    // Create JWT header
    const header = {
      typ: 'JWT',
      alg: 'ES256',
      kid: apiKey,
      nonce: Math.random().toString(36).substring(2, 15)
    };
    
    const encodedHeader = Buffer.from(JSON.stringify(header)).toString('base64url');
    const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const data = `${encodedHeader}.${encodedPayload}`;
    
    // Sign with the private key
    const privateKey = apiSecret.replace(/\\n/g, '\n');
    console.log('🔍 Private key analysis:', {
      hasBeginPrivateKey: privateKey.includes('-----BEGIN PRIVATE KEY-----'),
      hasBeginECPrivateKey: privateKey.includes('-----BEGIN EC PRIVATE KEY-----'),
      lineCount: privateKey.split('\n').length
    });
    
    const sign = crypto.createSign('sha256');
    sign.update(data);
    const signature = sign.sign(privateKey, 'base64url');
    const jwt = `${data}.${signature}`;
    
    console.log(`✅ JWT generated successfully: ${jwt.length} characters`);
    
    // Test the API call
    const response = await fetch('https://api.coinbase.com/api/v3/brokerage/accounts', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${jwt}`,
        'Content-Type': 'application/json'
      }
    });
    
    console.log(`🌐 API Response: ${response.status} ${response.statusText}`);
    
    if (response.ok) {
      const data = await response.json();
      console.log('🎉 SUCCESS! Your standard Coinbase Advanced API key works perfectly!');
      console.log(`📊 Found ${data.accounts?.length || 0} accounts`);
      return true;
    } else {
      const errorText = await response.text();
      console.log('❌ API call failed:', errorText);
      return false;
    }
    
  } catch (error) {
    console.error('💥 Test failed:', error.message);
    return false;
  }
}

// Instructions for manual testing
console.log(`
🔧 To test your standard Coinbase Advanced API key, run:

node test-coinbase-connection.js "YOUR_API_KEY" "YOUR_PRIVATE_KEY"

Or paste your credentials directly into the bot creation dialog.
Your standard Advanced Trading API keys should work perfectly!
`);

// If credentials provided as arguments
if (process.argv[2] && process.argv[3]) {
  testCoinbaseConnection(process.argv[2], process.argv[3])
    .then(success => {
      process.exit(success ? 0 : 1);
    });
}