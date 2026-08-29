import { useCallback, useState, useEffect, useRef } from 'react';

export type NotificationSoundType = 'ping' | 'alert' | 'beep' | 'bing' | 'success' | 'fart' | 'none';

// Default sound preferences
const DEFAULT_SOUND_VOLUME = 70; // 70% volume
const DEFAULT_SOUNDS_ENABLED = true;
const DEFAULT_WEBHOOK_SOUND: NotificationSoundType = 'bing';

// List of all available sounds
const AVAILABLE_SOUNDS: NotificationSoundType[] = ['ping', 'alert', 'beep', 'bing', 'success', 'fart', 'none'];

// Keys for local storage
const VOLUME_STORAGE_KEY = 'botli_notification_volume';
const ENABLED_STORAGE_KEY = 'botli_sounds_enabled';
const WEBHOOK_SOUND_STORAGE_KEY = 'botli_webhook_sound';

export function useNotificationSounds() {
  // Audio element references for direct playback
  const audioRefs = {
    ping: useRef<HTMLAudioElement | null>(null),
    alert: useRef<HTMLAudioElement | null>(null),
    beep: useRef<HTMLAudioElement | null>(null),
    bing: useRef<HTMLAudioElement | null>(null),
    success: useRef<HTMLAudioElement | null>(null),
    fart: useRef<HTMLAudioElement | null>(null),
  };
  
  // Create hidden audio elements for sounds if they don't exist yet
  useEffect(() => {
    // Only create elements if they don't exist yet
    if (!document.getElementById('sound-ping')) {
      Object.entries(audioRefs).forEach(([type, ref]) => {
        if (type === 'none') return;
        
        const audioElement = document.createElement('audio');
        audioElement.id = `sound-${type}`;
        audioElement.src = `/sounds/${type}.mp3`;
        audioElement.preload = 'auto';
        audioElement.style.display = 'none';
        document.body.appendChild(audioElement);
        
        // Store reference
        ref.current = audioElement;
      });
    } else {
      // If elements already exist, just get references to them
      audioRefs.ping.current = document.getElementById('sound-ping') as HTMLAudioElement;
      audioRefs.alert.current = document.getElementById('sound-alert') as HTMLAudioElement;
      audioRefs.beep.current = document.getElementById('sound-beep') as HTMLAudioElement;
      audioRefs.bing.current = document.getElementById('sound-bing') as HTMLAudioElement;
      audioRefs.success.current = document.getElementById('sound-success') as HTMLAudioElement;
      audioRefs.fart.current = document.getElementById('sound-fart') as HTMLAudioElement;
    }
    
    // Cleanup on unmount
    return () => {
      // We don't remove the elements because they might be used by other components
    };
  }, []);
  
  // State for sound preferences
  const [volume, setVolumeState] = useState<number>(DEFAULT_SOUND_VOLUME);
  const [enabled, setEnabledState] = useState<boolean>(DEFAULT_SOUNDS_ENABLED);
  const [webhookSound, setWebhookSoundState] = useState<NotificationSoundType>(DEFAULT_WEBHOOK_SOUND);
  
  // Load preferences from local storage on mount
  useEffect(() => {
    const storedVolume = localStorage.getItem(VOLUME_STORAGE_KEY);
    const storedEnabled = localStorage.getItem(ENABLED_STORAGE_KEY);
    const storedWebhookSound = localStorage.getItem(WEBHOOK_SOUND_STORAGE_KEY);
    
    // Apply stored preferences if they exist
    if (storedVolume) setVolumeState(Number(storedVolume));
    if (storedEnabled) setEnabledState(storedEnabled === 'true');
    if (storedWebhookSound) setWebhookSoundState(storedWebhookSound as NotificationSoundType);
  }, []);
  
  // Update audio element volumes when volume changes
  useEffect(() => {
    Object.values(audioRefs).forEach((ref) => {
      if (ref.current) {
        ref.current.volume = volume / 100;
      }
    });
  }, [volume]);
  
  // Save volume to localStorage whenever it changes
  const setVolume = useCallback((newVolume: number) => {
    setVolumeState(newVolume);
    localStorage.setItem(VOLUME_STORAGE_KEY, String(newVolume));
  }, []);
  
  // Save enabled state to localStorage whenever it changes
  const setEnabled = useCallback((newEnabled: boolean) => {
    setEnabledState(newEnabled);
    localStorage.setItem(ENABLED_STORAGE_KEY, String(newEnabled));
  }, []);
  
  // Save webhook sound to localStorage whenever it changes
  const setWebhookSound = useCallback((newSound: NotificationSoundType) => {
    setWebhookSoundState(newSound);
    localStorage.setItem(WEBHOOK_SOUND_STORAGE_KEY, newSound);
  }, []);
  
  // Play a sound with the current volume setting
  const playSound = useCallback((type: NotificationSoundType) => {
    if (!enabled || type === 'none') return;
    
    // First try to use the direct audio element reference
    // Only attempt to access audioRefs for sound types that we have
    if (type in audioRefs) {
      const audioRef = audioRefs[type as keyof typeof audioRefs]?.current;
      if (audioRef) {
        console.log(`Playing ${type} sound via direct element reference`);
        audioRef.currentTime = 0; // Reset to beginning
        audioRef.volume = volume / 100;
        
        audioRef.play().then(() => {
          console.log(`Successfully played ${type} sound`);
        }).catch((error: any) => {
          console.error(`Failed to play ${type} sound via direct element:`, error);
          fallbackPlaySound(type);
        });
        return;
      }
    }
    
    // Fallback to using the Audio API if no direct reference is available
    fallbackPlaySound(type);
    
    function fallbackPlaySound(soundType: string) {
      try {
        console.log(`Falling back to Audio API for ${soundType} sound`);
        // Try different paths to handle both dev and production environments
        const audio = new Audio(`/sounds/${soundType}.mp3`);
        audio.volume = volume / 100;
        
        // Add debugging to check what's happening
        audio.addEventListener('canplaythrough', () => {
          console.log(`Sound ${soundType} loaded and ready to play`);
        });
        
        audio.addEventListener('error', (e) => {
          console.error(`Error loading sound ${soundType}:`, e);
          // Try alternative path as another fallback
          const fallbackAudio = new Audio(`./sounds/${soundType}.mp3`);
          fallbackAudio.volume = volume / 100;
          fallbackAudio.play().catch(err => {
            console.error(`Fallback play also failed for ${soundType}:`, err);
          });
        });
        
        audio.play().then(() => {
          console.log(`Playing ${soundType} sound successfully via Audio API`);
        }).catch((error) => {
          console.error(`Error playing ${soundType} sound via Audio API:`, error);
        });
      } catch (error) {
        console.error(`Error creating Audio for ${soundType}:`, error);
      }
    }
  }, [enabled, volume, audioRefs]);
  
  // Convenience method to play the currently configured webhook sound
  const playWebhookSound = useCallback(() => {
    playSound(webhookSound);
  }, [playSound, webhookSound]);
  
  return {
    volume,
    setVolume,
    enabled,
    setEnabled,
    webhookSound,
    setWebhookSound,
    playSound,
    playWebhookSound,
    availableSounds: AVAILABLE_SOUNDS,
    audioRefs, // Export refs for direct access in test page
  };
}