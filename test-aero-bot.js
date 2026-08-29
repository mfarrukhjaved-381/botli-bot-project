#!/usr/bin/env node

/**
 * Direct AERO Bot API Connection Diagnostic Script
 * Tests the Coinbase API connection for the AERO bot without requiring web authentication
 */

import crypto from 'crypto';
import fetch from 'node-fetch';

// AERO bot credentials from database
const credentials = {
  apiKey: "organizations/b3e15b83-8173-4f5b-a128-3c744cecd36b/apiKeys/164182df-143d-4f66-8c0c-db849daa77b6",
  apiSecret: "-----BEGIN EC PRIVATE KEY-----\nMHcCAQEEIBIyioq6+zOz4q2t0dzymjZ/dLw77KLRxzsJsoUw5TmkoAoGCCqGSM49\nAwEHoUQDQgAEUdde9Ltq3buyFe2/baTtA6VkadZ8l0bzZ8qdvQ69DC+FnzbS6Gq+\n1ZXlXTWsbXfdIQ+JPPKgJJ0/M6jsx9N3WQ==\n-----END EC PRIVATE KEY-----\n"
};

const COINBASE_ADVANCED_URL = 'https://api.coinbase.com/api/v3';
const API_VERSION = '2023-05-12';

// Extract API key ID from full path
const apiKeyParts = credentials.apiKey.split('/');
const apiKeyId = apiKeyParts.length > 1 ? apiKeyParts[apiKeyParts.length - 1] : credentials.apiKey;

console.log(`Testing AERO Bot API Connection`);
console.log(`API Key ID: ${apiKeyId.substring(0, 4)}...${apiKeyId.substring(apiKeyId.length - 4)}`);
console.log(`Exchange: Coinbase Advanced API`);
console.log(`Pair: AERO/USDC`);
console.log(`----------------------------`);

// Generate signature for Coinbase API (improved version)
function generateSignature(timestamp, method, requestPath, body = '') {
  const message = timestamp + method + requestPath + body;
  
  try {
    let key;
    
    // Handle EC private key format (PEM)
    if (credentials.apiSecret.includes('BEGIN EC PRIVATE KEY')) {
      console.log('✅ Processing EC private key for HMAC signature');
      
      // For Coinbase Advanced API, we need to use the raw private key bytes
      // Extract the base64 content between the PEM headers
      const pemContent = credentials.apiSecret
        .replace(/-----BEGIN EC PRIVATE KEY-----/, '')
        .replace(/-----END EC PRIVATE KEY-----/, '')
        .replace(/\n/g, '');
      
      // The PEM content is base64 encoded DER format
      // For HMAC, we use the raw key as provided by Coinbase
      key = Buffer.from(pemContent, 'base64');
    } else {
      // Standard base64 encoded secret (legacy format)
      key = Buffer.from(credentials.apiSecret, 'base64');
    }
    
    const hmac = crypto.createHmac('sha256', key);
    const signature = hmac.update(message).digest('base64');
    
    return signature;
  } catch (error) {
    console.error('❌ Error generating signature:', error.message);
    throw error;
  }
}

// Make authenticated request to Coinbase API
async function makeRequest(method, endpoint, body = null) {
  try {
    // Get server time first
    let timestamp;
    try {
      const timeResponse = await fetch(`${COINBASE_ADVANCED_URL}/brokerage/time`);
      const timeData = await timeResponse.json();
      timestamp = timeData.epochSeconds;
    } catch {
      timestamp = Math.floor(Date.now() / 1000).toString();
    }
    
    const url = `${COINBASE_ADVANCED_URL}${endpoint}`;
    const bodyStr = body ? JSON.stringify(body) : '';
    
    const signature = generateSignature(timestamp, method, endpoint, bodyStr);
    
    const headers = {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'CB-ACCESS-KEY': apiKeyId,
      'CB-ACCESS-SIGN': signature,
      'CB-ACCESS-TIMESTAMP': timestamp,
      'CB-VERSION': API_VERSION,
    };

    console.log(`\n🔄 Making ${method} request to: ${endpoint}`);
    
    const response = await fetch(url, {
      method,
      headers,
      body: bodyStr || undefined,
    });

    const responseText = await response.text();
    
    if (!response.ok) {
      console.error(`❌ API Error: ${response.status} - ${responseText}`);
      return { error: true, status: response.status, message: responseText };
    }

    return responseText ? JSON.parse(responseText) : null;
  } catch (error) {
    console.error(`❌ Request Error: ${error.message}`);
    return { error: true, message: error.message };
  }
}

// Run diagnostic tests
async function runDiagnostics() {
  console.log('\n📋 Running API Connection Diagnostics...\n');
  
  // Test 1: Server Time (no auth required)
  try {
    console.log('🕐 Test 1: Server Time Access');
    const timeResponse = await fetch(`${COINBASE_ADVANCED_URL}/brokerage/time`);
    const timeData = await timeResponse.json();
    console.log(`✅ Server time: ${timeData.epochSeconds} (${new Date(timeData.epochSeconds * 1000)})`);
  } catch (error) {
    console.log(`❌ Server time failed: ${error.message}`);
  }
  
  // Test 2: Verify credentials with accounts endpoint
  console.log('\n🔐 Test 2: Credential Verification');
  const accountsResult = await makeRequest('GET', '/brokerage/accounts');
  if (accountsResult.error) {
    console.log(`❌ Credentials invalid: ${accountsResult.message}`);
  } else {
    console.log(`✅ Credentials valid! Found ${accountsResult.accounts?.length || 0} accounts`);
    
    // Show relevant balances
    if (accountsResult.accounts) {
      const relevantAccounts = accountsResult.accounts.filter(acc => 
        acc.currency === 'USDC' || acc.currency === 'AERO'
      );
      console.log('\n💰 Relevant Account Balances:');
      relevantAccounts.forEach(acc => {
        const available = parseFloat(acc.available_balance?.value || '0');
        const hold = parseFloat(acc.hold?.value || '0');
        console.log(`   ${acc.currency}: Available: ${available}, Hold: ${hold}, Total: ${available + hold}`);
      });
    }
  }
  
  // Test 3: AERO-USDC Market Data
  console.log('\n📊 Test 3: AERO-USDC Market Price');
  const priceResult = await makeRequest('GET', '/brokerage/products/AERO-USDC');
  if (priceResult.error) {
    console.log(`❌ Market price failed: ${priceResult.message}`);
  } else {
    console.log(`✅ Current AERO-USDC price: $${priceResult.price || 'N/A'}`);
    console.log(`   Base min size: ${priceResult.base_min_size || 'N/A'}`);
    console.log(`   Quote increment: ${priceResult.quote_increment || 'N/A'}`);
  }
  
  // Test 4: Product availability
  console.log('\n🛍️  Test 4: AERO Product Information');
  const productResult = await makeRequest('GET', '/brokerage/products');
  if (productResult.error) {
    console.log(`❌ Products endpoint failed: ${productResult.message}`);
  } else {
    const aeroProducts = productResult.products?.filter(p => p.product_id.includes('AERO')) || [];
    console.log(`✅ Found ${aeroProducts.length} AERO trading pairs:`);
    aeroProducts.forEach(p => {
      console.log(`   ${p.product_id}: ${p.status} (${p.trading_disabled ? 'Trading Disabled' : 'Trading Enabled'})`);
    });
  }
  
  console.log('\n📈 Diagnostic Summary:');
  console.log('=====================================');
  if (accountsResult.error) {
    console.log('🔴 CRITICAL: API credentials are not working');
    console.log('   This explains why the AERO bot cannot fetch data');
    console.log('   Possible causes:');
    console.log('   - API key expired or revoked');
    console.log('   - EC private key format incompatible with HMAC signing');
    console.log('   - Coinbase API permissions insufficient');
    console.log('   - Network connectivity issues');
  } else {
    console.log('🟢 SUCCESS: API credentials are working correctly');
    console.log('   The AERO bot should be able to fetch data');
    console.log('   If data fetching is still failing, check:');
    console.log('   - WebSocket connection issues');
    console.log('   - Frontend query logic');
    console.log('   - Cache invalidation problems');
  }
}

// Run the diagnostic
runDiagnostics().catch(console.error);