#!/usr/bin/env node

/**
 * Debug authentication flow issues
 */

import fetch from 'node-fetch';
import fs from 'fs';

const BASE_URL = 'http://localhost:5000';

async function debugAuthIssues() {
  console.log('🔍 Debugging Authentication Issues...\n');
  
  // Test 1: Fresh login and get token
  console.log('1️⃣  Creating fresh login session...');
  const loginResponse = await fetch(`${BASE_URL}/api/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      email: 'justin@bingbot.io',
      password: process.env.ADMIN_PASSWORD || 'admin123',
      rememberMe: true
    })
  });
  
  if (!loginResponse.ok) {
    console.log('❌ Login failed:', loginResponse.status, loginResponse.statusText);
    return;
  }
  
  const loginData = await loginResponse.json();
  const authToken = loginData.authToken;
  const setCookies = loginResponse.headers.get('set-cookie') || '';
  
  console.log('✅ Login successful');
  console.log('   Token length:', authToken?.length || 0);
  console.log('   Set-Cookie headers:', setCookies.length > 0 ? 'Present' : 'Missing');
  console.log('');
  
  // Test 2: API calls with different auth methods
  console.log('2️⃣  Testing different authentication methods...\n');
  
  // Method A: Token in Authorization header
  console.log('Method A: Authorization Bearer header');
  try {
    const tokenResponse = await fetch(`${BASE_URL}/api/user`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json'
      }
    });
    console.log(`   /api/user: ${tokenResponse.status} ${tokenResponse.statusText}`);
    
    const botsTokenResponse = await fetch(`${BASE_URL}/api/bots`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json'
      }
    });
    console.log(`   /api/bots: ${botsTokenResponse.status} ${botsTokenResponse.statusText}`);
    
    if (botsTokenResponse.ok) {
      const bots = await botsTokenResponse.json();
      console.log(`   ✅ Bots loaded: ${bots.length} found\n`);
    } else {
      const error = await botsTokenResponse.json();
      console.log(`   ❌ Error: ${error.error || error.message}\n`);
    }
  } catch (error) {
    console.log(`   ❌ Request failed: ${error.message}\n`);
  }
  
  // Method B: Session cookies
  console.log('Method B: Session cookies');
  try {
    const cookieArray = setCookies.split(',').map(cookie => cookie.split(';')[0]).join('; ');
    console.log('   Using cookies:', cookieArray.substring(0, 50) + '...');
    
    const userCookieResponse = await fetch(`${BASE_URL}/api/user`, {
      headers: {
        'Cookie': cookieArray,
        'Content-Type': 'application/json'
      }
    });
    console.log(`   /api/user: ${userCookieResponse.status} ${userCookieResponse.statusText}`);
    
    const botsCookieResponse = await fetch(`${BASE_URL}/api/bots`, {
      headers: {
        'Cookie': cookieArray,
        'Content-Type': 'application/json'
      }
    });
    console.log(`   /api/bots: ${botsCookieResponse.status} ${botsCookieResponse.statusText}`);
    
    if (botsCookieResponse.ok) {
      const bots = await botsCookieResponse.json();
      console.log(`   ✅ Bots loaded: ${bots.length} found\n`);
    } else {
      const error = await botsCookieResponse.json();
      console.log(`   ❌ Error: ${error.error || error.message}\n`);
    }
  } catch (error) {
    console.log(`   ❌ Request failed: ${error.message}\n`);
  }
  
  // Method C: Credentials include
  console.log('Method C: Credentials include (browser-style)');
  try {
    const credentialsResponse = await fetch(`${BASE_URL}/api/bots`, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json'
      }
    });
    console.log(`   /api/bots: ${credentialsResponse.status} ${credentialsResponse.statusText}`);
    
    if (credentialsResponse.ok) {
      const bots = await credentialsResponse.json();
      console.log(`   ✅ Bots loaded: ${bots.length} found\n`);
    } else {
      const error = await credentialsResponse.json();
      console.log(`   ❌ Error: ${error.error || error.message}\n`);
    }
  } catch (error) {
    console.log(`   ❌ Request failed: ${error.message}\n`);
  }
  
  console.log('📝 RECOMMENDATION:');
  console.log('The frontend should use the working authentication method consistently.');
  console.log('Check which method worked above and ensure all API calls use that approach.');
}

debugAuthIssues().catch(console.error);