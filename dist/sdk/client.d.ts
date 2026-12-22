import type { OgvSdk, OgvSdkInputMethod, OgvSdkPermission } from './types.js';
export interface OgvSdkTransport {
    call<T = unknown>(method: string, params?: Record<string, unknown>): Promise<T>;
    onEvent(event: string, listener: (payload: unknown) => void): () => void;
    getAssetUrl?(assetPath: string): string | null;
    readAsset?(assetPath: string): Promise<Uint8Array | null>;
}
export interface OgvSdkClientConfig {
    runtimeVersion?: string;
    sdkVersion?: string;
    permissions?: readonly OgvSdkPermission[];
    initialInputMethod?: OgvSdkInputMethod;
    initialVolume?: number;
    initialMuted?: boolean;
    offline?: boolean;
    reducedMotion?: boolean;
}
export declare function createOgvSdkClient(transport: OgvSdkTransport, config?: OgvSdkClientConfig): OgvSdk;
export declare function createMessagePortTransport(options: {
    port: MessagePort;
    sessionId: string;
    appId: string;
    nonce: string;
    channel?: string;
}): OgvSdkTransport;
export declare function getOgvSdk(): OgvSdk;
