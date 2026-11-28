declare module 'regexp-tree' {
  export function parse(re: string): unknown;
  export function traverse(
    ast: unknown,
    visitors: Record<string, (path: { node: Record<string, any> }) => void>,
  ): void;
}

declare module 'apca-w3' {
  export function APCAcontrast(txtY: number, bgY: number): number;
  export function sRGBtoY(rgb: [number, number, number]): number;
}
