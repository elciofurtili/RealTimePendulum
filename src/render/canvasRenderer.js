/**
 * Renderizador 2D em Canvas HTML5 com suporte a HiDPI e trilha de trajetória.
 */
export class CanvasRenderer {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.trail = [];
    this.maxTrailLength = 350;

    this.resize();
  }

  /**
   * Ajusta a resolução do canvas considerando `devicePixelRatio`.
   */
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  /**
   * Define o comprimento máximo da trilha da ponta inferior.
   *
   * @param {number} maxLength
   */
  setMaxTrailLength(maxLength) {
    this.maxTrailLength = Math.max(0, maxLength);
    if (this.trail.length > this.maxTrailLength) {
      this.trail.splice(0, this.trail.length - this.maxTrailLength);
    }
  }

  clearTrail() {
    this.trail.length = 0;
  }

  /**
   * Calcula a origem (pivô) e o fator de escala (pixels por metro) atuais.
   *
   * @param {{ l1: number, l2: number }} params
   */
  getViewportTransform(params) {
    const totalLength = Math.max(0.5, params.l1 + params.l2);
    const minDim = Math.min(this.width, this.height);
    const scale = (minDim * 0.42) / totalLength;
    const originX = this.width * 0.5;
    const originY = this.height * 0.44;
    return { originX, originY, scale };
  }

  /**
   * Converte coordenadas de tela (CSS pixels) para coordenadas físicas (metros).
   */
  screenToWorld(clientX, clientY, params) {
    const rect = this.canvas.getBoundingClientRect();
    const { originX, originY, scale } = this.getViewportTransform(params);
    return {
      x: (clientX - rect.left - originX) / scale,
      y: (clientY - rect.top - originY) / scale,
    };
  }

  /**
   * Registra um ponto da massa 2 na trilha (em metros).
   */
  pushTrailPoint(x, y) {
    if (this.maxTrailLength <= 0) {
      return;
    }

    const last = this.trail[this.trail.length - 1];
    if (last && Math.hypot(last.x - x, last.y - y) < 0.004) {
      return;
    }

    this.trail.push({ x, y });
    if (this.trail.length > this.maxTrailLength) {
      this.trail.shift();
    }
  }

  /**
   * Renderiza um quadro completo da simulação.
   *
   * @param {import('../physics/doublePendulum.js').DoublePendulum} pendulum
   * @param {number | null} activeDragBob 1, 2 ou null
   */
  render(pendulum, activeDragBob = null) {
    const ctx = this.ctx;
    const { params } = pendulum;
    const { x1, y1, x2, y2 } = pendulum.getPositions();
    const { originX, originY, scale } = this.getViewportTransform(params);

    ctx.clearRect(0, 0, this.width, this.height);

    this.#drawReferenceGrid(ctx, originX, originY, scale, params);
    this.#drawTrail(ctx, originX, originY, scale);

    const sx1 = originX + x1 * scale;
    const sy1 = originY + y1 * scale;
    const sx2 = originX + x2 * scale;
    const sy2 = originY + y2 * scale;

    // Hastes
    ctx.lineCap = 'round';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(sx1, sy1);
    ctx.lineTo(sx2, sy2);
    ctx.stroke();

    // Pivô fixo
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(originX, originY, 5, 0, Math.PI * 2);
    ctx.fill();

    // Massas proporcionais à raiz cúbica da massa para manter legibilidade visual
    const r1 = 8 + 7 * Math.cbrt(params.m1);
    const r2 = 8 + 7 * Math.cbrt(params.m2);

    this.#drawBob(ctx, sx1, sy1, r1, '#38bdf8', activeDragBob === 1);
    this.#drawBob(ctx, sx2, sy2, r2, '#f472b6', activeDragBob === 2);
  }

  #drawReferenceGrid(ctx, originX, originY, scale, params) {
    const maxRadius = (params.l1 + params.l2) * scale;

    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;

    // Eixos centrais sutis
    ctx.beginPath();
    ctx.moveTo(originX - maxRadius * 1.1, originY);
    ctx.lineTo(originX + maxRadius * 1.1, originY);
    ctx.moveTo(originX, originY - maxRadius * 1.1);
    ctx.lineTo(originX, originY + maxRadius * 1.1);
    ctx.stroke();

    // Alcance máximo e alcance da haste 1
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(originX, originY, params.l1 * scale, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(originX, originY, maxRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  #drawTrail(ctx, originX, originY, scale) {
    const count = this.trail.length;
    if (count < 2) {
      return;
    }

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 1; i < count; i += 1) {
      const p0 = this.trail[i - 1];
      const p1 = this.trail[i];
      const alpha = (i / count) ** 1.4 * 0.8;

      ctx.strokeStyle = `rgba(244, 114, 182, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.2 + (i / count) * 2.2;
      ctx.beginPath();
      ctx.moveTo(originX + p0.x * scale, originY + p0.y * scale);
      ctx.lineTo(originX + p1.x * scale, originY + p1.y * scale);
      ctx.stroke();
    }

    ctx.restore();
  }

  #drawBob(ctx, x, y, radius, color, isHighlighted) {
    ctx.save();

    // Halo suave
    ctx.fillStyle = color;
    ctx.globalAlpha = isHighlighted ? 0.32 : 0.18;
    ctx.beginPath();
    ctx.arc(x, y, radius + (isHighlighted ? 9 : 5), 0, Math.PI * 2);
    ctx.fill();

    // Corpo principal
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    // Borda interna para contraste
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.stroke();

    ctx.restore();
  }
}
