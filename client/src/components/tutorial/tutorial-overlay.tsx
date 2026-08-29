import { useEffect, useState } from 'react';
import { useFloating, offset, flip, shift, arrow } from '@floating-ui/react';
import { useTutorial } from '@/hooks/use-tutorial';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export function TutorialOverlay() {
  const {
    isActive,
    currentStep,
    steps,
    nextStep,
    previousStep,
    skipTutorial
  } = useTutorial();

  const [targetElement, setTargetElement] = useState<HTMLElement | null>(null);
  const step = steps[currentStep];

  const {
    x,
    y,
    strategy,
    refs,
    floating,
    update
  } = useFloating({
    placement: step?.placement || 'bottom',
    middleware: [
      offset(10),
      flip(),
      shift()
    ]
  });

  useEffect(() => {
    if (!isActive || !step?.target) return;

    const target = document.querySelector(step.target) as HTMLElement;
    setTargetElement(target);
    
    if (target) {
      // Add highlight effect to target
      target.style.position = 'relative';
      target.style.zIndex = '50';
      target.style.boxShadow = '0 0 0 4px rgba(var(--primary), 0.3)';
    }

    return () => {
      if (target) {
        target.style.position = '';
        target.style.zIndex = '';
        target.style.boxShadow = '';
      }
    };
  }, [isActive, step?.target]);

  useEffect(() => {
    if (!targetElement || !floating.current) return;
    
    refs.setReference(targetElement);
    update();
  }, [targetElement, refs, floating, update]);

  if (!isActive) return null;

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40" />

      {/* Tutorial Card */}
      <Card
        ref={refs.setFloating}
        style={{
          position: 'absolute',
          top: y ?? 0,
          left: x ?? 0,
          zIndex: 50,
          width: 'max-content',
          maxWidth: '320px'
        }}
        className="p-4"
      >
        <div className="space-y-2">
          <h3 className="font-semibold">{step.title}</h3>
          <p className="text-sm text-muted-foreground">{step.description}</p>
        </div>

        <div className="flex justify-between items-center mt-4">
          <div className="space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={previousStep}
              disabled={currentStep === 0}
            >
              Previous
            </Button>
            <Button
              size="sm"
              onClick={nextStep}
            >
              {currentStep === steps.length - 1 ? 'Finish' : 'Next'}
            </Button>
          </div>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={skipTutorial}
          >
            Skip Tutorial
          </Button>
        </div>

        {/* Step Progress */}
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
          {steps.map((_, index) => (
            <div
              key={index}
              className={`h-1 w-4 rounded-full ${
                index === currentStep
                  ? 'bg-primary'
                  : 'bg-muted'
              }`}
            />
          ))}
        </div>
      </Card>
    </>
  );
}
