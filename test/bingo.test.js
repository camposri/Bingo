import test from "node:test";
import assert from "node:assert/strict";
import { confere, letraDe, porExtenso, sorteia, textoDaPedra, validaJogo } from "../public/bingo.js";

for (const total of [75, 90]) {
  test(`sorteia as ${total} pedras sem repetir e depois para`, () => {
    const cantadas = [];
    for (let i = 0; i < total; i++) cantadas.push(sorteia(cantadas, total));
    assert.deepEqual([...cantadas].sort((a, b) => a - b), Array.from({ length: total }, (_, i) => i + 1));
    assert.equal(sorteia(cantadas, total), null);
  });
}

test("letra de cada faixa no bingo de 75", () => {
  assert.equal([1, 15, 16, 30, 31, 45, 46, 60, 61, 75].map((n) => letraDe(n, 75)).join(""), "BBIINNGGOO");
  assert.equal(letraDe(10, 90), "");
});

test("texto falado", () => {
  assert.equal(porExtenso(20), "vinte");
  assert.equal(textoDaPedra(7, 75, false), "Bê, sete.");
  assert.equal(textoDaPedra(33, 75, true), "Ene, trinta e três. três, três. Idade de Cristo!");
  assert.equal(textoDaPedra(90, 90, false), "noventa. nove, zero.");
});

test("confere cartela", () => {
  assert.equal(confere("1, 2 3", [1, 2, 3, 4], 75).ok, true);
  assert.deepEqual(confere("1 9", [1], 75).faltam, [9]);
  assert.deepEqual(confere("1 80", [1], 75).invalidos, [80]);
  assert.equal(confere("", [1], 75).ok, false);
});

test("jogo salvo corrompido não quebra o app", () => {
  assert.deepEqual(validaJogo(null), { total: 75, cantadas: [] });
  assert.deepEqual(validaJogo({ total: 75, cantadas: [5, 5, 80, "x"] }), { total: 75, cantadas: [5] });
});
