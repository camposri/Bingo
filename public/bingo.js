// Regras do bingo, sem nada de navegador: dá para testar com `npm test`.

const LETRAS = ["B", "I", "N", "G", "O"];
// Escritas como se fala: "O" sozinho a voz lê como artigo.
const FALA_LETRA = { B: "Bê", I: "I", N: "Ene", G: "Gê", O: "Ó" };

const UNIDADES = [
  "zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove",
  "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove",
];
const DEZENAS = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];

const BORDOES = {
  1: "Começou o jogo!",
  7: "Conta de mentiroso!",
  10: "A camisa do craque!",
  13: "Deu azar? Só para quem não marcou!",
  15: "Idade de debutante!",
  22: "Dois patinhos na lagoa!",
  33: "Idade de Cristo!",
  45: "Fim do primeiro tempo!",
  51: "Uma boa ideia!",
  90: "Fim de jogo!",
};

export function letraDe(n, total) {
  return total === 75 ? LETRAS[Math.floor((n - 1) / 15)] : "";
}

export function porExtenso(n) {
  if (n < 20) return UNIDADES[n];
  const u = n % 10;
  return DEZENAS[Math.floor(n / 10)] + (u ? ` e ${UNIDADES[u]}` : "");
}

/** O que a voz diz ao cantar a pedra: "Ene, trinta e três. Três, três. Idade de Cristo!" */
export function textoDaPedra(n, total, comBordao) {
  const letra = letraDe(n, total);
  const partes = [(letra ? `${FALA_LETRA[letra]}, ` : "") + porExtenso(n)];
  if (n >= 10) partes.push([...String(n)].map((d) => UNIDADES[d]).join(", "));
  const texto = `${partes.join(". ")}.`;
  return comBordao && BORDOES[n] ? `${texto} ${BORDOES[n]}` : texto;
}

export function restantes(cantadas, total) {
  const saiu = new Set(cantadas);
  return Array.from({ length: total }, (_, i) => i + 1).filter((n) => !saiu.has(n));
}

/** Índice uniforme em [0, n): descarta a sobra do módulo para nenhuma pedra ter vantagem. */
function indiceAleatorio(n) {
  const limite = Math.floor(2 ** 32 / n) * n;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0] >= limite);
  return buf[0] % n;
}

export function sorteia(cantadas, total) {
  const livres = restantes(cantadas, total);
  return livres.length ? livres[indiceAleatorio(livres.length)] : null;
}

/** Confere os números digitados de uma cartela contra as pedras cantadas. */
export function confere(texto, cantadas, total) {
  const numeros = [...new Set((texto.match(/\d+/g) ?? []).map(Number))];
  const saiu = new Set(cantadas);
  const invalidos = numeros.filter((n) => n < 1 || n > total);
  const faltam = numeros.filter((n) => n >= 1 && n <= total && !saiu.has(n));
  return { numeros, invalidos, faltam, ok: numeros.length > 0 && !invalidos.length && !faltam.length };
}

/** Lê o jogo salvo, descartando qualquer coisa que não seja uma partida válida. */
export function validaJogo(salvo) {
  const total = salvo?.total === 90 ? 90 : 75;
  const lista = Array.isArray(salvo?.cantadas) ? salvo.cantadas : [];
  const cantadas = [...new Set(lista)].filter((n) => Number.isInteger(n) && n >= 1 && n <= total);
  return { total, cantadas };
}
