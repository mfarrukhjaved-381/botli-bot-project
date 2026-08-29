#!/usr/bin/env node

/**
 * Quick Login Script - Sets up proper authentication session
 */

import fetch from 'node-fetch';

const BASE_URL = 'http://localhost:5000';

async function quickLogin() {
  console.log('🔐 Attempting quick login...');
  
  try {
    // First, try to login with admin credentials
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
    
    console.log(`Login response: ${loginResponse.status} ${loginResponse.statusText}`);
    
    if (loginResponse.ok) {
      const userData = await loginResponse.json();
      console.log(`✅ Login successful: ${userData.email} (${userData.role})`);
      
      // Get the session cookie from the response
      const cookies = loginResponse.headers.get('set-cookie');
      console.log('Session cookies received:', !!cookies);
      
      if (cookies) {
        const sessionCookie = cookies.split(';')[0]; // Extract the main session cookie
        console.log('Session cookie:', sessionCookie);
        
        // Test bot access with the session
        console.log('\n🤖 Testing bot data access...');
        const botResponse = await fetch(`${BASE_URL}/api/bots`, {
          headers: {
            'Cookie': sessionCookie,
            'Content-Type': 'application/json'
          }
        });
        
        console.log(`Bot API response: ${botResponse.status} ${botResponse.statusText}`);
        
        if (botResponse.ok) {
          const bots = await botResponse.json();
          console.log(`✅ Bot data loaded: ${bots.length} bots`);
          
          // Show details about bots
          bots.forEach(bot => {
            console.log(`- ${bot.name} (ID: ${bot.id}) - Exchange: ${bot.config?.exchange || 'None'}`);
          });
          
          // Find AERO bot
          const aeroBot = bots.find(bot => bot.name.includes('AERO'));
          if (aeroBot) {
            console.log(`\n🎯 AERO bot found: ${aeroBot.name}`);
            console.log(`- API Key configured: ${!!aeroBot.config?.apiKey}`);
            console.log(`- Exchange: ${aeroBot.config?.exchange}`);
            console.log(`- Active: ${aeroBot.active}`);
          }
          
        } else {
          const error = await botResponse.json();
          console.log(`❌ Bot access failed: ${error.error || error.message}`);
        }
      }
      
    } else {
      const error = await loginResponse.json();
      console.log(`❌ Login failed: ${error.message}`);
      
      // Try with different credentials
      console.log('\n🔄 Trying alternate login method...');
      const altLoginResponse = await fetch(`${BASE_URL}/api/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: 'admin',
          password: process.env.ADMIN_PASSWORD || 'admin123',
          rememberMe: true
        })
      });
      
      if (altLoginResponse.ok) {
        const altUserData = await altLoginResponse.json();
        console.log(`✅ Alternate login successful: ${altUserData.email}`);
      } else {
        const altError = await altLoginResponse.json();
        console.log(`❌ Alternate login also failed: ${altError.message}`);
      }
    }
    
  } catch (error) {
    console.error(`❌ Login error: ${error.message}`);
  }
}

quickLogin().catch(console.error);