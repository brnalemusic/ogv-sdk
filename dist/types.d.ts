export type OgvPackageType = 'game' | 'application';
export type OgvInputMethod = 'keyboard' | 'mouse' | 'gamepad' | 'touch';
export type OgvOrientation = 'any' | 'landscape' | 'portrait';
export type OgvPermission = 'storage' | 'audio' | 'gamepad' | 'keyboard' | 'notifications' | 'fullscreen' | 'achievements' | 'clipboard-write' | 'microphone';
/** `off`: nothing is open. `requesting`: the player is answering. `denied` and `unavailable`: play without it. */
export type OgvMicrophoneState = 'off' | 'requesting' | 'active' | 'denied' | 'unavailable';
/** Everything a game learns from the microphone, from 0 to 1. Never audio, never words. */
export interface OgvMicrophoneLevel {
    /** Loudness above the noise of the room. */
    level: number;
    /** 0.5 or more: somebody is speaking or whispering near the microphone. */
    voice: number;
    /** Strength of the voice for this player. 0.72 or more is a scream. */
    peak: number;
}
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
    banner: string;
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
    storageSchemaVersion?: number;
    minCompatibleSaveVersion?: number;
    graphics?: OgvGraphicsRequirements;
    categories?: string[];
    screenshots?: string[];
    publish?: OgvPublishMetadata;
}
export type OgvRuntimeState = 'installed' | 'initializing' | 'running' | 'background' | 'suspended' | 'terminating' | 'terminated' | 'failed';
export type OgvSubmissionStatus = 'draft' | 'uploading' | 'validating' | 'validation_failed' | 'pending_review' | 'in_review' | 'changes_requested' | 'rejected' | 'cancelled' | 'approved' | 'scheduled' | 'published' | 'suspended' | 'archived' | 'revoked' | 'removed';
export type OgvReleaseChannel = 'stable' | 'beta' | 'alpha';
export type OgvCollaboratorRole = 'owner' | 'maintainer' | 'developer' | 'release_manager' | 'viewer';
export type OgvRolloutStatus = 'idle' | 'active' | 'paused' | 'completed' | 'halted';
export type OgvRolloutPercentage = 1 | 5 | 10 | 25 | 50 | 100;
export interface OgvCollaboratorRecord {
    uid: string;
    email?: string;
    displayName: string;
    role: OgvCollaboratorRole;
    addedAt: string;
    addedByUid: string;
    updatedAt: string;
}
export interface OgvOwnershipHistoryEntry {
    fromUid: string | null;
    toUid: string;
    toName: string;
    transferredAt: string;
    transferId?: string;
    reason?: string;
}
export interface OgvOwnershipTransferRequest {
    id: string;
    appInternalId: string;
    packageId: string;
    fromUid: string;
    toUid: string;
    toEmail?: string;
    status: 'pending_acceptance' | 'completed' | 'cancelled' | 'expired';
    createdAt: string;
    expiresAt: string;
    fromReauthAt: string;
    toReauthAt?: string;
    completedAt?: string;
    revokedKeyIds?: string[];
}
export interface OgvDeveloperKeyRecord {
    keyId: string;
    ownerUid: string;
    label: string;
    algorithm: 'Ed25519';
    publicKeySpkiBase64: string;
    fingerprint: string;
    /** `retired` keys keep existing releases valid but cannot sign new ones. */
    status: 'active' | 'retired' | 'revoked';
    createdAt: string;
    retiredAt?: string | null;
    /** When the encrypted account copy was last saved; empty when there is none. */
    vaultSavedAt?: string | null;
    revokedAt?: string;
    revocationReason?: string;
    revokedByUid?: string;
}
export interface OgvDeveloperSignature {
    algorithm: 'Ed25519';
    /** Absent on v1 signatures. v2 binds only what the developer controls. */
    payloadVersion?: 1 | 2;
    keyId: string;
    keyFingerprint: string;
    publicKeySpkiBase64: string;
    signedByUid: string;
    signedAt: string;
    payloadSha256: string;
    signatureBase64: string;
}
export interface OgvAuthorityCountersignature {
    algorithm: 'Ed25519';
    authorityKeyId: string;
    authorityFingerprint: string;
    policyVersion: number;
    countersignedAt: string;
    countersignedByUid: string;
    payloadSha256: string;
    signatureBase64: string;
}
export interface OgvRolloutState {
    status: OgvRolloutStatus;
    percentage: OgvRolloutPercentage;
    cohortSalt: string;
    startedAt: string;
    updatedAt: string;
    pausedAt?: string | null;
    haltedAt?: string | null;
    haltReason?: string | null;
    eligibleChecksCount: number;
    deliveredCount: number;
    failureReportsCount: number;
}
export interface OgvReleaseSchedule {
    mode: 'immediate' | 'manual' | 'scheduled';
    scheduledAt?: string | null;
    timezone?: string | null;
    scheduledByUid?: string | null;
    cancelledAt?: string | null;
    executedAt?: string | null;
}
export interface OgvCriticalSecurityClassification {
    isCritical: boolean;
    mandatory: boolean;
    advisoryId?: string | null;
    severity?: 'high' | 'critical';
    summary?: string | null;
    requestedByDeveloper?: boolean;
    developerJustification?: string | null;
    approvedByAdminUid?: string | null;
    approvedAt?: string | null;
    blockPreviousVersions?: boolean;
}
export interface OgvBehavioralAnalysisSummary {
    executed: boolean;
    passed: boolean;
    ranAt: string;
    environment: 'jsdom-sandbox';
    readySignaled: boolean;
    runtimeErrors: string[];
    warnings: string[];
    durationMs: number;
}
export interface OgvVersionDiffReport {
    baseVersionId: string | null;
    baseVersion: string | null;
    targetVersion: string;
    generatedAt: string;
    filesAdded: Array<{
        path: string;
        sha256: string;
        bytes: number;
    }>;
    filesRemoved: Array<{
        path: string;
        sha256: string;
        bytes: number;
    }>;
    filesModified: Array<{
        path: string;
        oldSha256: string;
        newSha256: string;
        oldBytes: number;
        newBytes: number;
        byteDelta: number;
    }>;
    unchangedFileCount: number;
    manifestChanges: Array<{
        field: string;
        before: unknown;
        after: unknown;
        sensitive: boolean;
    }>;
    entryChanged: boolean;
    permissionsDelta: {
        added: OgvPermission[];
        removed: OgvPermission[];
        unchanged: OgvPermission[];
    };
    dependenciesDelta: {
        added: string[];
        removed: string[];
    };
    apisDelta: {
        added: string[];
        removed: string[];
    };
    storageChanges: {
        schemaVersionBefore: number;
        schemaVersionAfter: number;
        minCompatibleBefore: number;
        minCompatibleAfter: number;
        storageKeysAdded: string[];
        storageKeysRemoved: string[];
    };
    runtimeCompatibilityDelta: {
        minRuntimeBefore: string | null;
        minRuntimeAfter: string;
        sdkBefore: string | null;
        sdkAfter: string;
        changed: boolean;
    };
    communicationDelta: {
        added: string[];
        removed: string[];
    };
    securityAlertsDelta: {
        introduced: OgvSecurityAlert[];
        resolved: OgvSecurityAlert[];
        persistent: OgvSecurityAlert[];
    };
    sensitiveFlags: string[];
    riskLevel: 'low' | 'medium' | 'high' | 'critical';
}
export interface OgvChannelReleasePointer {
    channel: OgvReleaseChannel;
    activeVersionId: string | null;
    activeVersion: string | null;
    activeReleaseNumber: number | null;
    activeSha256: string | null;
    previousVersionId: string | null;
    previousVersion: string | null;
    rollout: OgvRolloutState | null;
    updatedAt: string;
}
export interface OgvRollbackAuthorization {
    targetVersionId: string;
    targetVersion: string;
    targetReleaseNumber: number;
    targetSha256: string;
    authorizedAt: string;
    authorizedByUid: string;
    reason: string;
    allowVulnerableOverride?: boolean;
}
export interface OgvRevokedReleaseEntry {
    versionId: string;
    version: string;
    packageSha256: string;
    revokedAt: string;
    reason: string;
    blockExecution: boolean;
}
export interface OgvSignedDistributionReleaseEntry {
    versionId: string;
    version: string;
    releaseNumber: number;
    channel: OgvReleaseChannel;
    packageSha256: string;
    compressedBytes: number;
    uncompressedBytes: number;
    minRuntimeVersion: string;
    sdkVersion: string;
    permissions: OgvPermission[];
    storageSchemaVersion: number;
    minCompatibleSaveVersion: number;
    releaseNotes?: string;
    publishedAt: string;
    developerSignature: OgvDeveloperSignature | null;
    authorityCountersignature: OgvAuthorityCountersignature | null;
    criticalSecurity?: OgvCriticalSecurityClassification | null;
}
export interface OgvSignedDistributionMetadataPayload {
    schemaVersion: 1;
    policyVersion: number;
    appInternalId: string;
    packageId: string;
    metadataSequence: number;
    issuedAt: string;
    expiresAt: string;
    storeStatus: 'published' | 'suspended' | 'removed';
    channels: Record<OgvReleaseChannel, OgvChannelReleasePointer>;
    releases: Record<string, OgvSignedDistributionReleaseEntry>;
    authorizedRollbacks: Partial<Record<OgvReleaseChannel, OgvRollbackAuthorization>>;
    revokedReleases: OgvRevokedReleaseEntry[];
    revokedKeyIds: string[];
}
export interface OgvSignedDistributionMetadata {
    payload: OgvSignedDistributionMetadataPayload;
    authorityKeyId: string;
    authorityPublicKeySpkiBase64: string;
    payloadSha256: string;
    signatureBase64: string;
}
export type OgvCiTokenScope = 'release:create' | 'release:validate' | 'release:submit' | 'release:status' | 'release:cancel' | 'release:promote' | 'release:rollout' | 'keys:read' | 'keys:write';
export interface OgvCiTokenRecord {
    id: string;
    /** Absent on CI tokens created before browser login existed. */
    kind?: 'ci' | 'cli';
    ownerUid: string;
    appInternalId?: string | null;
    label: string;
    tokenPrefix: string;
    tokenHash: string;
    scopes: OgvCiTokenScope[];
    status: 'active' | 'revoked';
    createdAt: string;
    expiresAt?: string | null;
    lastUsedAt?: string | null;
    revokedAt?: string | null;
}
export interface OgvAppUpdatePreferences {
    autoUpdate: boolean;
    channel: OgvReleaseChannel;
    experimentalOptInAt?: string | null;
}
export interface OgvInstallHistoryEntry {
    id: string;
    appId: string;
    fromVersion: string | null;
    toVersion: string;
    channel: OgvReleaseChannel;
    action: 'install' | 'update' | 'rollback' | 'recover' | 'channel_switch' | 'uninstall';
    packageSha256: string;
    status: 'completed' | 'failed' | 'rolled_back';
    timestamp: string;
    detail?: string;
}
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
export interface OgvMediaReportItem {
    path: string;
    width: number;
    height: number;
}
export interface OgvPackageMediaReport {
    icon?: OgvMediaReportItem;
    cover?: OgvMediaReportItem;
    banner?: OgvMediaReportItem;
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
    mediaReport?: OgvPackageMediaReport | null;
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
    appInternalId?: string;
    releaseNumber?: number;
    channel?: OgvReleaseChannel;
    storageSchemaVersion?: number;
    minCompatibleSaveVersion?: number;
    lastMetadataSequence?: number;
    previousVersion?: string | null;
    previousPackageSha256?: string | null;
    developerKeyId?: string | null;
    authorityKeyId?: string | null;
    blockExecution?: boolean;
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
    microphone: OgvMicrophoneState;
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
    bannerUrl: string;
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
    appInternalId?: string;
    channels?: Partial<Record<OgvReleaseChannel, {
        version: string;
        versionId: string;
        releaseNumber: number;
        packageSha256: string;
        publishedAt: string;
    }>>;
    signedMetadata?: OgvSignedDistributionMetadata | null;
    criticalAdvisory?: OgvCriticalSecurityClassification | null;
    ownershipHistory?: OgvOwnershipHistoryEntry[];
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
    appInternalId?: string;
    releaseNumber?: number;
    revisionNumber?: number;
    channel?: OgvReleaseChannel;
    developerSignature?: OgvDeveloperSignature | null;
    authorityCountersignature?: OgvAuthorityCountersignature | null;
    diffReport?: OgvVersionDiffReport | null;
    behavioralAnalysis?: OgvBehavioralAnalysisSummary | null;
    rollout?: OgvRolloutState | null;
    schedule?: OgvReleaseSchedule | null;
    criticalSecurity?: OgvCriticalSecurityClassification | null;
    revoked?: boolean;
    revokedAt?: string | null;
    revocationReason?: string | null;
    blockExecution?: boolean;
    archived?: boolean;
    archivedAt?: string | null;
    voluntarilySuspended?: boolean;
    voluntarySuspensionReason?: string | null;
    promotedFromVersionId?: string | null;
    promotedFromChannel?: OgvReleaseChannel | null;
    idempotencyKey?: string | null;
    mediaAssets?: {
        iconKey: string;
        coverKey: string;
        bannerKey: string;
        screenshotKeys: string[];
    };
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
    bannerUrl?: string;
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
    linkedAppId?: string | null;
    linkedAppInternalId?: string | null;
}
