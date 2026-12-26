export interface RgbaImage {
    width: number;
    height: number;
    data: Uint8Array;
}
export declare function decodePng(bytes: Uint8Array): RgbaImage;
/** Fill the target size, cropping the excess equally from both sides. Averages when shrinking. */
export declare function resizeToCover(image: RgbaImage, width: number, height: number): RgbaImage;
export declare function encodePng(image: RgbaImage): Uint8Array;
