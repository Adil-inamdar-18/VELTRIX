export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!, w, h);
  return c;
}
export function fitText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, color: string, family = 'Anton') {
  g.font = `${size}px ${family}, Impact, sans-serif`;
  const m = g.measureText(text).width;
  if (m > maxW) g.font = `${(size * maxW) / m}px ${family}, Impact, sans-serif`;
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, x, y);
}
export const textCanvas = (text: string, color: string, w = 1024, h = 256, bg?: string, family = 'Anton') =>
  canvasTex(w, h, (g) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    fitText(g, text, w / 2, h * 0.54, w * 0.94, h * 0.82, color, family);
  });
export const fontsReady = () => Promise.all([document.fonts.load('100px Anton'), document.fonts.load('20px "DM Sans"')]).catch(() => []);
export const loadImage = (src: string) => new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
