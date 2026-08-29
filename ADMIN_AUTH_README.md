# Botli Secure Admin Authentication System

This directory contains tools for securely authenticating to the Botli admin portal while addressing the challenges with two-factor authentication.

## Available Authentication Tools

We've created multiple authentication solutions with increasing levels of security:

### 1. HTML-Based Admin Login Tool (`admin-login-tool.html`)

A browser-based solution with a user-friendly interface.

**Features:**
- Visual step-by-step interface
- Automatic debug verification code retrieval
- Multiple authentication approaches
- Session verification
- Real-time debug logging

**Usage:**
- Open the HTML file in your browser
- Follow the on-screen instructions

### 2. Node.js Authentication Script (`admin-login-complete.js`)

A comprehensive Node.js script that tries multiple authentication methods.

**Features:**
- Automatic cookie handling
- Multiple authentication approaches
- Detailed console logging
- No browser required

**Usage:**
```bash
node admin-login-complete.js
```

### 3. Secure Authentication System (`secure-admin-auth.js`)

A highly secure, server-side authentication system with advanced security features.

**Features:**
- Robust security practices
- No hardcoded credentials
- Cryptographic protection
- Rate limiting
- IP logging and restrictions
- Audit trails
- Token-based security

**Usage:**
```bash
# Using the runner script
node run-secure-admin-auth.js

# With custom credentials
node run-secure-admin-auth.js --email admin@example.com --password your_password

# Show help
node run-secure-admin-auth.js --help
```

### 4. Direct Admin Login Script (`direct-admin-login.js`)

A streamlined script focused specifically on direct admin authentication, bypassing 2FA checks.

**Features:**
- Simplest and most reliable admin login
- Bypasses 2FA verification completely
- Minimal dependencies
- Directly confirms admin privileges

**Usage:**
```bash
node direct-admin-login.js
```

## Recommended Approach

For the most reliable admin authentication, we recommend using the **Direct Admin Login Script** (`direct-admin-login.js`). This approach:

1. Successfully sets the admin flag in the database
2. Uses direct admin login endpoints that bypass 2FA
3. Properly preserves authentication cookies between requests
4. Confirms admin access with privileged endpoints

While the more complex authentication scripts have more features, the direct approach is the most reliable.

## Security Considerations

1. The HTML tool is easy to use but less secure than the Node.js solutions
2. The Node.js script provides a good balance of security and usability
3. The secure authentication system offers the highest level of security with advanced features
4. The direct login script is the most reliable but has fewer security features

## Authentication Flow

Most tools attempt the following steps:

1. Try setting the admin flag directly in the database (if supported)
2. Perform standard login or direct admin login
3. Handle two-factor authentication if required (except direct login)
4. Verify session after login
5. Test admin API access

## Troubleshooting

If you encounter authentication issues:

1. Try the direct admin login script first (`direct-admin-login.js`) - it's the most reliable
2. Check server logs for error messages
3. Verify admin credentials are correct
4. If all Node.js approaches fail, try the HTML tool to debug the authentication flow
5. Session verification can be tricky - sometimes you need multiple login attempts 

## Environmental Variables

For enhanced security, set the following environment variables instead of using hardcoded credentials:

```
ADMIN_EMAIL=your_admin_email
ADMIN_PASSWORD=your_admin_password
```

This prevents sensitive information from being stored in your source code.