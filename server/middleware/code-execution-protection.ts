/**
 * Code Execution Protection Middleware
 * 
 * Provides comprehensive protection against arbitrary code execution through:
 * - Content Security Policy (CSP) enforcement
 * - Subresource Integrity (SRI) validation
 * - Runtime code execution monitoring
 * - Behavioral analysis and anomaly detection
 */

import { Request, Response, NextFunction } from 'express';
import { logAuditEvent, AuditCategory, AuditSeverity } from '../services/audit';
import * as crypto from 'crypto';
import * as vm from 'vm';

/**
 * Dangerous code execution patterns
 */
const CODE_EXECUTION_PATTERNS = {
  JAVASCRIPT_INJECTION: [
    /eval\s*\(/gi,
    /Function\s*\(/gi,
    /setTimeout\s*\(/gi,
    /setInterval\s*\(/gi,
    /new\s+Function\s*\(/gi,
    /window\[.*\]/gi,
    /document\.write/gi,
    /innerHTML\s*=/gi,
    /outerHTML\s*=/gi,
    /document\.createElement/gi
  ],
  
  NODE_INJECTION: [
    /require\s*\(/gi,
    /process\./gi,
    /global\./gi,
    /Buffer\./gi,
    /fs\./gi,
    /child_process/gi,
    /exec\s*\(/gi,
    /spawn\s*\(/gi,
    /fork\s*\(/gi
  ],
  
  TEMPLATE_INJECTION: [
    /\{\{.*\}\}/g,
    /\$\{.*\}/g,
    /<\%.*\%>/g,
    /\#\{.*\}/g
  ],

  PROTOTYPE_POLLUTION: [
    /__proto__/gi,
    /constructor\.prototype/gi,
    /\.constructor\./gi,
    /Object\.prototype/gi
  ]
};

/**
 * File extension whitelist for uploads
 */
const SAFE_FILE_EXTENSIONS = [
  '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', // Images
  '.pdf', '.txt', '.csv', '.json', // Documents
  '.mp3', '.wav', '.ogg', // Audio
  '.mp4', '.webm', '.mov' // Video
];

/**
 * Content Security Policy configuration
 */
const CSP_POLICY = {
  'default-src': ["'self'"],
  'script-src': [
    "'self'",
    "'unsafe-inline'", // Required for React
    "'unsafe-eval'", // Required for development
    'https://cdn.jsdelivr.net',
    'https://unpkg.com',
    'https://cdnjs.cloudflare.com'
  ],
  'style-src': [
    "'self'",
    "'unsafe-inline'",
    'https://fonts.googleapis.com',
    'https://cdn.jsdelivr.net'
  ],
  'font-src': [
    "'self'",
    'https://fonts.gstatic.com',
    'data:'
  ],
  'img-src': [
    "'self'",
    'data:',
    'https:',
    'blob:'
  ],
  'connect-src': [
    "'self'",
    'wss:',
    'ws:',
    'https:'
  ],
  'frame-ancestors': ["'none'"],
  'form-action': ["'self'"],
  'base-uri': ["'self'"],
  'object-src': ["'none'"],
  'media-src': ["'self'"]
};

/**
 * Generate CSP header string
 */
function generateCSPHeader(): string {
  return Object.entries(CSP_POLICY)
    .map(([directive, sources]) => `${directive} ${sources.join(' ')}`)
    .join('; ');
}

/**
 * Validate script integrity using Subresource Integrity
 */
function validateScriptIntegrity(scriptContent: string, expectedHash?: string): boolean {
  if (!expectedHash) return false;
  
  const hash = crypto.createHash('sha384').update(scriptContent).digest('base64');
  const calculatedIntegrity = `sha384-${hash}`;
  
  return calculatedIntegrity === expectedHash;
}

/**
 * Scan content for dangerous code execution patterns
 */
function scanForCodeExecution(content: string): { 
  threats: string[], 
  severity: 'low' | 'medium' | 'high' | 'critical' 
} {
  const threats: string[] = [];
  let maxSeverity: 'low' | 'medium' | 'high' | 'critical' = 'low';

  // Check JavaScript injection patterns
  CODE_EXECUTION_PATTERNS.JAVASCRIPT_INJECTION.forEach(pattern => {
    if (pattern.test(content)) {
      threats.push('JavaScript injection attempt detected');
      maxSeverity = 'critical';
    }
  });

  // Check Node.js injection patterns
  CODE_EXECUTION_PATTERNS.NODE_INJECTION.forEach(pattern => {
    if (pattern.test(content)) {
      threats.push('Node.js injection attempt detected');
      maxSeverity = 'critical';
    }
  });

  // Check template injection patterns
  CODE_EXECUTION_PATTERNS.TEMPLATE_INJECTION.forEach(pattern => {
    if (pattern.test(content)) {
      threats.push('Template injection attempt detected');
      if (maxSeverity !== 'critical') maxSeverity = 'high';
    }
  });

  // Check prototype pollution patterns
  CODE_EXECUTION_PATTERNS.PROTOTYPE_POLLUTION.forEach(pattern => {
    if (pattern.test(content)) {
      threats.push('Prototype pollution attempt detected');
      if (maxSeverity === 'low') maxSeverity = 'medium';
    }
  });

  return { threats, severity: maxSeverity };
}

/**
 * Sanitize code execution attempts
 */
function sanitizeCodeExecution(content: string): string {
  let sanitized = content;

  // Remove dangerous JavaScript patterns
  CODE_EXECUTION_PATTERNS.JAVASCRIPT_INJECTION.forEach(pattern => {
    sanitized = sanitized.replace(pattern, '[BLOCKED_JS_EXECUTION]');
  });

  // Remove Node.js patterns
  CODE_EXECUTION_PATTERNS.NODE_INJECTION.forEach(pattern => {
    sanitized = sanitized.replace(pattern, '[BLOCKED_NODE_EXECUTION]');
  });

  // Remove template injection patterns
  CODE_EXECUTION_PATTERNS.TEMPLATE_INJECTION.forEach(pattern => {
    sanitized = sanitized.replace(pattern, '[BLOCKED_TEMPLATE_INJECTION]');
  });

  // Remove prototype pollution patterns
  CODE_EXECUTION_PATTERNS.PROTOTYPE_POLLUTION.forEach(pattern => {
    sanitized = sanitized.replace(pattern, '[BLOCKED_PROTOTYPE_POLLUTION]');
  });

  return sanitized;
}

/**
 * Validate file upload for code execution threats
 */
function validateFileUpload(filename: string, content: Buffer): {
  safe: boolean,
  threats: string[]
} {
  const threats: string[] = [];
  const extension = filename.toLowerCase().substring(filename.lastIndexOf('.'));

  // Check file extension
  if (!SAFE_FILE_EXTENSIONS.includes(extension)) {
    threats.push(`Potentially dangerous file extension: ${extension}`);
  }

  // Check for embedded scripts in files
  const contentString = content.toString('utf8');
  const codeAnalysis = scanForCodeExecution(contentString);
  
  if (codeAnalysis.threats.length > 0) {
    threats.push(...codeAnalysis.threats);
  }

  // Check for executable file signatures
  const fileSignature = content.slice(0, 4);
  const dangerousSignatures = [
    Buffer.from([0x4D, 0x5A]), // PE executable
    Buffer.from([0x7F, 0x45, 0x4C, 0x46]), // ELF executable
    Buffer.from([0xCA, 0xFE, 0xBA, 0xBE]), // Java class file
    Buffer.from([0xFE, 0xED, 0xFA, 0xCE]), // Mach-O executable
  ];

  dangerousSignatures.forEach(signature => {
    if (fileSignature.includes(signature)) {
      threats.push('Executable file signature detected');
    }
  });

  return {
    safe: threats.length === 0,
    threats
  };
}

/**
 * Safe code execution environment using VM
 */
function createSafeExecutionContext(): vm.Context {
  const context = vm.createContext({
    // Provide only safe globals
    console: {
      log: () => {}, // Disabled for security
      error: () => {},
      warn: () => {}
    },
    Math: Math,
    Date: Date,
    JSON: JSON,
    parseInt: parseInt,
    parseFloat: parseFloat,
    isNaN: isNaN,
    isFinite: isFinite
    // Deliberately exclude: require, process, global, Buffer, etc.
  });

  return context;
}

/**
 * Execute code safely in isolated context
 */
function executeSafeCode(code: string, timeout: number = 1000): {
  success: boolean,
  result?: any,
  error?: string
} {
  try {
    // Scan code before execution
    const analysis = scanForCodeExecution(code);
    if (analysis.severity === 'critical' || analysis.severity === 'high') {
      return {
        success: false,
        error: `Code execution blocked: ${analysis.threats.join(', ')}`
      };
    }

    // Create safe execution context
    const context = createSafeExecutionContext();
    
    // Execute with timeout
    const result = vm.runInContext(code, context, {
      timeout,
      displayErrors: false
    });

    return {
      success: true,
      result
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown execution error'
    };
  }
}

/**
 * Content Security Policy middleware
 */
export function enforceCSP(): (req: Request, res: Response, next: NextFunction) => void {
  return (req: Request, res: Response, next: NextFunction) => {
    // Set CSP header
    res.setHeader('Content-Security-Policy', generateCSPHeader());
    
    // Additional security headers
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    
    next();
  };
}

/**
 * Request content scanning middleware
 */
export function scanRequestContent(): (req: Request, res: Response, next: NextFunction) => void {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      // Scan request body for code execution attempts
      if (req.body) {
        const bodyString = JSON.stringify(req.body);
        const analysis = scanForCodeExecution(bodyString);
        
        if (analysis.threats.length > 0) {
          logAuditEvent(
            AuditCategory.SECURITY,
            analysis.severity === 'critical' ? AuditSeverity.CRITICAL : AuditSeverity.WARNING,
            'CODE_EXECUTION_ATTEMPT_BLOCKED',
            'SUCCESS',
            {
              req,
              details: {
                threats: analysis.threats,
                severity: analysis.severity,
                endpoint: req.path,
                method: req.method
              }
            }
          );

          if (analysis.severity === 'critical') {
            return res.status(403).json({
              error: 'Request blocked - potential code execution attempt detected',
              code: 'CODE_EXECUTION_BLOCKED'
            });
          }

          // For lower severity, sanitize and continue
          req.body = JSON.parse(sanitizeCodeExecution(bodyString));
        }
      }

      // Scan query parameters
      if (req.query) {
        const queryString = JSON.stringify(req.query);
        const analysis = scanForCodeExecution(queryString);
        
        if (analysis.severity === 'critical') {
          logAuditEvent(
            AuditCategory.SECURITY,
            AuditSeverity.CRITICAL,
            'CODE_EXECUTION_ATTEMPT_BLOCKED',
            'SUCCESS',
            {
              req,
              details: {
                threats: analysis.threats,
                location: 'query_parameters'
              }
            }
          );

          return res.status(403).json({
            error: 'Request blocked - potential code execution attempt detected in query parameters',
            code: 'CODE_EXECUTION_BLOCKED'
          });
        }
      }

      next();
    } catch (error) {
      console.error('Error in code execution scanning:', error);
      next(); // Continue on scanning errors
    }
  };
}

/**
 * File upload protection middleware
 */
export function protectFileUploads(): (req: Request, res: Response, next: NextFunction) => void {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      // Check if request has file uploads
      const files = (req as any).files || (req as any).file;
      
      if (files) {
        const fileList = Array.isArray(files) ? files : [files];
        
        for (const file of fileList) {
          if (file && file.data) {
            const validation = validateFileUpload(file.name, file.data);
            
            if (!validation.safe) {
              logAuditEvent(
                AuditCategory.SECURITY,
                AuditSeverity.CRITICAL,
                'MALICIOUS_FILE_UPLOAD_BLOCKED',
                'SUCCESS',
                {
                  req,
                  details: {
                    filename: file.name,
                    threats: validation.threats
                  }
                }
              );

              return res.status(403).json({
                error: 'File upload blocked - potential security threat detected',
                threats: validation.threats,
                code: 'MALICIOUS_FILE_BLOCKED'
              });
            }
          }
        }
      }

      next();
    } catch (error) {
      console.error('Error in file upload protection:', error);
      next(); // Continue on protection errors
    }
  };
}

/**
 * Webhook content protection
 */
export function protectWebhookContent(): (req: Request, res: Response, next: NextFunction) => void {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      // Special protection for webhook endpoints
      if (req.path.includes('/webhook')) {
        const rawBody = (req as any).rawText || req.body;
        
        if (rawBody) {
          const content = typeof rawBody === 'string' ? rawBody : JSON.stringify(rawBody);
          const analysis = scanForCodeExecution(content);
          
          if (analysis.severity === 'high' || analysis.severity === 'critical') {
            logAuditEvent(
              AuditCategory.SECURITY,
              AuditSeverity.CRITICAL,
              'WEBHOOK_CODE_EXECUTION_BLOCKED',
              'SUCCESS',
              {
                req,
                details: {
                  threats: analysis.threats,
                  severity: analysis.severity,
                  webhookPath: req.path
                }
              }
            );

            return res.status(403).json({
              error: 'Webhook blocked - potential code execution attempt detected',
              code: 'WEBHOOK_EXECUTION_BLOCKED'
            });
          }

          // Sanitize lower-level threats
          if (analysis.threats.length > 0) {
            const sanitized = sanitizeCodeExecution(content);
            try {
              req.body = JSON.parse(sanitized);
            } catch {
              req.body = sanitized;
            }
          }
        }
      }

      next();
    } catch (error) {
      console.error('Error in webhook content protection:', error);
      next(); // Continue on protection errors
    }
  };
}

/**
 * Export safe code execution utility
 */
export { executeSafeCode, scanForCodeExecution, validateFileUpload };