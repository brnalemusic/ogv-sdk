import type { OgvInputMethod, OgvManifestV1, OgvPermission } from '../types.js';
export interface SandboxBootstrapParams {
    manifest: OgvManifestV1;
    entryHtml: string;
    files: Map<string, Uint8Array>;
    sessionId: string;
    appId: string;
    nonce: string;
    grantedPermissions: readonly OgvPermission[];
    initialInputMethod?: OgvInputMethod;
    initialVolume?: number;
    initialMuted?: boolean;
    offline?: boolean;
    reducedMotion?: boolean;
    runtimeVersion?: string;
    sdkVersion?: string;
}
export declare function buildOgvRuntimeInlineSdkBootstrap(config: {
    channel: string;
    sessionId: string;
    appId: string;
    nonce: string;
    version: string;
    runtimeVersion: string;
    sdkVersion: string;
    type: 'game' | 'application';
    permissions: readonly OgvPermission[];
    initialInputMethod: OgvInputMethod;
    initialVolume: number;
    initialMuted: boolean;
    offline: boolean;
    reducedMotion: boolean;
    assetMimes: Record<string, string>;
}): string;
export declare function buildSandboxedEntryHtml(params: SandboxBootstrapParams): string;
