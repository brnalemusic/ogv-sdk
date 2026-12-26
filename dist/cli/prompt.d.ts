export declare const isInteractive: () => boolean;
export declare const ask: (text: string) => Promise<string>;
export declare const askHidden: (text: string) => Promise<string>;
export declare function confirm(text: string): Promise<boolean>;
/** Ask twice, because a typo in a new passphrase would lock the key forever. */
export declare function askNewPassphrase(options: {
    allowEmpty: boolean;
}): Promise<string | null>;
