import React from 'react';
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Button } from '@/components/ui/button';
import { Volume2, Bell, BellOff } from 'lucide-react';
import { useNotificationSounds, NotificationSoundType } from '@/hooks/use-notification-sounds';

export function SoundSettings() {
  const { 
    webhookSound, 
    setWebhookSound, 
    volume, 
    setVolume, 
    enabled, 
    setEnabled, 
    playSound,
    availableSounds
  } = useNotificationSounds();

  // Format the sound type for display
  const formatSoundName = (sound: NotificationSoundType) => {
    if (sound === 'none') return 'None';
    return sound.charAt(0).toUpperCase() + sound.slice(1);
  };

  // Play a sample of the selected sound
  const handleTestSound = (sound: NotificationSoundType) => {
    if (sound !== 'none') {
      playSound(sound);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5" />
          <CardTitle className="text-xl">Notification Sounds</CardTitle>
        </div>
        <CardDescription>
          Configure sound notifications for trading signals and alerts
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Main sound toggle */}
        <div className="flex items-center justify-between">
          <div>
            <Label htmlFor="sound-enabled" className="text-sm font-medium">
              Enable Sound Notifications
            </Label>
            <p className="text-xs text-muted-foreground">
              Play sounds when you receive trading signals
            </p>
          </div>
          <Switch 
            id="sound-enabled" 
            checked={enabled} 
            onCheckedChange={setEnabled}
          />
        </div>

        {/* Volume control */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="volume-slider" className="text-sm font-medium">
              Volume
            </Label>
            <span className="text-xs text-muted-foreground">
              {volume}%
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Volume2 className="h-4 w-4" />
            <Slider
              id="volume-slider"
              disabled={!enabled}
              value={[volume]}
              min={0}
              max={100}
              step={5}
              onValueChange={value => setVolume(value[0])}
              className="flex-1"
            />
          </div>
        </div>

        {/* Webhook sound selection */}
        <div className="space-y-2">
          <Label className="text-sm font-medium">
            Webhook Signal Sound
          </Label>
          <RadioGroup 
            value={webhookSound} 
            onValueChange={(value) => setWebhookSound(value as NotificationSoundType)}
            className="grid grid-cols-1 sm:grid-cols-2 gap-2"
            disabled={!enabled}
          >
            {availableSounds.map((sound) => (
              <div key={sound} className="flex items-center space-x-2 border p-2 rounded-md">
                <RadioGroupItem value={sound} id={`sound-${sound}`} />
                <Label htmlFor={`sound-${sound}`} className="flex-1">
                  {formatSoundName(sound)}
                </Label>
                {sound !== 'none' && (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleTestSound(sound)}
                    disabled={!enabled}
                    className="h-6 w-6 p-0 rounded-full"
                  >
                    <Volume2 className="h-3 w-3" />
                    <span className="sr-only">Test sound</span>
                  </Button>
                )}
              </div>
            ))}
          </RadioGroup>
        </div>

        <div className="text-xs text-muted-foreground pt-2">
          <p>
            Choose 'Bing' for the signature Botli notification sound. Select
            'None' to disable sounds for webhook signals but keep other notification sounds.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}