declare module 'regexp-tree' {
  export interface RegexpTreeNode {
    value?: string;
    kind?: string;
    negative?: boolean;
    capturing?: boolean;
    name?: string;
    number?: number;
    quantifier?: {
      kind: string;
      from?: number;
      to?: number;
      greedy?: boolean;
    };
  }
  export function parse(re: string): unknown;
  export function traverse(
    ast: unknown,
    visitors: Record<string, (path: { node: RegexpTreeNode }) => void>,
  ): void;
}

declare module 'apca-w3' {
  export function APCAcontrast(txtY: number, bgY: number): number;
  export function sRGBtoY(rgb: [number, number, number]): number;
}

declare module 'culori' {
  export interface CuloriColor {
    mode: string;
    r?: number;
    g?: number;
    b?: number;
    l?: number;
    c?: number;
    h?: number;
    a?: number;
    b_?: number;
    s?: number;
    w?: number;
    alpha?: number;
    [key: string]: unknown;
  }
  export function parse(color: string): CuloriColor | undefined;
  export function formatHex(color: string | CuloriColor): string;
  export function formatRgb(color: string | CuloriColor): string;
  export function formatHsl(color: string | CuloriColor): string;
  export function oklch(color: string | CuloriColor): CuloriColor | undefined;
  export function oklab(color: string | CuloriColor): CuloriColor | undefined;
  export function converter(mode: string): (color: string | CuloriColor) => CuloriColor | undefined;
  export function wcagContrast(a: string | CuloriColor, b: string | CuloriColor): number;
}
