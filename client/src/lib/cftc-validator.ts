/**
 * CFTC Compliance Validator for Frontend
 * Client-side validation for bot names
 */

export interface ValidationResult {
  isValid: boolean;
  violations: string[];
  suggestions: string[];
}

/**
 * Validate bot name against CFTC compliance rules
 */
export function validateBotNameCompliance(name: string): ValidationResult {
  const violations: string[] = [];
  const suggestions: string[] = [];
  const lowerName = name.toLowerCase();

  // Guaranteed profit terms
  const guaranteedTerms = [
    { term: 'profit machine', note: 'Implies automatic guaranteed profits' },
    { term: 'double your', note: 'Promises specific return amounts' },
    { term: 'guaranteed', note: 'No trading strategy can guarantee results' },
    { term: 'sure win', note: 'Implies certain profitable outcomes' },
    { term: 'winbot', note: 'Suggests guaranteed winning trades' },
    { term: 'atm', note: 'Suggests automatic money dispensing' },
    { term: 'easy money', note: 'Trading involves significant risk' }
  ];

  // Risk-free terms
  const riskFreeTerms = [
    'risk-free', 'no-loss', 'zero drawdown', 'safe', 'no risk',
    'guaranteed safe', 'loss-proof', 'fail-safe', 'bulletproof',
    'zero risk', 'risk-less', 'protected', 'secure profit'
  ];

  // Authority/ranking terms
  const authorityTerms = [
    '#1', 'number 1', 'number one', 'best', 'top rated', 'award-winning',
    'world class', 'industry leading', 'market leading', 'premier',
    'ultimate', 'supreme', 'legendary', 'champion', 'winner'
  ];

  // Regulatory claims
  const regulatoryTerms = [
    'cftc approved', 'cftc certified', 'cftc endorsed', 'sec approved',
    'regulated bot', 'government approved', 'officially approved',
    'licensed by', 'endorsed by cftc', 'cftc compliant bot'
  ];

  // Check violations
  guaranteedTerms.forEach(item => {
    if (lowerName.includes(item.term)) {
      violations.push(`"${item.term}" - ${item.note}`);
      suggestions.push('Use descriptive strategy terms instead');
    }
  });

  riskFreeTerms.forEach(term => {
    if (lowerName.includes(term)) {
      violations.push(`"${term}" misleadingly implies safety`);
      suggestions.push('Include risk disclaimers like "High Risk" or "Experimental"');
    }
  });

  authorityTerms.forEach(term => {
    if (lowerName.includes(term)) {
      violations.push(`"${term}" makes unsubstantiated ranking claims`);
      suggestions.push('Use neutral descriptive terms instead');
    }
  });

  regulatoryTerms.forEach(term => {
    if (lowerName.includes(term)) {
      violations.push(`"${term}" falsely implies regulatory approval`);
      suggestions.push('Remove regulatory references - describe strategy instead');
    }
  });

  // Check for return percentage patterns
  if (/\d+%\s*(monthly|daily|weekly|yearly|guaranteed|sure|certain)/i.test(name)) {
    violations.push('Specific return percentages may imply guaranteed performance');
    suggestions.push('If mentioning performance, add "(Simulated)" disclaimer');
  }

  return {
    isValid: violations.length === 0,
    violations,
    suggestions: [...new Set(suggestions)]
  };
}

/**
 * Get compliant name examples
 */
export function getCompliantExamples(): string[] {
  return [
    'ETH Momentum V1',
    'BTC Grid Scalper', 
    'Breakout Bot - 15min',
    'Alpha RSI Reversal',
    'Test Strategy - High Risk',
    'Bot #34 - Experimental',
    'Scalper Pro (High Risk)',
    'RSI Divergence v2'
  ];
}