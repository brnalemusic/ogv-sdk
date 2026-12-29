/**
 * Tells near speech, whispers and small screams from the noise of the room. Pure code: samples in, three numbers out.
 * It runs in the console page only. Samples are read from a 43 ms buffer that is overwritten on every step.
 */
import type { OgvMicrophoneLevel } from '../types.js';

interface LeituraMic {
  nivel: number;
  falando: boolean;
  grito: boolean;
}

// ───────────────────────── espectro ─────────────────────────
const N = 2048;
const COS = new Float32Array(N / 2), SEN = new Float32Array(N / 2), HANN = new Float32Array(N), INV = new Uint16Array(N);
for (let i = 0; i < N / 2; i++) { COS[i] = Math.cos(2 * Math.PI * i / N); SEN[i] = Math.sin(2 * Math.PI * i / N); }
for (let i = 0; i < N; i++) {
  HANN[i] = .5 - .5 * Math.cos(2 * Math.PI * i / N);
  let r = 0;
  for (let b = 0, v = i; b < 11; b++, v >>= 1) r = r << 1 | v & 1;
  INV[i] = r;
}
/** FFT de raiz 2, no lugar */
function fft(re: Float32Array, im: Float32Array) {
  for (let i = 0; i < N; i++) {
    const j = INV[i]!;
    if (j > i) { const a = re[i]!, b = im[i]!; re[i] = re[j]!; im[i] = im[j]!; re[j] = a; im[j] = b; }
  }
  for (let l = 2; l <= N; l <<= 1) {
    const m = l >> 1, p = N / l;
    for (let i = 0; i < N; i += l) for (let k = 0; k < m; k++) {
      const c = COS[k * p]!, s = SEN[k * p]!, a = i + k, b = a + m;
      const x = re[b]! * c + im[b]! * s, y = im[b]! * c - re[b]! * s;
      re[b] = re[a]! - x; im[b] = im[a]! - y; re[a] = re[a]! + x; im[a] = im[a]! + y;
    }
  }
}
/** autocorrelação da janela, para comparar atrasos curtos e longos na mesma escala */
const JANELA = (() => {
  const re = Float32Array.from(HANN), im = new Float32Array(N);
  fft(re, im);
  for (let i = 0; i < N; i++) { re[i] = re[i]! ** 2 + im[i]! ** 2; im[i] = 0; }
  fft(re, im);
  return re.map(v => v / re[0]!);
})();

// ───────────────────────── medidas de um quadro ─────────────────────────
interface Medida {
  /** dBFS na faixa da voz (90 Hz a 7 kHz) */ db: number;
  /** dBFS entre 1 e 7 kHz, onde mora o sussurro */ agudo: number;
  /** agudo menos grave (90 a 500 Hz), em dB: sussurro > 0, ventilador < 0 */ inclina: number;
  /** 0 a 1: o quanto o som se repete no período da voz */ harmonia: number;
  /** Hz; 0 sem tom */ tom: number;
  /** 0 tom puro … 1 ruído branco, entre 300 Hz e 6 kHz */ planura: number;
  /** fração da energia nos 2 trechos mais fortes de 8: estalo > .6 */ estalo: number;
  pico: number;
}
const dB = (p: number) => 10 * Math.log10(p + 1e-12);
const re = new Float32Array(N), im = new Float32Array(N), pot = new Float32Array(N / 2);

/** Função pura (só reaproveita memória): mede 2048 amostras. */
function mede(x: Float32Array, taxa: number): Medida {
  const o = x.length - N, trecho = new Float64Array(8);
  let media = 0, pico = 0;
  for (let i = 0; i < N; i++) media += x[o + i]!;
  media /= N;
  for (let i = 0, ant = 0; i < N; i++) {
    const v = x[o + i]! - media, d = v - ant; ant = v;
    pico = Math.max(pico, Math.abs(v));
    // a diferença realça o ataque do estalo sobre o ronco grave
    trecho[i >> 8]! += d * d;
    re[i] = v * HANN[i]!; im[i] = 0;
  }
  const total = trecho.reduce((a, b) => a + b, 0), ord = [...trecho].sort((a, b) => b - a);
  fft(re, im);
  const hz = taxa / N, q = 2 / (N * N * .375); // Hann: potência média .375
  let voz = 0, grave = 0, agudo = 0, logs = 0, soma = 0, n = 0;
  for (let k = 1; k < N / 2; k++) {
    const p = (re[k]! ** 2 + im[k]! ** 2) * q, f = k * hz;
    pot[k] = p;
    if (f >= 90 && f <= 7000) voz += p;
    if (f >= 90 && f < 500) grave += p;
    if (f >= 1000 && f <= 7000) agudo += p;
    if (f >= 300 && f <= 6000) { logs += Math.log(p + 1e-14); soma += p + 1e-14; n++; }
  }
  // autocorrelação do espectro sem os graves de zumbido e batida, com o topo suavizado
  re[0] = im[0] = 0;
  for (let k = 1; k < N / 2; k++) {
    const f = k * hz, g = (f / 140) ** 4, w = f > 4500 ? 0 : g / (1 + g) / (1 + (f / 1800) ** 2);
    re[k] = re[N - k] = pot[k]! * w; im[k] = im[N - k] = 0;
  }
  re[N / 2] = im[N / 2] = 0;
  fft(re, im);
  const r0 = re[0]!, a = Math.floor(taxa / 1000), b = Math.min(N / 2 - 1, Math.ceil(taxa / 75));
  const r = (i: number) => re[i]! / r0 / JANELA[i]!;
  let harmonia = 0, tom = 0;
  if (r0 > 1e-13) {
    // só vale pico depois do primeiro vale: antes dele a correlação é alta em qualquer som grave
    let i = 1;
    while (i < b && r(i) > .15 && r(i + 1) <= r(i)) i++;
    for (i = Math.max(i, a); i < b; i++) {
      const v = r(i);
      if (v > r(i - 1) && v >= r(i + 1) && v > harmonia + .06) {
        const l = r(i - 1), h = r(i + 1), d = l - 2 * v + h;
        harmonia = v; tom = taxa / (i + (d ? .5 * (l - h) / d : 0));
      }
    }
  }
  return {
    db: dB(voz), agudo: dB(agudo), inclina: dB(agudo) - dB(grave), harmonia: Math.min(1, harmonia), tom,
    planura: soma > 0 ? Math.exp(logs / n) / (soma / n) : 0, estalo: total > 0 ? (ord[0]! + ord[1]!) / total : 0, pico,
  };
}

// ───────────────────────── decisão ao longo do tempo ─────────────────────────
const lim = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;

class DetectorVoz {
  /** 0 a 1; .5 é o padrão */ sensibilidade = .5;
  /** ruído de fundo por faixa, em dBFS */
  private piso = { voz: -58, agudo: -64 };
  /** nível habitual de som contínuo da sala (TV, música); acima dele é que alguém falou aqui perto */
  private fundo = -70;
  /** nível medido na calibração; NaN sem calibrar */
  private sala = { voz: NaN, agudo: NaN };
  private hist: { t: number; db: number; tom: number; v: boolean }[] = [];
  private t = 0;
  private provas = 0; private solta = 0; private gritos = 0; private seguraGrito = 0;
  private picoEvento = -99; private fala = -34;
  private nivel = 0;
  /** segundos recentes com som de vogal */ private comVoz = 0;
  private extremo = 0; private subindo = false; private silabas: number[] = [];
  private amostras: { voz: number[]; agudo: number[] } | null = null;
  confianca = 0;

  comecaCalibragem() { this.amostras = { voz: [], agudo: [] }; }
  terminaCalibragem() {
    const a = this.amostras; this.amostras = null;
    if (!a || a.voz.length < 5) return;
    const q = (v: number[], p: number) => v.sort((x, y) => x - y)[Math.floor((v.length - 1) * p)]!;
    this.provas = this.solta = this.gritos = this.seguraGrito = 0;
    // o percentil 85 perdoa uma tosse ou uma porta durante a medida
    this.sala = { voz: q(a.voz, .85), agudo: q(a.agudo, .85) };
    this.piso = { voz: q(a.voz, .5), agudo: q(a.agudo, .5) };
  }

  /** Recebe as últimas 2048 amostras e o tempo desde a chamada anterior. */
  passo(x: Float32Array, taxa: number, dt: number): LeituraMic {
    return this.decide(mede(x, taxa), dt);
  }
  /** A decisão usa só as medidas do quadro, nunca as amostras. */
  decide(m: Medida, dt: number): LeituraMic {
    dt = lim(dt, .001, .1); this.t += dt;
    // zeros digitais: o microfone ainda não abriu ou está mudo no sistema. Não ensina nada sobre a sala
    if (m.pico < 1e-6) { this.provas = 0; return this.sai(false, false, 0, dt); }
    this.amostras?.voz.push(m.db); this.amostras?.agudo.push(m.agudo);

    // quanto o som variou no último meio segundo: máquina é constante, gente não
    this.hist.push({ t: this.t, db: m.db, tom: m.tom, v: m.harmonia > .6 });
    while (this.hist[0]!.t < this.t - .5) this.hist.shift();
    const H = this.hist, cheio = this.t - H[0]!.t > .3;
    const mdb = H.reduce((s, h) => s + h.db, 0) / H.length, dp = Math.sqrt(H.reduce((s, h) => s + (h.db - mdb) ** 2, 0) / H.length);
    const tons = H.filter(h => h.v), mt = tons.reduce((s, h) => s + h.tom, 0) / (tons.length || 1);
    const dt2 = Math.sqrt(tons.reduce((s, h) => s + (h.tom / mt - 1) ** 2, 0) / (tons.length || 1));
    const tomFixo = tons.length > H.length * .8 && dt2 < .0035;
    const constante = cheio && dp < 1.5;
    // um chiado que liga de repente dá um salto e fica parado; o sopro da fala nunca para de subir e descer
    const perto = H.filter(h => h.t > this.t - .1).map(h => h.db), mexe = Math.max(...perto) - Math.min(...perto) > 1.8;

    const S = (lim(this.sensibilidade, 0, 1) - .5) * 24;
    const relVoz = m.db - this.piso.voz, relAg = m.agudo - this.piso.agudo;
    // limiar absoluto: som distante chega fraco. Calibrado, acompanha o ganho deste microfone
    const base = (v: number, padrao: number, a: number, b: number) => (Number.isNaN(v) ? padrao : lim(v + 11, a, b)) - S;
    const limVoz = Math.max(base(this.sala.voz, -45, -60, -34), this.fundo + 6 - S * .3);
    const margem = 9 - S * .25;
    const limSopro = (Number.isNaN(this.sala.agudo) ? -64 : lim(this.sala.agudo + 7, -72, -46)) - S * .6;

    const inteiro = m.estalo < .6;
    // voz grossa concentra a energia em poucos pulsos por quadro, mas eles se repetem; estalo não se repete
    const sonoro = m.estalo < (m.harmonia > .8 ? .78 : .6) && m.harmonia > .62 && m.tom > 75 && m.tom < 1000 && relVoz > margem && m.db > limVoz
      && !(constante && tomFixo) && m.inclina > -34;
    // sussurro: chiado que oscila como sílaba, sem voz nenhuma por perto no tempo. A fala de uma TV ou de outra sala sempre traz vogais com tom,
    // e é isso, não o volume, que a separa de alguém sussurrando. O ar que bate na cápsula pesa nos graves, por isso `inclina` pode ser negativa
    this.comVoz = Math.max(0, this.comVoz + (m.harmonia > .6 && relVoz > 5 ? dt * 2.5 : -dt * .35));
    this.comVoz = Math.min(.6, this.comVoz);
    const chiado = m.estalo < .56 && m.harmonia < .55 && m.inclina > -9 && m.planura > .06 && relAg > margem - 1 && mexe && !constante;
    // máquina liga e fica; roupa e cadeira fazem um sopro só. Quem fala sobe e cai várias vezes por segundo: duas sílabas em 1,1 s
    if (this.subindo) { this.extremo = Math.max(this.extremo, m.agudo); if (m.agudo < this.extremo - 4) { this.subindo = false; this.extremo = m.agudo; this.silabas.push(this.t); } }
    else { this.extremo = Math.min(this.extremo, m.agudo); if (m.agudo > this.extremo + 4 && chiado) { this.subindo = true; this.extremo = m.agudo; } }
    while (this.silabas.length && this.silabas[0]! < this.t - 1.1) this.silabas.shift();
    const sopro = chiado && this.comVoz < .12 && m.agudo > limSopro;

    // pancada: ataque instantâneo e queda contínua. A prova só conta perto do auge do evento
    this.picoEvento = Math.max(this.picoEvento - 12 * dt, m.db);
    const noAuge = m.db > this.picoEvento - 13;
    if ((sonoro || sopro) && noAuge) this.provas = Math.min(.3, this.provas + dt);
    else this.provas = Math.max(0, this.provas - dt * (m.estalo > .6 ? 4 : this.silabas.length ? .6 : 1.6));

    const falando = this.provas >= .12 && (sonoro || this.solta > 0 || this.comVoz >= .12 || this.silabas.length > 1);
    if (falando) this.solta = .28; else this.solta -= dt;

    // grito: bem acima da fala deste jogador, ou agudo e forte, ou perto de estourar o microfone
    const alto = sonoro && (m.db > -15 || m.db > this.fala + (m.tom > 330 ? 8 : 12) && m.db > -32);
    this.gritos = alto ? this.gritos + dt : Math.max(0, this.gritos - dt * 2);
    if (this.gritos > .09 && falando) this.seguraGrito = .35; else this.seguraGrito -= dt;
    if (sonoro && falando && !alto) this.fala += lim(m.db - this.fala, -20, 6) * (1 - Math.exp(-dt / 4));
    this.fala = lim(this.fala, -50, -22);

    // o piso desce rápido e sobe devagar; um som de máquina que começou agora é aprendido depressa
    const sobe = constante && !(sonoro && !tomFixo) ? 22 : falando ? .15 : chiado ? .6 : 2.5;
    const anda = (p: number, v: number) => Math.max(-80, v < p ? p + (v - p) * (1 - Math.exp(-dt / .25)) : Math.min(v, p + sobe * dt));
    this.piso = { voz: anda(this.piso.voz, m.db), agudo: anda(this.piso.agudo, m.agudo) };
    // percentil 80 do que toca o tempo todo; voz próxima (forte) não entra na conta
    // o próprio sussurro não pode ensinar o jogo a ignorá-lo
    if (sopro) this.fundo -= dt * .3;
    else if (m.db < -40) this.fundo = Math.min(-44, this.fundo + dt * (m.db > this.fundo ? 6 : -1.5));
    else this.fundo -= dt * .8;
    this.fundo = Math.max(-80, this.fundo);

    return this.sai(this.solta > 0, this.seguraGrito > 0, lim((Math.max(relVoz, relAg) - 6) / 38, 0, 1) * (inteiro ? 1 : .35), dt);
  }
  private sai(falando: boolean, grito: boolean, alvo: number, dt: number): LeituraMic {
    this.nivel += (alvo - this.nivel) * (1 - Math.exp(-dt / (alvo > this.nivel ? .03 : .18)));
    this.confianca = lim(this.provas / .16, 0, 1);
    return { nivel: this.nivel, falando, grito: grito && falando };
  }
}

/** Samples the detector needs in every step. */
export const OGV_VOICE_WINDOW = N;

export class OgvVoiceDetector {
  private readonly detector = new DetectorVoz();
  private loudest = 0;

  constructor(sensitivity = 0.5) {
    this.detector.sensibilidade = Number.isFinite(sensitivity) ? lim(sensitivity, 0, 1) : 0.5;
  }

  /** `samples` are the last OGV_VOICE_WINDOW samples, from -1 to 1. `dt` is the time since the previous step, in seconds. */
  push(samples: Float32Array, sampleRate: number, dt: number): OgvMicrophoneLevel {
    const { nivel, falando, grito } = this.detector.passo(samples, sampleRate, dt);
    // peak is relative to how this player usually speaks: 0.72 or more is a scream
    const target = falando ? (grito ? Math.max(0.75, nivel) : Math.min(0.7, nivel)) : 0;
    this.loudest = Math.max(target, this.loudest - dt * 2.5, 0);
    return {
      level: nivel,
      voice: falando ? Math.max(0.6, this.detector.confianca) : Math.min(0.49, this.detector.confianca * 0.49),
      peak: grito || this.loudest < 0.72 ? this.loudest : falando ? 0.7 : this.loudest,
    };
  }
}
