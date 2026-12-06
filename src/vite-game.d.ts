declare module '*.jpg';
declare module '*.png';
declare module 'virtual:music-worklet' {
  const workletSource: string;
  export default workletSource;
}

declare const c1: HTMLCanvasElement;
declare const c2: HTMLCanvasElement;
declare const c3: HTMLCanvasElement;
declare const c4: HTMLCanvasElement;

interface OwaSdk {
  score?: (value: number, opts?: { unit?: 'pts' | 'ms' | 'sec'; board?: string; checkpoint?: boolean }) => boolean;
  event?: (name: string, data?: Record<string, string | number | boolean>) => boolean;
  ready?: () => void;
}

interface Window {
  OWA?: OwaSdk;
}
