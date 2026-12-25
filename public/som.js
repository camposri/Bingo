// Saída de som. Vai para onde o aparelho estiver mandando o áudio, inclusive a caixa Bluetooth pareada.
// (Uma página web não consegue parear caixa de som: isso é feito nos ajustes do sistema.)

const fala = window.speechSynthesis;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

let ctx = null;
let sinal = null;
let vez = 0;
let atual = null; // referência viva: o Chrome pode descartar a fala no meio e nunca avisar o fim

export const vozes = () => (fala?.getVoices() ?? []).filter((v) => /^pt/i.test(v.lang));
export const temFala = () => Boolean(fala);
export const quandoVozesMudarem = (fn) => fala?.addEventListener?.("voiceschanged", fn);

/** Navegadores só liberam áudio depois de um toque; chame dentro do primeiro clique ou tecla. */
export function libera() {
  const Ctx = window.AudioContext ?? window.webkitAudioContext;
  if (!ctx && Ctx) {
    ctx = new Ctx();
    if (fala) {
      const muda = new SpeechSynthesisUtterance(" ");
      muda.volume = 0;
      fala.speak(muda);
    }
  }
  if (ctx && ctx.state !== "running") ctx.resume().catch(() => {});
}

/** Tom quase inaudível contínuo: evita que a caixa Bluetooth durma entre uma pedra e outra. */
export function mantemAcordada(ligado) {
  if (ligado && ctx && !sinal) {
    sinal = ctx.createOscillator();
    const ganho = ctx.createGain();
    sinal.frequency.value = 30;
    ganho.gain.value = 0.002;
    sinal.connect(ganho).connect(ctx.destination);
    sinal.start();
  } else if (!ligado && sinal) {
    sinal.stop();
    sinal = null;
  }
}

async function campainha(volume) {
  if (!ctx) return;
  [660, 880].forEach((hz, i) => {
    const t = ctx.currentTime + 0.05 + i * 0.18;
    const osc = ctx.createOscillator();
    const ganho = ctx.createGain();
    osc.frequency.value = hz;
    ganho.gain.setValueAtTime(0.0001, t);
    ganho.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.35 * volume), t + 0.02);
    ganho.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    osc.connect(ganho).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.45);
  });
  await espera(600);
}

function fale(texto, { voz, velocidade, volume }) {
  if (!fala || !fala.getVoices().length) return Promise.resolve();
  return new Promise((fim) => {
    const u = new SpeechSynthesisUtterance(texto);
    const escolhida = vozes().find((v) => v.voiceURI === voz) ?? vozes().find((v) => /BR/i.test(v.lang)) ?? vozes()[0];
    if (escolhida) u.voice = escolhida;
    u.lang = escolhida?.lang ?? "pt-BR";
    u.rate = velocidade;
    u.volume = volume;
    // Alguns aparelhos não disparam "end"; sem este limite o modo automático travaria.
    const limite = setTimeout(fim, 4000 + (texto.length * 150) / velocidade);
    u.onend = u.onerror = () => {
      clearTimeout(limite);
      fim();
    };
    atual = u;
    fala.speak(atual);
  });
}

/** Toca a campainha e fala. Uma chamada nova interrompe a anterior. */
export async function anuncia(texto, ajustes) {
  const minha = ++vez;
  fala?.cancel();
  if (ajustes.campainha) await campainha(ajustes.volume);
  if (minha === vez) await fale(texto, ajustes);
}

export function cala() {
  vez++;
  fala?.cancel();
}
