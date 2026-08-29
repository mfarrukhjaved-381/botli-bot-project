import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, DollarSign, Percent } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

interface PositionSizingConfigProps {
  bot: {
    id: number;
    name: string;
    config: {
      positionSizeType?: 'percent' | 'dollar';
      positionSizeValue?: number;
      maxPositionPercent?: number;
    };
  };
}

export function PositionSizingConfig({ bot }: PositionSizingConfigProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [sizeType, setSizeType] = useState<'percent' | 'dollar'>(
    bot.config.positionSizeType || 'percent'
  );
  const [sizeValue, setSizeValue] = useState(
    bot.config.positionSizeValue?.toString() || '10'
  );
  const [maxPercent, setMaxPercent] = useState(
    bot.config.maxPositionPercent?.toString() || '95'
  );

  const updatePositionSizing = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest('PATCH', `/api/trading/bots/${bot.id}/position-sizing`, data);
    },
    onSuccess: () => {
      toast({
        title: 'Position Sizing Updated',
        description: 'Your bot\'s position sizing configuration has been saved.',
      });
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
    },
    onError: (error) => {
      toast({
        title: 'Update Failed',
        description: 'Failed to update position sizing configuration.',
        variant: 'destructive',
      });
    },
  });

  const handleSave = () => {
    const value = parseFloat(sizeValue);
    const max = Math.min(parseFloat(maxPercent), 95);

    if (isNaN(value) || value <= 0) {
      toast({
        title: 'Invalid Value',
        description: 'Please enter a valid position size value.',
        variant: 'destructive',
      });
      return;
    }

    updatePositionSizing.mutate({
      positionSizeType: sizeType,
      positionSizeValue: value,
      maxPositionPercent: max,
    });
  };

  const getEffectivePercent = () => {
    if (sizeType === 'percent') {
      return Math.min(parseFloat(sizeValue) || 0, parseFloat(maxPercent) || 95);
    }
    return parseFloat(maxPercent) || 95;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <DollarSign className="h-5 w-5" />
          Position Sizing Configuration
        </CardTitle>
        <CardDescription>
          Configure how much of your account balance to use for each trade. Maximum is capped at 95% to cover fees and slippage.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="size-type">Position Size Type</Label>
          <Select value={sizeType} onValueChange={(value: 'percent' | 'dollar') => setSizeType(value)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="percent">
                <div className="flex items-center gap-2">
                  <Percent className="h-4 w-4" />
                  Percentage of Balance
                </div>
              </SelectItem>
              <SelectItem value="dollar">
                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4" />
                  Fixed Dollar Amount
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="size-value">
            {sizeType === 'percent' ? 'Percentage (%)' : 'Dollar Amount ($)'}
          </Label>
          <Input
            id="size-value"
            type="number"
            value={sizeValue}
            onChange={(e) => setSizeValue(e.target.value)}
            placeholder={sizeType === 'percent' ? '10' : '100'}
            min="0"
            max={sizeType === 'percent' ? '95' : undefined}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="max-percent">Maximum Position Percentage (%)</Label>
          <Input
            id="max-percent"
            type="number"
            value={maxPercent}
            onChange={(e) => setMaxPercent(e.target.value)}
            placeholder="95"
            min="1"
            max="95"
          />
          <p className="text-sm text-muted-foreground">
            Safety cap to ensure you never risk more than this percentage of your balance
          </p>
        </div>

        <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          <div className="text-sm">
            <span className="font-medium">Effective Position Size: </span>
            <Badge variant="secondary">
              {getEffectivePercent().toFixed(1)}% of balance
            </Badge>
          </div>
        </div>

        <Button 
          onClick={handleSave} 
          disabled={updatePositionSizing.isPending}
          className="w-full"
        >
          {updatePositionSizing.isPending ? 'Saving...' : 'Save Configuration'}
        </Button>
      </CardContent>
    </Card>
  );
}