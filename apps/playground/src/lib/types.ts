export interface SanitizeApiResponse {
  maskedText?: string;
  maskedJson?: unknown;
  vaultToken: string;
  vaultBreakdown: {
    version: string;
    iv: string;
    authTag: string;
    ciphertext: string;
  };
  detectedPiiCount: number;
  entitiesFound: Array<{
    type: string;
    originalPreview: string;
    startIndex: number;
    endIndex: number;
    confidence: number;
  }>;
  canaryToken?: string;
  elapsedMs: number;
}

export interface ScanInjectionApiResponse {
  riskScore: number;
  blocked: boolean;
  category: string | null;
  reason: string | null;
  matchedVectors: Array<{
    id: string;
    category: string;
    description: string;
    weight: number;
  }>;
  wrappedPrompt: string;
  framingStyle: string;
  sensitivity: string;
  elapsedMs: number;
}

export interface RehydrateApiResponse {
  restoredText?: string;
  restoredJson?: unknown;
  restoredCount: number;
  canaryTriggered: boolean;
  egressLeakDetected?: boolean;
  egressLeaksCount?: number;
  vaultMetadata?: {
    version: number;
    keyId?: string;
    createdAt: string;
    tokenCount: number;
    hasCanary: boolean;
  };
  elapsedMs: number;
  error?: string;
  authFailed?: boolean;
}

export interface AuditApiResponse {
  framework: 'gdpr' | 'pci-dss' | 'both';
  complianceScore: number;
  totalEntities: number;
  breakdown: Record<string, number>;
  gdprRiskLevel: 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH';
  pciDssImpact: boolean;
  hasCredentials: boolean;
  entities: Array<{
    type: string;
    preview: string;
    startIndex?: number;
    endIndex?: number;
    confidence: number;
    customLabel?: string;
  }>;
  remediationTips: string[];
  elapsedMs: number;
}

export interface SimulateSpendApiResponse {
  model: string;
  modelDisplayName: string;
  budgetUsd: number;
  maxIterations: number;
  callCount: number;
  trippedAtStep: number | null;
  costAtTrip: number;
  projectedUncappedCostUsd: number;
  usdSaved: number;
  timeline: Array<{
    step: number;
    cumulativeCostUsd: number;
    totalTokens: number;
    status: 'PASSED' | 'BREACHED';
    breachedReasons: string[];
  }>;
  elapsedMs: number;
}

export interface BenchmarkApiResponse {
  runtime: string;
  cryptoEngine: string;
  measuredAt: string;
  suites: Array<{
    id: string;
    label: string;
    iterations: number;
    opsPerSec: number;
    p50Ms: number;
    p95Ms: number;
    p99Ms: number;
  }>;
}
