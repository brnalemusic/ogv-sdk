export type OgvPackageType = 'game' | 'application';
export type OgvInputMethod = 'keyboard' | 'mouse' | 'gamepad' | 'touch';
export type OgvOrientation = 'any' | 'landscape' | 'portrait';
export type OgvPermission = 'storage' | 'audio' | 'gamepad' | 'keyboard' | 'notifications' | 'fullscreen' | 'achievements' | 'clipboard-write';
export interface OgvDeveloperInfo {
    id: string;
    name: string;
    url?: string;
}
export interface OgvManifestIcons {
    default: string;
    maskable?: string;
}
export interface OgvManifestCovers {
    landscape: string;
    portrait?: string;
}
export interface OgvGraphicsRequirements {
    webgl?: boolean;
    webgpu?: boolean;
    canvas2d?: boolean;
    wasm?: boolean;
    minFpsTarget?: number;
}
export interface OgvPublishMetadata {
    license?: string;
    tags?: string[];
    ageRating?: 'L' | '10' | '12' | '14' | '16' | '18';
    releaseNotes?: string;
    pricingTier?: 'free';
}
export interface OgvManifestV1 {
    schemaVersion: 1;
    id: string;
    name: string;
    description: string;
    version: string;
    developer: OgvDeveloperInfo;
    type: OgvPackageType;
    entry: string;
    minRuntimeVersion: string;
    sdkVersion: string;
    inputMethods: OgvInputMethod[];
    orientations: OgvOrientation[];
    permissions: OgvPermission[];
    icons: OgvManifestIcons;
    covers: OgvManifestCovers;
    offlineCompatible: boolean;
    graphics?: OgvGraphicsRequirements;
    categories?: string[];
    screenshots?: string[];
    publish?: OgvPublishMetadata;
}
export type OgvRuntimeState = 'installed' | 'initializing' | 'running' | 'background' | 'suspended' | 'terminating' | 'terminated' | 'failed';
export type OgvSubmissionStatus = 'draft' | 'uploading' | 'validating' | 'validation_failed' | 'pending_review' | 'in_review' | 'changes_requested' | 'rejected' | 'approved' | 'published' | 'suspended' | 'removed';
export type OgvSubmissionActorRole = 'developer' | 'system' | 'admin';
export type OgvStoreAvailability = 'available' | 'installed' | 'update_available' | 'incompatible' | 'removed' | 'unavailable';
export interface OgvValidationIssue {
    code: string;
    message: string;
    path?: string;
    field?: string;
}
export interface OgvSecurityAlert {
    severity: 'info' | 'warning' | 'critical';
    code: string;
    message: string;
    path?: string;
}
export interface OgvCompatibilityReport {
    compatible: boolean;
    runtimeVersion: string;
    requiredRuntimeVersion: string;
    sdkVersion: string;
    reason?: string;
}
export interface OgvInspectedFileEntry {
    path: string;
    compressedBytes: number;
    uncompressedBytes: number;
    crc32: number;
    method: number;
    mimeType: string;
}
export interface OgvPackageInspection {
    valid: boolean;
    manifest: OgvManifestV1 | null;
    sha256: string;
    compressedBytes: number;
    uncompressedBytes: number;
    fileCount: number;
    files: OgvInspectedFileEntry[];
    errors: OgvValidationIssue[];
    warnings: OgvValidationIssue[];
    securityAlerts: OgvSecurityAlert[];
    compatibility: OgvCompatibilityReport | null;
}
export interface OgvInstalledAppRecord {
    appId: string;
    version: string;
    packageSha256: string;
    installedAt: string;
    updatedAt: string;
    lastLaunchedAt: string | null;
    manifest: OgvManifestV1;
    compressedBytes: number;
    uncompressedBytes: number;
    fileCount: number;
    grantedPermissions: OgvPermission[];
    source: 'store' | 'local' | 'studio';
    offlineReady: boolean;
    revoked?: boolean;
    revocationReason?: string;
    storageBackend: 'opfs' | 'indexeddb';
}
export interface OgvSessionLogEntry {
    id: string;
    level: 'info' | 'warn' | 'error';
    source: 'runtime' | 'app' | 'rpc' | 'sdk';
    message: string;
    timestamp: string;
    detail?: string;
}
export interface OgvSessionDescriptor {
    sessionId: string;
    appId: string;
    version: string;
    name: string;
    type: OgvPackageType;
    state: OgvRuntimeState;
    startedAt: string;
    updatedAt: string;
    endedAt: string | null;
    lastError: string | null;
    activeInputMethod: OgvInputMethod;
    grantedPermissions: OgvPermission[];
    logs: OgvSessionLogEntry[];
}
export interface OgvStoreListing {
    id: string;
    slug: string;
    name: string;
    description: string;
    type: OgvPackageType;
    developerId: string;
    developerName: string;
    developerUrl?: string;
    categories: string[];
    tags: string[];
    latestVersion: string;
    latestVersionId: string;
    packageSha256: string;
    compressedBytes: number;
    uncompressedBytes: number;
    inputMethods: OgvInputMethod[];
    orientations: OgvOrientation[];
    permissions: OgvPermission[];
    offlineCompatible: boolean;
    minRuntimeVersion: string;
    sdkVersion: string;
    iconUrl: string;
    coverUrl: string;
    screenshotUrls: string[];
    pricingTier: 'free';
    status: 'published' | 'suspended' | 'removed';
    availability?: OgvStoreAvailability;
    publishedAt: string;
    updatedAt: string;
    releaseNotes?: string;
    changelog: Array<{
        version: string;
        publishedAt: string;
        releaseNotes?: string;
        packageSha256: string;
        compressedBytes: number;
    }>;
    source?: 'community' | 'official' | 'studio';
}
export interface OgvVersionRecord {
    id: string;
    appId: string;
    version: string;
    status: OgvSubmissionStatus;
    packageSha256: string;
    compressedBytes: number;
    uncompressedBytes: number;
    fileCount: number;
    manifest: OgvManifestV1;
    storageKey: string;
    quarantined: boolean;
    approvedSha256: string | null;
    approvedAt: string | null;
    approvedBy: string | null;
    publishedAt: string | null;
    createdAt: string;
    updatedAt: string;
    securityAlerts: OgvSecurityAlert[];
    validationErrors: OgvValidationIssue[];
    validationWarnings: OgvValidationIssue[];
    fileList: string[];
    releaseNotes?: string;
    origin: 'upload' | 'studio';
}
export interface OgvSubmissionHistoryItem {
    at: string;
    from: OgvSubmissionStatus | null;
    to: OgvSubmissionStatus;
    actorUid: string;
    actorRole: OgvSubmissionActorRole;
    note?: string;
}
export interface OgvSubmissionRecord {
    id: string;
    appId: string;
    appName: string;
    appType: OgvPackageType;
    versionId: string;
    version: string;
    developerUid: string;
    developerName: string;
    developerEmail?: string;
    status: OgvSubmissionStatus;
    packageSha256: string;
    compressedBytes: number;
    submittedAt: string | null;
    estimatedReviewBusinessDays: number;
    estimatedReviewNote: string;
    reviewerUid: string | null;
    reviewerNote: string | null;
    history: OgvSubmissionHistoryItem[];
    createdAt: string;
    updatedAt: string;
    manifest: OgvManifestV1;
    securityAlerts: OgvSecurityAlert[];
    iconUrl?: string;
    coverUrl?: string;
    screenshotUrls?: string[];
}
export interface OgvAuditLogEntry {
    id: string;
    actorUid: string;
    actorEmail: string;
    action: string;
    targetType: 'app' | 'version' | 'submission' | 'package';
    targetId: string;
    appId?: string;
    versionId?: string;
    packageSha256?: string;
    reason?: string;
    metadata?: Record<string, string | number | boolean | null>;
    createdAt: string;
}
export interface OgvStudioTask {
    id: string;
    title: string;
    status: 'pending' | 'in_progress' | 'done' | 'failed' | 'skipped';
    detail?: string;
    updatedAt: string;
}
export interface OgvStudioArtifact {
    id: string;
    version: string;
    filename: string;
    sha256: string;
    compressedBytes: number;
    uncompressedBytes: number;
    fileCount: number;
    createdAt: string;
    storageKey?: string;
    downloadUrl?: string;
    valid: boolean;
}
export interface OgvStudioEvent {
    seq: number;
    type: 'status' | 'plan' | 'task' | 'tool_call' | 'tool_result' | 'file_change' | 'diagnostic' | 'build' | 'test' | 'artifact' | 'usage' | 'error' | 'done';
    message: string;
    data?: Record<string, unknown>;
    timestamp: string;
}
export interface OgvStudioUsageSummary {
    modelId: string;
    inputTokens: number;
    cachedInputTokens: number;
    outputTokens: number;
    reasoningTokens: number;
    toolCalls: number;
    creditsUsed: number;
    budgetCredits: number;
    remainingCredits: number;
}
export interface OgvStudioRun {
    id: string;
    projectId: string;
    ownerUid: string;
    prompt: string;
    status: 'queued' | 'planning' | 'developing' | 'building' | 'testing' | 'fixing' | 'packaging' | 'completed' | 'failed' | 'cancelled' | 'budget_reached';
    modelId: string;
    executorModelId?: string;
    reasoningEffort?: 'low' | 'medium' | 'high';
    tasks: OgvStudioTask[];
    loadedSkills: string[];
    usage: OgvStudioUsageSummary;
    attempts: number;
    maxAttempts: number;
    events: OgvStudioEvent[];
    artifactId: string | null;
    error: string | null;
    checkpoint?: Record<string, unknown>;
    startedAt: string;
    updatedAt: string;
    finishedAt: string | null;
}
export interface OgvStudioProject {
    id: string;
    ownerUid: string;
    appId: string;
    name: string;
    description: string;
    type: OgvPackageType;
    version: string;
    createdAt: string;
    updatedAt: string;
    fileCount: number;
    files: Record<string, string>;
    binaryAssetKeys?: Record<string, string>;
    latestRunId: string | null;
    latestArtifact: OgvStudioArtifact | null;
    lastRunStatus: OgvStudioRun['status'] | null;
}
