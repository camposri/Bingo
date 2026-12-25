import { confere, letraDe, porExtenso, sorteia, textoDaPedra, validaJogo } from "./bingo.js";
import * as som from "./som.js";

const $ = (id) => document.getElementById(id);
const CORES = { B: "#5bb8ff", I: "#ff9d5c", N: "#ffd23f", G: "#63d49a", O: "#f59ad0", "": "#ffc928" };
const CHAVE = "bingo-eletronico-v1";
const PADRAO = { intervalo: 5, voz: "", velocidade: 0.9, volume: 1, campainha: true, acordada: true, bordoes: true, globo: false };

const salvo = (() => {
  try {
    return JSON.parse(localStorage.getItem(CHAVE)) ?? {};
  } catch {
    return {};
  }
})();
let jogo = validaJogo(salvo.jogo);
const ajustes = { ...PADRAO, ...salvo.ajustes };
let rodada = 0; // muda a cada liga/desliga do automático; um laço antigo percebe e para
let automatico = false;
let ultimoSorteio = -Infinity;
let trava = null;

function salva() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ jogo, ajustes }));
  } catch {
    // Sem armazenamento (aba anônima): o jogo segue, só não sobrevive ao fechar.
  }
}

/* ---------- tela ---------- */

function montaQuadro() {
  const { total } = jogo;
  const grupos = total === 75 ? [0, 1, 2, 3, 4].map((g) => [g * 15 + 1, 15]) : [[1, 90]];
  $("quadro").className = `n${total}`;
  $("quadro").innerHTML = grupos
    .map(([inicio, qtd]) => {
      const letra = letraDe(inicio, total);
      const casas = Array.from({ length: qtd }, (_, i) => `<button data-n="${inicio + i}">${inicio + i}</button>`);
      return `<div class="grupo" style="--cor:${CORES[letra]}">${letra ? `<b>${letra}</b>` : ""}${casas.join("")}</div>`;
    })
    .join("");
}

function desenha() {
  const { total, cantadas } = jogo;
  const ultima = cantadas.at(-1);
  const acabou = cantadas.length === total;
  const letra = ultima ? letraDe(ultima, total) : "";

  $("bola").style.setProperty("--cor", CORES[letra]);
  $("letra").textContent = letra;
  $("numero").textContent = ultima ?? "?";
  $("legenda").textContent = acabou
    ? "Todas as pedras já foram cantadas"
    : ultima
      ? porExtenso(ultima)
      : ajustes.globo ? "Toque no número que saiu no globo" : "Cartelas na mão? Vai começar!";
  $("ultimas").innerHTML = cantadas
    .slice(0, -1).slice(-5).reverse()
    .map((n) => `<li style="--cor:${CORES[letraDe(n, total)]}">${n}</li>`)
    .join("");
  $("contagem").textContent = `${cantadas.length} de ${total}`;

  const saiu = new Set(cantadas);
  for (const casa of $("quadro").querySelectorAll("button")) {
    const n = Number(casa.dataset.n);
    casa.classList.toggle("saiu", saiu.has(n));
    casa.classList.toggle("vez", n === ultima);
    casa.disabled = !ajustes.globo || saiu.has(n);
    casa.setAttribute("aria-label", saiu.has(n) ? `${n}, cantada` : `${n}`);
  }

  $("sortear").hidden = $("auto").hidden = ajustes.globo;
  $("intervalo").parentElement.hidden = ajustes.globo;
  $("sortear").disabled = $("auto").disabled = acabou;
  $("repetir").disabled = $("desfazer").disabled = !ultima;
  $("auto").setAttribute("aria-pressed", automatico);
  $("auto").textContent = automatico ? "Pausar" : "Automático";
}

/* ---------- jogo ---------- */

async function canta(n) {
  jogo.cantadas.push(n);
  salva();
  desenha();
  $("bola").classList.remove("nova");
  void $("bola").offsetWidth; // reinicia a animação
  $("bola").classList.add("nova");
  await som.anuncia(textoDaPedra(n, jogo.total, ajustes.bordoes), ajustes);
}

async function proxima() {
  const n = sorteia(jogo.cantadas, jogo.total);
  if (n !== null) await canta(n);
}

/** Pedido por toque, tecla ou controle: ignora o disparo duplo, comum em controles Bluetooth. */
function proximaPorToque() {
  if (performance.now() - ultimoSorteio < 700) return;
  ultimoSorteio = performance.now();
  if (automatico) ligaAutomatico(); // recomeça o laço, para a pausa contar a partir desta pedra
  else proxima();
}

function repete() {
  const n = jogo.cantadas.at(-1);
  if (n) som.anuncia(textoDaPedra(n, jogo.total, ajustes.bordoes), ajustes);
}

async function ligaAutomatico() {
  const minha = ++rodada;
  automatico = true;
  desenha();
  mantemTelaAcesa();
  while (minha === rodada && jogo.cantadas.length < jogo.total) {
    await proxima();
    if (minha !== rodada) return;
    await new Promise((r) => setTimeout(r, ajustes.intervalo * 1000));
  }
  if (minha === rodada) pausa();
}

function pausa() {
  rodada++;
  automatico = false;
  desenha();
}

async function mantemTelaAcesa() {
  try {
    if (!trava || trava.released) trava = await navigator.wakeLock.request("screen");
  } catch {
    // Navegador sem suporte ou bateria fraca: o jogo continua normalmente.
  }
}

/* ---------- eventos ---------- */

$("sortear").onclick = proximaPorToque;
$("repetir").onclick = repete;
$("auto").onclick = () => (automatico ? pausa() : ligaAutomatico());
$("quadro").onclick = (e) => {
  const n = Number(e.target.dataset.n);
  if (n && ajustes.globo && !jogo.cantadas.includes(n)) canta(n);
};
$("desfazer").onclick = () => {
  pausa();
  const n = jogo.cantadas.pop();
  salva();
  desenha();
  if (n) som.anuncia(`Atenção: pedra ${porExtenso(n)} anulada.`, ajustes);
};

function abre(id) {
  pausa();
  $(id).showModal();
}
$("abre-som").onclick = () => {
  listaVozes();
  abre("som");
};
$("abre-conferir").onclick = () => {
  som.cala();
  $("cartela").value = "";
  $("resultado").textContent = "";
  abre("conferir");
};
$("abre-novo").onclick = () => {
  $("novo-aviso").textContent = jogo.cantadas.length
    ? `O jogo atual, com ${jogo.cantadas.length} ${jogo.cantadas.length === 1 ? "pedra cantada" : "pedras cantadas"}, será apagado.`
    : "Escolha o tipo das cartelas.";
  abre("novo");
};
$("novo").onclick = (e) => {
  const total = Number(e.target.dataset.total);
  if (!total) return;
  som.cala();
  jogo = { total, cantadas: [] };
  salva();
  montaQuadro();
  desenha();
  $("novo").close();
};
// Devolve o foco ao botão principal: senão Enter/Espaço do controle reabriria a janela.
for (const d of document.querySelectorAll("dialog")) d.addEventListener("close", () => $("sortear").focus());

$("form-conferir").onsubmit = (e) => {
  e.preventDefault();
  const r = confere($("cartela").value, jogo.cantadas, jogo.total);
  $("resultado").className = r.ok ? "ok" : "";
  $("resultado").textContent = !r.numeros.length
    ? "Digite os números da cartela."
    : r.invalidos.length
      ? `Fora deste jogo (1 a ${jogo.total}): ${r.invalidos.join(", ")}`
      : r.ok
        ? r.numeros.length === 1 ? "O número já foi cantado." : `Bingo! Os ${r.numeros.length} números já foram cantados.`
        : `Ainda não. Não saiu: ${r.faltam.join(", ")}`;
  if (r.ok && r.numeros.length > 1) som.anuncia("Bingo confirmado! Parabéns!", ajustes);
  else if (r.faltam.length && !r.invalidos.length) som.anuncia("Não foi dessa vez. O jogo continua!", ajustes);
};

$("testar").onclick = () => som.anuncia("Som funcionando. Preparem as cartelas, o bingo vai começar!", ajustes);

function listaVozes() {
  const vozes = som.vozes();
  $("voz").replaceChildren(...vozes.map((v) => new Option(`${v.name} (${v.lang})`, v.voiceURI)));
  $("voz").disabled = !vozes.length;
  const padrao = vozes.find((v) => v.voiceURI === ajustes.voz) ?? vozes.find((v) => /BR/i.test(v.lang)) ?? vozes[0];
  if (padrao) $("voz").value = padrao.voiceURI;
  $("aviso-voz").textContent = vozes.length
    ? ""
    : som.temFala()
      ? "Nenhuma voz em português encontrada. Instale uma nos ajustes de fala do aparelho, ou abra no Chrome, Edge ou Safari."
      : "Este navegador não fala. Abra no Chrome, Edge ou Safari.";
}
som.quandoVozesMudarem(listaVozes);

const FORMATO = {
  intervalo: (v) => `${v} s`,
  velocidade: (v) => `${Math.round(v * 100)}%`,
  volume: (v) => `${Math.round(v * 100)}%`,
};
for (const [id, formato] of Object.entries(FORMATO)) {
  $(id).value = ajustes[id];
  $(`${id}-valor`).textContent = formato(ajustes[id]);
  $(id).oninput = () => {
    ajustes[id] = Number($(id).value);
    $(`${id}-valor`).textContent = formato(ajustes[id]);
    salva();
  };
}
$("voz").onchange = () => {
  ajustes.voz = $("voz").value;
  salva();
};
for (const id of ["campainha", "acordada", "bordoes", "globo"]) {
  $(id).checked = ajustes[id];
  $(id).onchange = () => {
    ajustes[id] = $(id).checked;
    if (id === "acordada") som.mantemAcordada(ajustes.acordada);
    if (id === "globo") pausa();
    salva();
  };
}

// Primeiro toque ou tecla destrava o áudio; os seguintes o retomam se o sistema o suspendeu.
for (const tipo of ["click", "keydown"]) {
  addEventListener(tipo, () => {
    som.libera();
    som.mantemAcordada(ajustes.acordada);
  }, true);
}

// Teclado e controles Bluetooth (passador de slides manda PageDown/PageUp ou setas).
addEventListener("keydown", (e) => {
  const alvo = e.target;
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
  if (alvo.matches?.("input,select,textarea")) return;
  const confirma = e.key === "Enter" || e.key === " ";
  if (confirma && alvo.matches?.("button,a")) {
    if (e.repeat) e.preventDefault();
    return;
  }
  const avanca = confirma || ["PageDown", "ArrowRight"].includes(e.key);
  const volta = ["PageUp", "ArrowLeft"].includes(e.key);
  if (!avanca && !volta) return;
  e.preventDefault();
  if (e.repeat) return;
  if (avanca && !ajustes.globo) proximaPorToque();
  else repete();
});

document.addEventListener("visibilitychange", () => {
  if (automatico && document.visibilityState === "visible") mantemTelaAcesa();
});

montaQuadro();
desenha();
listaVozes();
try {
  navigator.serviceWorker?.register("sw.js").catch(() => {});
} catch {
  // Página incorporada sem permissão para service worker: só perde o uso offline.
}
