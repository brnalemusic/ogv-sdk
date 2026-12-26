const { createLoop, createInput, createSaves, createAudio, getOgv } = OGVKit;

// Atravesse as aberturas do túnel. O desenho todo acontece no shader.
const VERTEX = `#version 300 es
in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float travel, player, gap, wall, flash;
out vec4 color;
const float TAU = 6.2831853;
float around(float a, float b) { return abs(mod(a - b + TAU * 0.5, TAU) - TAU * 0.5); }
void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - size) / min(size.x, size.y);
  float radius = max(length(p), 0.02);
  float angle = atan(p.y, p.x);
  float depth = 1.0 / radius + travel;
  float rings = smoothstep(0.42, 0.5, abs(fract(depth) - 0.5));
  float lines = smoothstep(0.94, 1.0, cos(angle * 12.0));
  vec3 base = mix(vec3(0.04, 0.05, 0.14), vec3(0.16, 0.32, 0.62), rings * 0.6 + lines * 0.35) * smoothstep(0.02, 0.6, radius);
  float ring = smoothstep(0.06, 0.0, abs(radius - wall) / (0.3 + wall));
  base = mix(base, vec3(0.94, 0.28, 0.44), ring * step(0.62, around(angle, gap)));
  vec2 ship = vec2(cos(player), sin(player)) * 0.72;
  base = mix(base, vec3(1.0, 0.82, 0.4), smoothstep(0.075, 0.06, length(p - ship)));
  color = vec4(base + flash, 1.0);
}`;

const ogv = getOgv();
const canvas = document.getElementById('game');
const gl = canvas.getContext('webgl2', { antialias: false });
const label = document.createElement('p');
label.style.cssText = 'position:fixed;inset:16px 16px auto;color:#fff;font:600 20px system-ui,sans-serif;text-align:center;pointer-events:none;white-space:pre-line';
label.setAttribute('role', 'status');
document.body.append(label);

function createProgram() {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  // Um triângulo que cobre a tela inteira.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uniform = (name) => gl.getUniformLocation(program, name);
  return Object.fromEntries(['size', 'travel', 'player', 'gap', 'wall', 'flash'].map((name) => [name, uniform(name)]));
}

async function main() {
  if (!gl) {
    label.textContent = 'Este dispositivo não oferece WebGL 2.';
    await ogv?.lifecycle.ready();
    return;
  }
  let uniforms = createProgram();
  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => {
    uniforms = createProgram();
  });

  const input = createInput({ ogv });
  const audio = createAudio(ogv);
  const saves = createSaves({ ogv, defaults: { best: 0 } });
  await saves.load();
  // O brilho das batidas incomoda quem pediu menos movimento.
  const calm = ogv?.display.isReducedMotion() ?? false;
  const angleDistance = (a, b) => Math.abs(((a - b + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI);

  let state = 'menu';
  let time = 0;
  let score = 0;
  let travel = 0;
  let flash = 0;
  let player = -Math.PI / 2;
  let gap = 0;
  let wall = 0.02;
  let pointer = null;
  canvas.addEventListener('pointerdown', (event) => {
    pointer = event;
    if (canStart()) startRun();
  });
  window.addEventListener('pointermove', (event) => {
    if (pointer) pointer = event;
  });
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => (pointer = null));

  // Depois de perder, uma espera curta evita recomeçar sem querer.
  const canStart = () => state === 'menu' || (state === 'over' && time > 0.4);

  function startRun() {
    state = 'play';
    time = score = 0;
    wall = 0.02;
    gap = Math.random() * Math.PI * 2;
  }

  const loop = createLoop({
    update(dt) {
      time += dt;
      flash = Math.max(0, flash - dt * 2);
      travel += dt * (state === 'play' ? 1.5 + score * 0.05 : 0.5);
      if (state !== 'play') {
        if (canStart() && input.pressed('confirm')) startRun();
      } else {
        if (pointer) {
          const bounds = canvas.getBoundingClientRect();
          player = Math.atan2(bounds.top + bounds.height / 2 - pointer.clientY, pointer.clientX - bounds.left - bounds.width / 2);
        } else {
          player -= input.axis('left', 'right') * 3.6 * dt;
        }
        const before = wall;
        wall += wall * (1.5 + score * 0.04) * dt;
        if (before < 0.72 && wall >= 0.72) {
          if (angleDistance(player, gap) > 0.62) {
            state = 'over';
            time = 0;
            flash = calm ? 0 : 0.6;
            audio.tone({ frequency: 180, slideTo: 60, seconds: 0.4, type: 'sawtooth' });
            if (score > saves.data.best) {
              saves.data.best = score;
              saves.save();
            }
          } else {
            score += 1;
            audio.tone({ frequency: 520 + score * 12, slideTo: 780 + score * 12 });
          }
        }
        if (wall > 1.8 && state === 'play') {
          wall = 0.02;
          gap = Math.random() * Math.PI * 2;
        }
      }
      input.endStep();
    },
    render() {
      const density = Math.min(devicePixelRatio || 1, 2);
      const width = Math.round(canvas.clientWidth * density);
      const height = Math.round(canvas.clientHeight * density);
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
      gl.viewport(0, 0, width, height);
      gl.uniform2f(uniforms.size, width, height);
      for (const [name, value] of Object.entries({ travel: travel % 1000, player, gap, wall: state === 'menu' ? 0 : wall, flash })) {
        gl.uniform1f(uniforms[name], value);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const next = {
        menu: `{{name}}\nGire com as setas, o direcional ou o dedo e passe pela abertura.\nEnter, A ou toque para começar`,
        play: `Pontos: ${score}`,
        over: `Fim de jogo: ${score}   Recorde: ${saves.data.best}\nEnter, A ou toque para tentar de novo`,
      }[state];
      if (label.textContent !== next) label.textContent = next;
    },
  });
  ogv?.lifecycle.onPause(() => loop.pause());
  ogv?.lifecycle.onResume(() => loop.resume());
  loop.start();
  await ogv?.lifecycle.ready();
}

main().catch((error) => {
  label.textContent = `O jogo parou: ${error.message}`;
  ogv?.lifecycle.reportError(error.message, error.stack);
  // Sem isto, o console fecharia o jogo por demora e esconderia a mensagem.
  ogv?.lifecycle.ready();
});
