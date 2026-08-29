import { SQSClient, SendMessageCommand, ReceiveMessageCommand, DeleteMessageCommand } from '@aws-sdk/client-sqs';

/**
 * AWS SQS Service for BINGBOT Webhook Processing
 * Provides reliable, guaranteed webhook message processing
 */
export class AWSSQSService {
  private client: SQSClient;
  private region: string;
  private queueUrl: string;
  private dlqUrl: string;

  constructor() {
    // Remove availability zone suffix from region if present (e.g., us-east-2b -> us-east-2)
    const rawRegion = process.env.AWS_REGION || 'us-east-1';
    this.region = rawRegion.replace(/[a-z]$/, '');
    this.queueUrl = process.env.AWS_SQS_QUEUE_URL || '';
    this.dlqUrl = process.env.AWS_SQS_QUEUE_URL || ''; // Use same queue for DLQ for now
    
    this.client = new SQSClient({
      region: this.region,
      endpoint: `https://sqs.${this.region}.amazonaws.com`
    });
    
    console.log(`AWS SQS configured with region: ${this.region}, endpoint: https://sqs.${this.region}.amazonaws.com`);
  }

  /**
   * Send webhook message to SQS queue for guaranteed processing
   */
  async sendWebhookMessage(webhookData: {
    botId: number;
    webhookKey: string;
    signalData: any;
    timestamp: string;
    source: string;
  }): Promise<string> {
    try {
      const messageBody = JSON.stringify({
        ...webhookData,
        messageId: `webhook-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        retryCount: 0,
        maxRetries: 3
      });

      const command = new SendMessageCommand({
        QueueUrl: this.queueUrl,
        MessageBody: messageBody,
        MessageAttributes: {
          'botId': {
            DataType: 'Number',
            StringValue: webhookData.botId.toString()
          },
          'source': {
            DataType: 'String',
            StringValue: webhookData.source
          },
          'timestamp': {
            DataType: 'String',
            StringValue: webhookData.timestamp
          }
        },
        MessageDeduplicationId: `${webhookData.botId}-${webhookData.timestamp}`,
        MessageGroupId: `bot-${webhookData.botId}`
      });

      const response = await this.client.send(command);
      console.log(`Webhook message sent to SQS: ${response.MessageId}`);
      
      return response.MessageId || '';
    } catch (error) {
      console.error('Failed to send webhook message to SQS:', error);
      throw new Error('Unable to queue webhook message for processing');
    }
  }

  /**
   * Receive webhook messages from SQS queue for processing
   */
  async receiveWebhookMessages(maxMessages: number = 10): Promise<Array<{
    messageId: string;
    receiptHandle: string;
    body: any;
    attributes: any;
  }>> {
    try {
      const command = new ReceiveMessageCommand({
        QueueUrl: this.queueUrl,
        MaxNumberOfMessages: maxMessages,
        WaitTimeSeconds: 1, // Minimal wait time for fastest processing
        MessageAttributeNames: ['All'],
        AttributeNames: ['All']
      });

      const response = await this.client.send(command);
      
      if (!response.Messages) {
        return [];
      }

      return response.Messages.map(message => ({
        messageId: message.MessageId || '',
        receiptHandle: message.ReceiptHandle || '',
        body: JSON.parse(message.Body || '{}'),
        attributes: message.MessageAttributes || {}
      }));
    } catch (error) {
      console.error('Failed to receive webhook messages from SQS:', error);
      return [];
    }
  }

  /**
   * Delete processed webhook message from SQS queue
   */
  async deleteWebhookMessage(receiptHandle: string): Promise<void> {
    try {
      const command = new DeleteMessageCommand({
        QueueUrl: this.queueUrl,
        ReceiptHandle: receiptHandle
      });

      await this.client.send(command);
      console.log('Successfully deleted processed webhook message from SQS');
    } catch (error) {
      console.error('Failed to delete webhook message from SQS:', error);
      throw new Error('Unable to remove processed webhook message');
    }
  }

  /**
   * Send failed webhook message to Dead Letter Queue
   */
  async sendToDLQ(webhookData: any, errorMessage: string): Promise<void> {
    try {
      const dlqMessage = JSON.stringify({
        ...webhookData,
        error: errorMessage,
        failedAt: new Date().toISOString(),
        originalQueue: this.queueUrl
      });

      const command = new SendMessageCommand({
        QueueUrl: this.dlqUrl,
        MessageBody: dlqMessage,
        MessageAttributes: {
          'errorType': {
            DataType: 'String',
            StringValue: 'ProcessingFailed'
          },
          'failedAt': {
            DataType: 'String',
            StringValue: new Date().toISOString()
          }
        }
      });

      await this.client.send(command);
      console.log('Failed webhook message sent to DLQ for investigation');
    } catch (error) {
      console.error('Failed to send message to DLQ:', error);
    }
  }

  /**
   * Get queue statistics and health metrics
   */
  async getQueueMetrics(): Promise<{
    messagesAvailable: number;
    messagesInFlight: number;
    dlqMessages: number;
  }> {
    try {
      // In a production environment, you would use GetQueueAttributes
      // For now, return basic metrics structure
      return {
        messagesAvailable: 0,
        messagesInFlight: 0,
        dlqMessages: 0
      };
    } catch (error) {
      console.error('Failed to get queue metrics:', error);
      return {
        messagesAvailable: 0,
        messagesInFlight: 0,
        dlqMessages: 0
      };
    }
  }

  /**
   * Test SQS connection and queue accessibility
   */
  async testConnection(): Promise<boolean> {
    try {
      const command = new ReceiveMessageCommand({
        QueueUrl: this.queueUrl,
        MaxNumberOfMessages: 1,
        WaitTimeSeconds: 1
      });

      await this.client.send(command);
      return true;
    } catch (error) {
      console.error('SQS connection test failed:', error);
      return false;
    }
  }
}

export const awsSQSService = new AWSSQSService();