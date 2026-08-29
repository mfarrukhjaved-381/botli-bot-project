#!/usr/bin/env node

/**
 * JWT Configuration Diagnostic Script
 * Helps diagnose JWT secret availability for AWS production deployment
 */

console.log('🔍 JWT Configuration Diagnostic Script');
console.log('=====================================');

console.log('\n📊 Environment Information:');
console.log(`NODE_ENV: ${process.env.NODE_ENV}`);
console.log(`AWS Region: ${process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || 'not set'}`);

console.log('\n🔐 JWT Secret Sources (masked):');
console.log(`JWT_SECRET: ${process.env.JWT_SECRET ? 'SET (' + process.env.JWT_SECRET.length + ' chars)' : 'NOT SET'}`);
console.log(`SESSION_SECRET: ${process.env.SESSION_SECRET ? 'SET (' + process.env.SESSION_SECRET.length + ' chars)' : 'NOT SET'}`);
console.log(`EMAIL_SECRET_KEY: ${process.env.EMAIL_SECRET_KEY ? 'SET (' + process.env.EMAIL_SECRET_KEY.length + ' chars)' : 'NOT SET'}`);

console.log('\n📋 Database Configuration:');
console.log(`DATABASE_URL: ${process.env.DATABASE_URL ? 'SET (AWS RDS)' : 'NOT SET'}`);

console.log('\n⚡ AWS Services:');
console.log(`AWS_ACCESS_KEY_ID: ${process.env.AWS_ACCESS_KEY_ID ? 'SET' : 'NOT SET'}`);
console.log(`AWS_SECRET_ACCESS_KEY: ${process.env.AWS_SECRET_ACCESS_KEY ? 'SET' : 'NOT SET'}`);

// Test JWT secret availability
console.log('\n🧪 Testing JWT Secret Resolution:');

try {
  // Try the same logic as the secure JWT config
  const envSecret =
    process.env.JWT_SECRET ||
    process.env.SESSION_SECRET ||
    process.env.EMAIL_SECRET_KEY;

  if (envSecret && envSecret.length > 16) {
    console.log('✅ Environment JWT secret available and valid (length > 16)');
    console.log(`   Source: ${process.env.JWT_SECRET ? 'JWT_SECRET' : process.env.SESSION_SECRET ? 'SESSION_SECRET' : 'EMAIL_SECRET_KEY'}`);
    console.log(`   Length: ${envSecret.length} characters`);
  } else {
    console.log('❌ No valid environment JWT secret found');
    if (envSecret) {
      console.log(`   Found secret but too short: ${envSecret.length} characters (need > 16)`);
    }
  }
} catch (error) {
  console.log('❌ Error testing JWT secret resolution:', error.message);
}

console.log('\n🎯 Recommendations:');
if (process.env.NODE_ENV === 'production') {
  const hasValidSecret = (process.env.JWT_SECRET || process.env.SESSION_SECRET || process.env.EMAIL_SECRET_KEY)?.length > 16;
  
  if (hasValidSecret) {
    console.log('✅ Production environment has valid JWT secret available');
  } else {
    console.log('⚠️  CRITICAL: Production environment lacks valid JWT secret');
    console.log('   Set one of: JWT_SECRET, SESSION_SECRET, or EMAIL_SECRET_KEY (>16 chars)');
  }
} else {
  console.log('ℹ️  Development environment - fallback secrets available');
}

console.log('\n🔚 Diagnostic complete');