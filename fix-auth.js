#!/usr/bin/env node

/**
 * Authentication Fix Test
 * Tests various authentication approaches to identify why bot data isn't loading
 */

import fetch from 'node-fetch';

const BASE_URL = 'http://localhost:5000';

async function testAuthMethods() {
  console.log('🔐 Testing Authentication Methods...\n');
  
  // Test 1: Check auth with existing session
  console.log('1️⃣  Testing existing session cookie authentication...');
  try {
    const response = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: {
        'Cookie': 'botli.sid=heynf08L846XbQC5L41d4pY9AyCZmzHT',
        'Content-Type': 'application/json'
      }
    });
    
    console.log(`   Status: ${response.status} ${response.statusText}`);
    if (response.ok) {
      const userData = await response.json();
      console.log(`   ✅ Session valid: ${userData.email || userData.username || 'User found'}`);
      console.log(`   Role: ${userData.role}, Admin: ${userData.isAdmin || userData.is_admin}`);
      
      // Test bot access with this session
      console.log('\n2️⃣  Testing bot data access with valid session...');
      const botResponse = await fetch(`${BASE_URL}/api/bots`, {
        headers: {
          'Cookie': 'botli.sid=heynf08L846XbQC5L41d4pY9AyCZmzHT',
          'Content-Type': 'application/json'
        }
      });
      
      console.log(`   Bot API Status: ${botResponse.status} ${botResponse.statusText}`);
      if (botResponse.ok) {
        const bots = await botResponse.json();
        console.log(`   ✅ Bot data loaded: ${bots.length} bots found`);
        if (bots.length > 0) {
          console.log(`   Sample bot: ${bots[0].name} (ID: ${bots[0].id})`);
        }
      } else {
        const error = await botResponse.json();
        console.log(`   ❌ Bot data failed: ${error.message || error.error}`);
        console.log(`   Required level: ${error.requiredLevel || 'N/A'}`);
      }
    } else {
      console.log(`   ❌ Session invalid`);
    }
  } catch (error) {
    console.log(`   ❌ Error: ${error.message}`);
  }
  
  // Test 2: Check if we can access public endpoints
  console.log('\n3️⃣  Testing public marketplace data access...');
  try {
    const marketplaceResponse = await fetch(`${BASE_URL}/api/bots/published`);
    console.log(`   Marketplace Status: ${marketplaceResponse.status} ${marketplaceResponse.statusText}`);
    
    if (marketplaceResponse.ok) {
      const marketplaceBots = await marketplaceResponse.json();
      console.log(`   ✅ Marketplace data loaded: ${marketplaceBots.length} public bots`);
      if (marketplaceBots.length > 0) {
        console.log(`   Sample marketplace bot: ${marketplaceBots[0].name}`);
        console.log(`   AERO bot found: ${marketplaceBots.find(b => b.token === 'AERO') ? 'Yes' : 'No'}`);
      }
    } else {
      console.log(`   ❌ Marketplace data failed`);
    }
  } catch (error) {
    console.log(`   ❌ Error: ${error.message}`);
  }
  
  console.log('\n📋 Authentication Diagnosis Summary:');
  console.log('=====================================');
  console.log('If session is valid but bot data fails:');
  console.log('- Session middleware may be misconfigured');
  console.log('- Authentication level mismatch between endpoints');
  console.log('- Cookie domain/path issues in deployment');
  console.log('\nIf marketplace data works but user data doesn\'t:');
  console.log('- Authentication middleware is working for public endpoints');
  console.log('- User-specific endpoints require different auth level');
  console.log('- Session validation may be inconsistent');
}

testAuthMethods().catch(console.error);