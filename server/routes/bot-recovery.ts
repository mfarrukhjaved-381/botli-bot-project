import express from 'express';
import { requireAuth } from '../middleware/unified-auth';
import { requireRole } from '../middleware/membership-check';
import { storage } from '../storage';
import { randomBytes } from 'crypto';

const router = express.Router();

// Route to get all inactive bots (admin only)
router.get('/inactive', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    // Get all bots and filter for inactive ones
    const allBots = await storage.getBots();
    const inactiveBots = allBots.filter(bot => bot && !bot.active);
    
    console.log(`Found ${inactiveBots.length} inactive bots`);
    
    // Return the inactive bots
    return res.status(200).json(inactiveBots);
  } catch (error) {
    console.error('Error getting inactive bots:', error);
    return res.status(500).json({ message: 'Failed to retrieve inactive bots' });
  }
});

// Route to recover a bot by setting it to active (admin only)
router.post('/recover/:botId', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const botId = parseInt(req.params.botId);
    
    // Get the bot details
    const bot = await storage.getBot(botId);
    
    if (!bot) {
      return res.status(404).json({ message: 'Bot not found' });
    }
    
    // Update the bot to restore it
    const updatedBot = await storage.updateBot(botId, { 
      active: true,
      isSuspended: false,
      suspensionReason: null
    });
    
    if (!updatedBot) {
      return res.status(500).json({ message: 'Failed to recover bot' });
    }
    
    // Log the recovery action
    console.log(`Bot ${botId} recovered by admin ${req.user?.id}`);
    
    return res.status(200).json({
      message: 'Bot recovered successfully',
      bot: updatedBot
    });
  } catch (error) {
    console.error('Error recovering bot:', error);
    return res.status(500).json({ message: 'Failed to recover bot' });
  }
});

// Route to create a new bot from scratch (for recovery when original is gone)
router.post('/recreate', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const { userId, name, strategy, config } = req.body;
    
    if (!userId || !name || !strategy || !config) {
      return res.status(400).json({ message: 'Missing required bot parameters' });
    }
    
    // Generate webhook and API keys
    const webhookKey = `wh_${randomBytes(16).toString('hex')}`;
    const apiKey = `api_${randomBytes(16).toString('hex')}`;
    
    // Create a new bot with the provided details
    const newBot = await storage.createBot({
      userId: parseInt(userId),
      name,
      strategy,
      config,
      webhookKey,
      apiKey
    });
    
    // Set the bot as active
    await storage.updateBot(newBot.id, { active: true });
    
    // Automatically add recreated bot to webhook library
    try {
      const webhookUrl = `https://botli.io/webhook/${newBot.webhookKey}`;
      await storage.createWebhookLibraryEntry({
        botId: newBot.id,
        botName: newBot.name,
        webhookUrl: webhookUrl,
        webhookKey: newBot.webhookKey,
        strategy: newBot.strategy || 'unknown',
        tradingPair: config?.pair || 'Unknown',
        exchange: config?.exchange || null,
        description: `Auto-added: Recreated bot ${newBot.name}`,
        notes: null
      }, req.user!.id);
      console.log(`📚 AUTO-ADDED: Recreated bot "${newBot.name}" (ID: ${newBot.id}) to webhook library`);
    } catch (libraryError) {
      console.error('Error auto-adding recreated bot to webhook library:', libraryError);
      // Don't fail bot creation if webhook library addition fails
    }
    
    // Log the recreation
    console.log(`Bot recreated for user ${userId} by admin ${req.user?.id}`);
    
    return res.status(201).json({
      message: 'Bot recreated successfully',
      bot: newBot
    });
  } catch (error) {
    console.error('Error recreating bot:', error);
    return res.status(500).json({ message: 'Failed to recreate bot' });
  }
});

export default router;