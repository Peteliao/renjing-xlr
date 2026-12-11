export interface RulepackGateResult {
  failures: string[];
  ruleId: string;
  verified: boolean;
  allowUnverified: boolean;
}

export interface RulepackGateOptions {
  allowUnverified?: boolean;
  log?: (line: string) => void;
}

export function verifyRulePacks(options?: RulepackGateOptions): Promise<RulepackGateResult>;
