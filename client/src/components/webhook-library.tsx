import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Trash2, Edit, Copy, Clock, Bot, RefreshCw } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';

interface WebhookLibraryEntry {
  id: number;
  botId?: number;
  botName: string;
  webhookUrl: string;
  webhookKey?: string;
  strategy?: string;
  tradingPair?: string;
  exchange?: string;
  description?: string;
  isActive?: boolean;
  createdBy: number;
  createdAt: string;
  lastUsed?: string;
  notes?: string;
}

export function WebhookLibrary() {
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<WebhookLibraryEntry | null>(null);
  const [formData, setFormData] = useState({
    botName: '',
    webhookUrl: '',
    description: '',
    strategy: '',
    tradingPair: '',
    exchange: '',
    notes: ''
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch webhook library entries
  const { data: entries = [], isLoading, error } = useQuery<WebhookLibraryEntry[]>({
    queryKey: ['/api/admin/webhook-library'],
    enabled: true
  });

  // Debug logging for deployment issues
  console.log('WebhookLibrary Debug:', {
    isLoading,
    hasError: !!error,
    errorMessage: error?.message,
    entriesLength: entries?.length || 0,
    entriesType: typeof entries,
    firstEntry: entries?.[0]
  });



  // Update webhook entry mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => 
      apiRequest('PUT', `/api/admin/webhook-library/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/webhook-library'] });
      setIsEditDialogOpen(false);
      setEditingEntry(null);
      resetForm();
      toast({
        title: 'Success',
        description: 'Webhook entry updated successfully'
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to update webhook entry',
        variant: 'destructive'
      });
    }
  });

  // Delete webhook entry mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/admin/webhook-library/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/webhook-library'] });
      toast({
        title: 'Success',
        description: 'Webhook entry deleted successfully'
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to delete webhook entry',
        variant: 'destructive'
      });
    }
  });

  // Mark as used mutation
  const markUsedMutation = useMutation({
    mutationFn: (id: number) => apiRequest('POST', `/api/admin/webhook-library/${id}/mark-used`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/webhook-library'] });
      toast({
        title: 'Success',
        description: 'Marked as recently used'
      });
    }
  });

  const resetForm = () => {
    setFormData({
      botName: '',
      webhookUrl: '',
      description: '',
      strategy: '',
      tradingPair: '',
      exchange: '',
      notes: ''
    });
  };



  const handleEdit = (entry: WebhookLibraryEntry) => {
    setEditingEntry(entry);
    setFormData({
      botName: entry.botName,
      webhookUrl: entry.webhookUrl,
      description: entry.description || '',
      strategy: entry.strategy || '',
      tradingPair: entry.tradingPair || '',
      exchange: entry.exchange || '',
      notes: entry.notes || ''
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingEntry) {
      updateMutation.mutate({ id: editingEntry.id, data: formData });
    }
  };

  const handleDelete = (id: number) => {
    if (confirm('Are you sure you want to delete this webhook entry?')) {
      deleteMutation.mutate(id);
    }
  };

  const handleCopyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    toast({
      title: 'Copied',
      description: 'Webhook URL copied to clipboard'
    });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Loading webhook library...</CardTitle>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Bot className="h-5 w-5" />
                Simple Webhook Library
              </CardTitle>
              <CardDescription>
                Store and manage webhook URLs from previously created bots for easy reference and reuse
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => queryClient.invalidateQueries({ queryKey: ['/api/admin/webhook-library'] })}
              disabled={isLoading}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
              {isLoading ? 'Loading...' : 'Refresh'}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {entries.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Bot className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No webhook entries yet</p>
              <p className="text-sm">Add webhook URLs from previously created bots for easy reference</p>
              {/* Deployment debug info */}
              <div className="mt-4 text-xs bg-muted p-2 rounded">
                Debug: Loading={isLoading ? 'true' : 'false'}, Error={error ? 'true' : 'false'}, Count={entries?.length || 0}
              </div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bot Name</TableHead>
                  <TableHead>Webhook URL</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Strategy</TableHead>
                  <TableHead>Trading Pair</TableHead>
                  <TableHead>Exchange</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Last Used</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((entry: WebhookLibraryEntry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="font-medium">{entry.botName}</TableCell>
                    <TableCell className="max-w-xs">
                      <div className="flex items-center gap-2">
                        <code className="text-xs bg-muted px-2 py-1 rounded truncate">
                          {entry.webhookUrl.length > 40 
                            ? `${entry.webhookUrl.substring(0, 40)}...` 
                            : entry.webhookUrl}
                        </code>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleCopyUrl(entry.webhookUrl)}
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-xs">
                      {entry.description ? (
                        <span className="text-sm text-muted-foreground">
                          {entry.description.length > 50 
                            ? `${entry.description.substring(0, 50)}...`
                            : entry.description}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {entry.strategy ? (
                        <Badge variant="secondary" className="text-xs">
                          {entry.strategy}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {entry.tradingPair ? (
                        <Badge variant="outline" className="text-xs">
                          {entry.tradingPair}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {entry.exchange ? (
                        <Badge variant="default" className="text-xs">
                          {entry.exchange}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(entry.createdAt)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {entry.lastUsed ? formatDate(entry.lastUsed) : '-'}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => markUsedMutation.mutate(entry.id)}
                          disabled={markUsedMutation.isPending}
                        >
                          <Clock className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleEdit(entry)}
                        >
                          <Edit className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDelete(entry.id)}
                          disabled={deleteMutation.isPending}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Webhook Entry</DialogTitle>
            <DialogDescription>
              Update the webhook entry details
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4">
            <div>
              <Label htmlFor="editBotName">Bot Name</Label>
              <Input
                id="editBotName"
                value={formData.botName}
                onChange={(e) => setFormData({ ...formData, botName: e.target.value })}
                placeholder="Enter bot name"
                required
              />
            </div>
            <div>
              <Label htmlFor="editWebhookUrl">Webhook URL</Label>
              <Input
                id="editWebhookUrl"
                value={formData.webhookUrl}
                onChange={(e) => setFormData({ ...formData, webhookUrl: e.target.value })}
                placeholder="https://..."
                required
              />
            </div>
            <div>
              <Label htmlFor="editDescription">Description (Optional)</Label>
              <Textarea
                id="editDescription"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Brief description of this bot or strategy"
              />
            </div>
            <div>
              <Label htmlFor="editStrategy">Strategy (Optional)</Label>
              <Input
                id="editStrategy"
                value={formData.strategy}
                onChange={(e) => setFormData({ ...formData, strategy: e.target.value })}
                placeholder="scalping, trend-following, swing"
              />
            </div>
            <div>
              <Label htmlFor="editTradingPair">Trading Pair (Optional)</Label>
              <Input
                id="editTradingPair"
                value={formData.tradingPair}
                onChange={(e) => setFormData({ ...formData, tradingPair: e.target.value })}
                placeholder="BTC/USDC, ETH/USD, AERO/USDC"
              />
            </div>
            <div>
              <Label htmlFor="editExchange">Exchange (Optional)</Label>
              <Input
                id="editExchange"
                value={formData.exchange}
                onChange={(e) => setFormData({ ...formData, exchange: e.target.value })}
                placeholder="Coinbase, Kraken, Bitstamp"
              />
            </div>
            <div>
              <Label htmlFor="editNotes">Notes (Optional)</Label>
              <Textarea
                id="editNotes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Admin notes for reference"
              />
            </div>
            <div className="flex gap-2 pt-4">
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? 'Updating...' : 'Update Entry'}
              </Button>
              <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}