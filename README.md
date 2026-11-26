# RealTimePendulum

Simulação física em tempo real de um **pêndulo duplo** usando mecânica Lagrangiana, integração numérica **Runge-Kutta de 4ª ordem (RK4)** e renderização 2D via **HTML5 Canvas**.

## Estrutura do projeto

- `index.html` — Estrutura da interface (palco de simulação + painel de parâmetros).
- `styles.css` — Estilização responsiva em tema escuro.
- `src/physics/doublePendulum.js` — Modelo físico puro (`DoublePendulum`), derivadas de Euler-Lagrange, passo `RK4` e cálculo de energias ($T, V, E$).
- `src/render/canvasRenderer.js` — Renderizador desacoplado em Canvas 2D com suporte a HiDPI e trilha da massa inferior.
- `src/main.js` — Loop `requestAnimationFrame` com *fixed timestep* (`1/240 s`), controles em tempo real e arraste direto das massas.

## Como executar localmente

Como o projeto utiliza módulos ES nativos (`type="module"`), sirva os arquivos via HTTP local:

```bash
python3 -m http.server 8000
```

Depois abra `http://localhost:8000` no navegador.
