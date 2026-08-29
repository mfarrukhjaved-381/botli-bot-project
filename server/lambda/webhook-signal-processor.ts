import { SQSEvent, SQSRecord, Context, APIGatewayProxyResult } from 'aws-lambda';
import { parallelExecutionEngine } from '../services/parallel-execution-engine';
import { asyncWebhookProcessor } from '../services/async-webhook-processor';

export interface LambdaWebhookRequest {
  signalId: string;
  botId: number;
  userId: number;
  signalData: any;
  priority: 'high' | 'normal';
}

/**
 * AWS Lambda function to process webhook signals from SQS
 * Handles parallel execution across multiple bot copies
 */
export const handler = async (event: SQSEvent, context: Context): Promise<void> => {
  console.log(`🚀 Processing ${event.Records.length} webhook signals`);
  
  const processingPromises = event.Records.map(record => processWebhookMessage(record));
  
  try {
    await Promise.allSettled(processingPromises);
    console.log(`✅ Completed processing ${event.Records.length} signals`);
  } catch (error) {
    console.error('❌ Error processing webhook batch:', error);
    throw error; // This will put failed messages back in the queue
  }
};

/**
 * Process individual SQS message containing bot execution task
 */
async function processWebhookMessage(record: SQSRecord): Promise<void> {
  try {
    const task = JSON.parse(record.body) as LambdaWebhookRequest;
    console.log(`📊 Processing signal ${task.signalId} for bot ${task.botId}`);
    
    // Execute signal for this specific bot
    const result = await parallelExecutionEngine.executeSignalParallel([{
      signalId: task.signalId,
      botId: task.botId,
      userId: task.userId,
      signalData: task.signalData
    }]);
    
    const execution = result[0];
    if (execution.success) {
      console.log(`✅ Bot ${task.botId} executed successfully: ${execution.orderId}`);
    } else {
      console.error(`❌ Bot ${task.botId} execution failed: ${execution.error}`);
    }
    
  } catch (error) {
    console.error(`❌ Error processing message ${record.messageId}:`, error);
    throw error; // Re-throw to mark message as failed
  }
}

/**
 * HTTP Lambda handler for direct webhook processing (alternative to SQS)
 */
export const httpHandler = async (event: any): Promise<APIGatewayProxyResult> => {
  const startTime = performance.now();
  
  try {
    // Parse webhook data from API Gateway event
    const webhookData = JSON.parse(event.body || '{}');
    
    // Process webhook asynchronously
    const result = await asyncWebhookProcessor.processWebhookFast(webhookData, 'tradingview');
    
    const totalTime = performance.now() - startTime;
    
    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: JSON.stringify({
        success: result.success,
        signalId: result.signalId,
        processingTime: Math.round(totalTime),
        queuedBots: result.queuedBots,
        message: `Lambda processed ${result.queuedBots} bots in ${totalTime.toFixed(1)}ms`
      })
    };
    
  } catch (error) {
    console.error('Lambda HTTP handler error:', error);
    
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        success: false,
        error: 'Lambda processing failed'
      })
    };
  }
};