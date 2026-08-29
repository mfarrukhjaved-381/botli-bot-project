import type { Express } from "express";
import { PortfolioService } from "../services/portfolio-service";
import { requireAuth } from "../middleware/unified-auth";

export function registerPortfolioRoutes(app: Express) {
  const portfolioService = new PortfolioService();

  // Get current portfolio data
  app.get("/api/portfolio", requireAuth, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const portfolioData = await portfolioService.getPortfolioData(userId);
      
      res.json({
        totalValueUsd: portfolioData.totalValueUsd,
        dailyChangeUsd: portfolioData.dailyChangeUsd,
        dailyChangePercent: portfolioData.dailyChangePercent,
        assets: portfolioData.assets
      });
    } catch (error: any) {
      console.error("Portfolio fetch error:", error);
      res.status(500).json({ 
        message: "Failed to fetch portfolio data",
        error: error.message 
      });
    }
  });

  // Get performance metrics
  app.get("/api/portfolio/metrics", requireAuth, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const metrics = await portfolioService.getPerformanceMetrics(userId);
      
      res.json({
        portfolioValue: metrics.portfolioValue,
        dailyChange: metrics.dailyChange,
        dailyChangePercent: metrics.dailyChangePercent,
        botPerformance: metrics.botPerformance,
        avgBotBnhRatio: metrics.avgBotBnhRatio,
        totalNetProfit: metrics.totalNetProfit
      });
    } catch (error: any) {
      console.error("Portfolio metrics error:", error);
      res.status(500).json({ 
        message: "Failed to fetch portfolio metrics",
        error: error.message 
      });
    }
  });

  // Debug endpoint for testing totalNetProfit (temporary)
  app.get("/api/debug/portfolio/metrics", async (req: any, res) => {
    try {
      console.log("Debug portfolio metrics - bypassing auth for testing");
      const userId = 1; // Admin user ID
      const metrics = await portfolioService.getPerformanceMetrics(userId);
      
      res.json({
        portfolioValue: metrics.portfolioValue,
        dailyChange: metrics.dailyChange,
        dailyChangePercent: metrics.dailyChangePercent,
        botPerformance: metrics.botPerformance,
        avgBotBnhRatio: metrics.avgBotBnhRatio,
        totalNetProfit: metrics.totalNetProfit,
        debug: true
      });
    } catch (error: any) {
      console.error("Debug portfolio metrics error:", error);
      res.status(500).json({ 
        message: "Failed to fetch debug portfolio metrics",
        error: error.message 
      });
    }
  });

  // Manual refresh portfolio data
  app.post("/api/portfolio/refresh", requireAuth, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const portfolioData = await portfolioService.getPortfolioData(userId);
      
      res.json({
        message: "Portfolio data refreshed successfully",
        data: portfolioData
      });
    } catch (error: any) {
      console.error("Portfolio refresh error:", error);
      res.status(500).json({ 
        message: "Failed to refresh portfolio data",
        error: error.message 
      });
    }
  });
}