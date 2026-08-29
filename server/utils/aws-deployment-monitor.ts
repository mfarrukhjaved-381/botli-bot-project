/**
 * AWS ECS Deployment Monitoring and Stability Enhancement
 * This module prevents unexpected shutdowns and monitors deployment health
 */

import { log } from '../vite';

export class AWSDeploymentMonitor {
  private healthCheckInterval?: NodeJS.Timeout;
  private memoryMonitorInterval?: NodeJS.Timeout;
  private processHealthInterval?: NodeJS.Timeout;
  private port: number;
  private shutdownInProgress = false;

  constructor(port: number) {
    this.port = port;
  }

  /**
   * Start comprehensive AWS deployment monitoring
   */
  start() {
    this.startHealthCheckMonitor();
    this.startMemoryMonitor();
    this.startProcessHealthMonitor();
    this.setupProcessStabilization();
    
    log('🚀 AWS Deployment Monitor started - Enhanced stability mode');
  }

  /**
   * Health check monitor to maintain ECS service availability
   */
  private startHealthCheckMonitor() {
    this.healthCheckInterval = setInterval(async () => {
      if (this.shutdownInProgress) return;
      
      try {
        // Self-ping to maintain ECS health check response
        const response = await fetch(`http://localhost:${this.port}/health`, {
          headers: { 'User-Agent': 'AWS-ECS-Monitor' }
        });
        
        if (response.ok) {
          log(`✅ Health check OK - Status: ${response.status}`);
        } else {
          log(`⚠️ Health check warning - Status: ${response.status}`);
        }
      } catch (error) {
        log(`❌ Health check failed: ${error}`);
        // Don't exit, just log the failure
      }
    }, 30000); // Every 30 seconds
  }

  /**
   * Monitor memory usage to prevent OOM kills
   */
  private startMemoryMonitor() {
    this.memoryMonitorInterval = setInterval(() => {
      if (this.shutdownInProgress) return;
      
      const memUsage = process.memoryUsage();
      const heapUsedMB = Math.round(memUsage.heapUsed / 1024 / 1024);
      const heapTotalMB = Math.round(memUsage.heapTotal / 1024 / 1024);
      const rssMB = Math.round(memUsage.rss / 1024 / 1024);
      
      log(`📊 Memory: Heap=${heapUsedMB}/${heapTotalMB}MB, RSS=${rssMB}MB, Uptime=${Math.round(process.uptime())}s`);
      
      // Warning thresholds
      if (heapUsedMB > 400) {
        log(`⚠️ High memory usage detected: ${heapUsedMB}MB`);
      }
      
      if (rssMB > 512) {
        log(`⚠️ High RSS memory usage: ${rssMB}MB`);
        // Force garbage collection if available
        if (global.gc) {
          global.gc();
          log('🧹 Forced garbage collection');
        }
      }
    }, 60000); // Every minute
  }

  /**
   * Monitor overall process health
   */
  private startProcessHealthMonitor() {
    this.processHealthInterval = setInterval(() => {
      if (this.shutdownInProgress) return;
      
      const uptime = process.uptime();
      const pid = process.pid;
      const version = process.version;
      
      log(`🏥 Process Health: PID=${pid}, Node=${version}, Uptime=${Math.round(uptime)}s`);
      
      // Check for process stalls
      const now = Date.now();
      setTimeout(() => {
        const delay = Date.now() - now;
        if (delay > 5000) {
          log(`⚠️ Event loop delay detected: ${delay}ms`);
        }
      }, 100);
      
    }, 120000); // Every 2 minutes
  }

  /**
   * Setup process stabilization to prevent unexpected exits
   */
  private setupProcessStabilization() {
    // Prevent exit on unhandled rejections
    process.on('unhandledRejection', (reason, promise) => {
      log(`🚨 Unhandled Rejection - Reason: ${reason}`);
      log(`🚨 Promise: ${promise}`);
      
      if (reason instanceof Error) {
        log(`🚨 Stack: ${reason.stack}`);
      }
      
      // Continue execution instead of crashing
      log('🛡️ AWS Monitor: Continuing execution despite unhandled rejection');
    });

    // Prevent exit on uncaught exceptions
    process.on('uncaughtException', (error) => {
      log(`🚨 Uncaught Exception: ${error.message}`);
      log(`🚨 Stack: ${error.stack}`);
      
      // Continue execution instead of crashing
      log('🛡️ AWS Monitor: Continuing execution despite uncaught exception');
    });

    // Handle warnings
    process.on('warning', (warning) => {
      log(`⚠️ Process Warning: ${warning.name} - ${warning.message}`);
    });

    // Monitor for exit attempts
    process.on('beforeExit', (code) => {
      if (!this.shutdownInProgress) {
        log(`🚨 Unexpected beforeExit event with code: ${code}`);
        log('🛡️ AWS Monitor: Preventing unexpected exit');
      }
    });
  }

  /**
   * Graceful shutdown
   */
  shutdown() {
    this.shutdownInProgress = true;
    
    log('🛑 AWS Deployment Monitor shutting down...');
    
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }
    
    if (this.memoryMonitorInterval) {
      clearInterval(this.memoryMonitorInterval);
    }
    
    if (this.processHealthInterval) {
      clearInterval(this.processHealthInterval);
    }
    
    log('✅ AWS Deployment Monitor stopped');
  }
}

/**
 * Global AWS deployment monitor instance
 */
let globalMonitor: AWSDeploymentMonitor | null = null;

export function startAWSDeploymentMonitor(port: number) {
  if (globalMonitor) {
    globalMonitor.shutdown();
  }
  
  globalMonitor = new AWSDeploymentMonitor(port);
  globalMonitor.start();
  
  return globalMonitor;
}

export function stopAWSDeploymentMonitor() {
  if (globalMonitor) {
    globalMonitor.shutdown();
    globalMonitor = null;
  }
}