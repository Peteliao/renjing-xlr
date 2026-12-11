export interface RulepackGateResult {
  failures: string[];
  ruleId: string;
  verified: boolean;
  allowUnverified: boolean;
  packIds: string[];
}

export interface RulepackGateOptions {
  allowUnverified?: boolean;
  log?: (line: string) => void;
  /** 仅供测试注入规则包列表；生产构建省略，默认从 ALL_RULE_PACKS 加载。 */
  packs?: readonly unknown[];
}

export function verifyRulePacks(options?: RulepackGateOptions): Promise<RulepackGateResult>;
