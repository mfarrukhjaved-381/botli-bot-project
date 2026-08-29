#!/usr/bin/env node

/**
 * Session Authentication Test
 * Tests session persistence and API access after login
 */

import fetch from 'node-fetch';
import fs from 'fs';

const BASE_URL = 'http://localhost:5000';

// Parse cookies from file
function parseCookieFile(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const cookies = [];
    
    content.split('\n').forEach(line => {
      if (line.trim() && !line.startsWith('#')) {
        const parts = line.split('\t');
        if (parts.length >= 7) {
          const name = parts[5];
          const value = parts[6];
          cookies.push(`${name}=${value}`);
        }
      }
    });
    
    return cookies.join('; ');
  } catch (error) {
    console.log('Could not read cookie file:', error.message);
    return '';
  }
}

async function testSessionAuth() {
  console.log('🔐 Testing Session Authentication...\n');
  
  const sessionCookies = parseCookieFile('session_cookies.txt');
  console.log('Session cookies:', sessionCookies.substring(0, 100) + '...\n');
  
  if (!sessionCookies) {
    console.log('❌ No session cookies found, running fresh login...');
    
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
    
    if (loginResponse.ok) {
      const userData = await loginResponse.json();
      console.log(`✅ Fresh login successful: ${userData.email}`);
      
      // Extract cookies from response
      const setCookieHeader = loginResponse.headers.get('set-cookie');
      if (setCookieHeader) {
        const cookies = setCookieHeader.split(',').map(cookie => cookie.split(';')[0]).join('; ');
        console.log('Fresh cookies:', cookies.substring(0, 100) + '...\n');
        
        // Test API access with fresh cookies
        await testApiAccess(cookies);
      }
    } else {
      console.log('❌ Fresh login failed');
    }
  } else {
    await testApiAccess(sessionCookies);
  }
}

async function testApiAccess(cookies) {
  console.log('🧪 Testing API access with session cookies...\n');
  
  // Test 1: User endpoint
  console.log('1️⃣  Testing /api/user...');
  try {
    const userResponse = await fetch(`${BASE_URL}/api/user`, {
      headers: {
        'Cookie': cookies,
        'Content-Type': 'application/json'
      }
    });
    
    console.log(`   Status: ${userResponse.status} ${userResponse.statusText}`);
    if (userResponse.ok) {
      const user = await userResponse.json();
      console.log(`   ✅ User: ${user.email} (${user.role})\n`);
    } else {
      const error = await userResponse.json();
      console.log(`   ❌ Error: ${error.message}\n`);
    }
  } catch (error) {
    console.log(`   ❌ Request failed: ${error.message}\n`);
  }
  
  // Test 2: Bots endpoint
  console.log('2️⃣  Testing /api/bots...');
  try {
    const botsResponse = await fetch(`${BASE_URL}/api/bots`, {
      headers: {
        'Cookie': cookies,
        'Content-Type': 'application/json'
      }
    });
    
    console.log(`   Status: ${botsResponse.status} ${botsResponse.statusText}`);
    if (botsResponse.ok) {
      const bots = await botsResponse.json();
      console.log(`   ✅ Bots loaded: ${bots.length} found\n`);
      
      // Show bot details
      bots.slice(0, 3).forEach(bot => {
        console.log(`   - ${bot.name} (ID: ${bot.id})`);
        console.log(`     Exchange: ${bot.config?.exchange || 'None'}`);
        console.log(`     API Key: ${!!bot.config?.apiKey ? 'Configured' : 'Missing'}\n`);
      });
      
    } else {
      const error = await botsResponse.json();
      console.log(`   ❌ Error: ${error.error || error.message}\n`);
    }
  } catch (error) {
    console.log(`   ❌ Request failed: ${error.message}\n`);
  }
  
  // Test 3: Webhook signals endpoint
  console.log('3️⃣  Testing /api/webhook-signals...');
  try {
    const signalsResponse = await fetch(`${BASE_URL}/api/webhook-signals`, {
      headers: {
        'Cookie': cookies,
        'Content-Type': 'application/json'
      }
    });
    
    console.log(`   Status: ${signalsResponse.status} ${signalsResponse.statusText}`);
    if (signalsResponse.ok) {
      const signalsData = await signalsResponse.json();
      console.log(`   ✅ Signals loaded: ${signalsData.signals?.length || 0} found\n`);
    } else {
      const error = await signalsResponse.json();
      console.log(`   ❌ Error: ${error.error || error.message}\n`);
    }
  } catch (error) {
    console.log(`   ❌ Request failed: ${error.message}\n`);
  }
}

testSessionAuth().catch(console.error);