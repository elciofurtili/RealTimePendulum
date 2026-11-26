/**
 * Modelo físico do pêndulo duplo via equações de Euler-Lagrange
 * integrado numericamente com Runge-Kutta de 4ª ordem (RK4).
 */
export class DoublePendulum {
  /**
   * @param {object} [options]
   * @param {number} [options.m1=1.0] Massa 1 (kg)
   * @param {number} [options.m2=1.0] Massa 2 (kg)
   * @param {number} [options.l1=1.2] Comprimento da haste 1 (m)
   * @param {number} [options.l2=1.2] Comprimento da haste 2 (m)
   * @param {number} [options.g=9.81] Aceleração da gravidade (m/s²)
   * @param {number} [options.damping=0] Coeficiente de amortecimento angular (1/s)
   * @param {number} [options.theta1=Math.PI * 0.65] Ângulo inicial 1 (rad)
   * @param {number} [options.theta2=Math.PI * 0.85] Ângulo inicial 2 (rad)
   * @param {number} [options.omega1=0] Velocidade angular inicial 1 (rad/s)
   * @param {number} [options.omega2=0] Velocidade angular inicial 2 (rad/s)
   */
  constructor(options = {}) {
    this.params = {
      m1: options.m1 ?? 1.0,
      m2: options.m2 ?? 1.0,
      l1: options.l1 ?? 1.2,
      l2: options.l2 ?? 1.2,
      g: options.g ?? 9.81,
      damping: options.damping ?? 0,
    };

    this.state = [
      options.theta1 ?? Math.PI * 0.65,
      options.omega1 ?? 0,
      options.theta2 ?? Math.PI * 0.85,
      options.omega2 ?? 0,
    ];
  }

  /**
   * Calcula as derivadas temporais [dTheta1, dOmega1, dTheta2, dOmega2]
   * a partir das equações acopladas de Euler-Lagrange.
   *
   * @param {[number, number, number, number]} state
   * @returns {[number, number, number, number]}
   */
  computeDerivatives(state) {
    const [theta1, omega1, theta2, omega2] = state;
    const { m1, m2, l1, l2, g, damping } = this.params;

    const delta = theta1 - theta2;
    const sinDelta = Math.sin(delta);
    const cosDelta = Math.cos(delta);
    const denom = m1 + m2 * sinDelta * sinDelta;

    const b1 =
      -m2 * l2 * omega2 * omega2 * sinDelta -
      (m1 + m2) * g * Math.sin(theta1);
    const b2 = l1 * omega1 * omega1 * sinDelta - g * Math.sin(theta2);

    const alpha1 =
      (b1 - m2 * cosDelta * b2) / (l1 * denom) - damping * omega1;
    const alpha2 =
      ((m1 + m2) * b2 - cosDelta * b1) / (l2 * denom) - damping * omega2;

    return [omega1, alpha1, omega2, alpha2];
  }

  /**
   * Avança a simulação em `dt` segundos usando RK4.
   *
   * @param {number} dt Passo de integração em segundos
   */
  step(dt) {
    const y = this.state;
    const k1 = this.computeDerivatives(y);

    const y2 = [
      y[0] + 0.5 * dt * k1[0],
      y[1] + 0.5 * dt * k1[1],
      y[2] + 0.5 * dt * k1[2],
      y[3] + 0.5 * dt * k1[3],
    ];
    const k2 = this.computeDerivatives(y2);

    const y3 = [
      y[0] + 0.5 * dt * k2[0],
      y[1] + 0.5 * dt * k2[1],
      y[2] + 0.5 * dt * k2[2],
      y[3] + 0.5 * dt * k2[3],
    ];
    const k3 = this.computeDerivatives(y3);

    const y4 = [
      y[0] + dt * k3[0],
      y[1] + dt * k3[1],
      y[2] + dt * k3[2],
      y[3] + dt * k3[3],
    ];
    const k4 = this.computeDerivatives(y4);

    for (let i = 0; i < 4; i += 1) {
      y[i] += (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
    }
  }

  /**
   * Retorna as posições cartesianas em metros (eixo Y apontando para baixo).
   */
  getPositions() {
    const [theta1, , theta2] = this.state;
    const { l1, l2 } = this.params;

    const x1 = l1 * Math.sin(theta1);
    const y1 = l1 * Math.cos(theta1);
    const x2 = x1 + l2 * Math.sin(theta2);
    const y2 = y1 + l2 * Math.cos(theta2);

    return { x1, y1, x2, y2 };
  }

  /**
   * Calcula energia cinética (T), potencial (V >= 0 no equilíbrio estável) e total (E).
   */
  getEnergies() {
    const [theta1, omega1, theta2, omega2] = this.state;
    const { m1, m2, l1, l2, g } = this.params;

    const v1Sq = (l1 * omega1) ** 2;
    const v2Sq =
      v1Sq +
      (l2 * omega2) ** 2 +
      2 * l1 * l2 * omega1 * omega2 * Math.cos(theta1 - theta2);

    const kinetic = 0.5 * m1 * v1Sq + 0.5 * m2 * v2Sq;
    const potential =
      (m1 + m2) * g * l1 * (1 - Math.cos(theta1)) +
      m2 * g * l2 * (1 - Math.cos(theta2));

    return {
      kinetic,
      potential,
      total: kinetic + potential,
    };
  }

  /**
   * Redefine o estado angular e zera velocidades por padrão.
   */
  setState(theta1, theta2, omega1 = 0, omega2 = 0) {
    this.state[0] = theta1;
    this.state[1] = omega1;
    this.state[2] = theta2;
    this.state[3] = omega2;
  }
}
