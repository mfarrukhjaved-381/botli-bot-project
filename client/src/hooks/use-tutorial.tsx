import { createContext, useContext, useState, useCallback, ReactNode } from "react";

type TutorialStep = {
  id: string;
  title: string;
  description: string;
  target?: string; // CSS selector for the element to highlight
  placement?: 'top' | 'bottom' | 'left' | 'right';
  action?: () => void; // Optional action to perform when completing the step
};

type TutorialContextType = {
  isActive: boolean;
  currentStep: number;
  steps: TutorialStep[];
  startTutorial: (tutorialId: keyof typeof TUTORIALS) => void;
  endTutorial: () => void;
  nextStep: () => void;
  previousStep: () => void;
  skipTutorial: () => void;
};

const TutorialContext = createContext<TutorialContextType | undefined>(undefined);

// Define the bot creation tutorial steps
const BOT_CREATION_TUTORIAL: TutorialStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to Botli!',
    description: 'Let\'s create your first trading bot together. This tutorial will guide you through the process step by step.',
  },
  {
    id: 'select-strategy',
    title: 'Choose Your Strategy',
    description: 'First, select a trading strategy template as your starting point. You can customize it later.',
    target: '[data-tutorial="strategy-selector"]',
    placement: 'bottom',
  },
  {
    id: 'configure-pairs',
    title: 'Select Trading Pairs',
    description: 'Choose which cryptocurrency pairs you want to trade. You can select multiple pairs.',
    target: '[data-tutorial="pairs-selector"]',
    placement: 'right',
  },
  {
    id: 'risk-settings',
    title: 'Risk Management',
    description: 'Set up your risk management parameters like position size and stop-loss levels.',
    target: '[data-tutorial="risk-settings"]',
    placement: 'left',
  },
  {
    id: 'backtest',
    title: 'Backtest Your Strategy',
    description: 'Test your strategy against historical data to see how it would have performed.',
    target: '[data-tutorial="backtest-button"]',
    placement: 'top',
  },
  {
    id: 'review-results',
    title: 'Review Results',
    description: 'Analyze the backtest results and make adjustments if needed.',
    target: '[data-tutorial="backtest-results"]',
    placement: 'right',
  },
  {
    id: 'go-live',
    title: 'Ready to Go Live',
    description: 'When you\'re satisfied with the results, you can deploy your bot to start trading.',
    target: '[data-tutorial="deploy-button"]',
    placement: 'bottom',
  }
];

const TUTORIALS = {
  'bot-creation': BOT_CREATION_TUTORIAL,
} as const;

export function TutorialProvider({ children }: { children: ReactNode }) {
  const [isActive, setIsActive] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [steps, setSteps] = useState<TutorialStep[]>([]);

  const startTutorial = useCallback((tutorialId: keyof typeof TUTORIALS) => {
    const tutorialSteps = TUTORIALS[tutorialId];
    if (tutorialSteps) {
      setSteps(tutorialSteps);
      setCurrentStep(0);
      setIsActive(true);
    }
  }, []);

  const endTutorial = useCallback(() => {
    setIsActive(false);
    setCurrentStep(0);
    setSteps([]);
  }, []);

  const nextStep = useCallback(() => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      endTutorial();
    }
  }, [currentStep, steps.length, endTutorial]);

  const previousStep = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  }, [currentStep]);

  const skipTutorial = useCallback(() => {
    endTutorial();
  }, [endTutorial]);

  return (
    <TutorialContext.Provider
      value={{
        isActive,
        currentStep,
        steps,
        startTutorial,
        endTutorial,
        nextStep,
        previousStep,
        skipTutorial,
      }}
    >
      {children}
    </TutorialContext.Provider>
  );
}

export function useTutorial() {
  const context = useContext(TutorialContext);
  if (context === undefined) {
    throw new Error('useTutorial must be used within a TutorialProvider');
  }
  return context;
}