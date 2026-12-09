/**
 * Pure TypeScript runtime barrel export for n8n-nodes-guardrails.
 * Zero dependency on n8n-workflow so Node.js serverless routes and CLI tools
 * execute the exact same PII, crypto, injection, audit, and circuit-breaker engine.
 */

export {
  sanitize,
  maskString,
  type MaskingStrategy,
  type SanitizeOptions,
  type SanitizeResult,
} from './operations/sanitize';

export {
  rehydrate,
  createRehydrateStream,
  type RehydrateOptions,
  type RehydrateResult,
  type RehydrateStream,
  type RehydrateStreamChunkResult,
} from './operations/rehydrate';

export {
  checkInjection,
  type InjectionSensitivity,
  type InjectionCheckOptions,
  type InjectionCheckResult,
  type MatchedRuleInfo,
} from './operations/injection_check';

export {
  evaluateCircuitBreaker,
  type CircuitBreakerOptions,
  type CircuitBreakerResult,
} from './operations/circuit_breaker';

export {
  auditPii,
  type AuditOptions,
  type PiiAuditReport,
} from './operations/audit';

export {
  wrapPrompt,
  type FramingStyle,
  type WrapPromptOptions,
  type WrapPromptResult,
} from './operations/wrap_prompt';

export {
  encryptVault,
  decryptVault,
  type VaultEntity,
  type VaultPayload,
  type EncryptVaultOptions,
  type DecryptVaultOptions,
} from './utils/crypto';

export {
  detectPiiEntities,
  calculateShannonEntropy,
  isValidLuhn,
  isValidIban,
  isValidCnp,
  isValidSsn,
  formatToken,
  isAllowed,
  type PiiEntityType,
  type DetectedEntity,
  type CustomPattern,
  type DetectionOptions,
  type NationalIdRegion,
  type PatternPack,
  type TokenFormat,
} from './utils/pii_patterns';

export {
  INJECTION_RULES,
  normalizeText,
  checkBase64Injection,
  type AttackCategory,
  type InjectionRule,
} from './utils/injection_patterns';

export {
  MODEL_PRICING_TABLE,
  calculateTokenCostUsd,
  type ModelPricing,
  type TokenCostParams,
} from './utils/pricing_table';
