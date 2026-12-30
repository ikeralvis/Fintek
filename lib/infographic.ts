/**
 * Imagen para compartir (1080 × 1350) con el resumen de un viaje o de un periodo. Se dibuja en un
 * canvas del navegador: los datos no salen del dispositivo y no hace falta ninguna librería.
 */
export type Infographic = {
  kicker: string;
  title: string;
  heroLabel: string;
  hero: string;
  stats: { label: string; value: string }[];
  barsTitle: string;
  bars: { label: string; value: string; share: number; color: string }[];
};

const W = 1080;
const H = 1350;
const M = 80;
const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export async function renderInfographic(data: Infographic): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas no disponible');

  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, W, H);
  // Halos con los colores de las barras, para que cada imagen tenga su tono.
  [[W, 0, data.bars[0]?.color ?? '#10b981'], [0, H * 0.75, data.bars[1]?.color ?? '#6366f1']].forEach(([x, y, color]) => {
    const glow = ctx.createRadialGradient(Number(x), Number(y), 0, Number(x), Number(y), 700);
    glow.addColorStop(0, `${color}55`);
    glow.addColorStop(1, `${color}00`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  });

  const text = (value: string, x: number, y: number, size: number, weight = 500, color = '#fafafa', align: CanvasTextAlign = 'left', max = W - M * 2) => {
    ctx.textAlign = align;
    ctx.fillStyle = color;
    // Encoge lo que no cabe en lugar de cortarlo.
    let s = size;
    do ctx.font = `${weight} ${s}px ${FONT}`;
    while (ctx.measureText(value).width > max && (s -= 2) > 14);
    ctx.fillText(value, x, y);
  };
  const box = (x: number, y: number, w: number, h: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  };

  text(data.kicker.toUpperCase(), M, 130, 28, 700, '#a1a1aa');
  text(data.title, M, 210, 72, 800);
  text(data.heroLabel, M, 320, 32, 500, '#a1a1aa');
  text(data.hero, M, 460, 140, 900);

  const n = data.stats.length || 1;
  const cell = (W - M * 2 - 24 * (n - 1)) / n;
  data.stats.forEach((stat, i) => {
    const x = M + i * (cell + 24);
    box(x, 520, cell, 150, 32, 'rgba(255,255,255,0.07)');
    text(stat.label, x + 28, 576, 26, 500, '#a1a1aa', 'left', cell - 56);
    text(stat.value, x + 28, 636, 42, 800, '#fafafa', 'left', cell - 56);
  });

  text(data.barsTitle, M, 760, 34, 700);
  data.bars.slice(0, 5).forEach((bar, i) => {
    const y = 815 + i * 92;
    text(bar.label, M, y, 30, 600, '#fafafa', 'left', 600);
    text(bar.value, W - M, y, 30, 800, '#fafafa', 'right', 300);
    box(M, y + 20, W - M * 2, 16, 8, 'rgba(255,255,255,0.09)');
    box(M, y + 20, Math.max(16, (W - M * 2) * Math.min(1, bar.share)), 16, 8, bar.color);
  });

  text('Fintek', W / 2, H - 50, 30, 800, '#71717a', 'center');

  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('No se pudo crear la imagen'))), 'image/png'));
}
