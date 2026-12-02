import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  createInitialState,
  migrateSaveData,
  exportSaveString,
  importSaveString,
  calcularManaPorClique,
  calcularManaPorSegundo,
  calcularStatsBatalhaMago,
  calcularCustoRenascer,
  calcularEssenciasAoRenascer,
  calcularProgressoOffline,
  recalcularBaseDeUpgrades,
} from "../src/state.js";
import { equipamentosDB, poderesDB, ORDEM_RARIDADES } from "../src/data/items.js";
import { UPGRADE_DEFS } from "../src/data/upgrades.js";
import {
  calcularCustoLote,
  calcularMaxCompravel,
  comprarUpgrade,
  converterManaEmDiamantes,
} from "../src/systems/shop.js";
import {
  equiparMelhoresEquipamentos,
  equiparMelhoresPoderes,
  fundirPoder,
  reciclarEquipamento,
  reciclarTodasSobras,
} from "../src/systems/inventory.js";
import { calcularChancesCaixa, sortearItemCaixa } from "../src/systems/lootbox.js";
import {
  calcularDanoPoder,
  calcularDanoRecebido,
  escalarMonstroPorAndar,
} from "../src/systems/adventure.js";
import { executarRenascimento, comprarUpgradePrestige } from "../src/systems/prestige.js";
import { obterQuestsAtuais, resgatarQuest } from "../src/systems/quests.js";

test("Catálogo completo de equipamentos (18 itens, manto_arcano corrigido para robe)", () => {
  assert.equal(equipamentosDB.manto_arcano.tipo, "robe");
  for (const slot of ["hat", "robe", "staff"]) {
    for (const rar of ORDEM_RARIDADES) {
      const encontrados = Object.values(equipamentosDB).filter(
        (e) => e.tipo === slot && e.raridade === rar,
      );
      assert.ok(
        encontrados.length >= 1,
        `Deveria existir equipamento para slot=${slot} raridade=${rar}`,
      );
    }
  }
});

test("Migração de save v1 corrige slot epico do manto_arcano e preserva progresso", () => {
  const legacyV1 = {
    mana: 50000,
    multiplicadorPrestige: 3,
    elementoSelecionado: "fogo",
    level: 7,
    xp: 40,
    xpMax: 450,
    diamantes: 120,
    totalClicks: 300,
    upgrades: [5, 2, 1],
    quests: [{ completada: true }, { completada: false }, { completada: false }],
    inventario: ["chapeu_basico", "manto_arcano", "cajado_madeira"],
    equipamentosEquipados: {
      hat: "chapeu_basico",
      epico: "manto_arcano",
      staff: "cajado_madeira",
    },
    poderesInventario: ["fogo_comum"],
    poderesEquipados: ["fogo_comum", null, null, null],
  };

  const migrated = migrateSaveData(legacyV1);
  assert.equal(migrated.saveVersion, 2);
  assert.equal(migrated.equipamentosEquipados.robe, "manto_arcano");
  assert.equal(migrated.equipamentosEquipados.epico, undefined);
  assert.equal(migrated.upgradeNiveis[0], 5);
  assert.equal(migrated.stats.totalClicks, 300);
  assert.equal(migrated.questTiers.clicks, 1);
  assert.equal(migrated.rebirthCount, 1);

  // Round-trip Base64 export/import
  const code = exportSaveString(migrated);
  const reimported = importSaveString(code);
  assert.equal(reimported.mana, 50000);
  assert.equal(reimported.elementoSelecionado, "fogo");
  assert.equal(reimported.equipamentosEquipados.robe, "manto_arcano");
});

test("Progresso offline calcula corretamente até o limite de 8 horas", () => {
  const state = createInitialState();
  state.elementoSelecionado = "agua"; // +25% passiva
  state.upgradeNiveis[1] = 10; // +30 passiva base
  recalcularBaseDeUpgrades(state);
  const mps = calcularManaPorSegundo(state);
  assert.ok(mps > 30);

  const now = Date.now();
  state.lastSavedAt = now - 20 * 3600 * 1000; // 20h atrás -> deve limitar a 8h
  const offline = calcularProgressoOffline(state, now);
  assert.equal(offline.segundos, 8 * 3600);
  assert.equal(offline.manaGanha, Math.floor(mps * 8 * 3600 * 0.75));
});

test("Passivas elementais alteram clique, passiva, HP e sorte nas caixas", () => {
  const sBase = createInitialState();
  sBase.elementoSelecionado = "fogo";

  const sAr = createInitialState();
  sAr.elementoSelecionado = "ar";
  assert.ok(calcularManaPorClique(sAr) > calcularManaPorClique(sBase));

  const sTerra = createInitialState();
  sTerra.elementoSelecionado = "terra";
  const statsFogo = calcularStatsBatalhaMago(sBase);
  const statsTerra = calcularStatsBatalhaMago(sTerra);
  assert.ok(statsTerra.maxHp > statsFogo.maxHp);
  assert.ok(statsFogo.critChance > statsTerra.critChance);

  const sLuz = createInitialState();
  sLuz.elementoSelecionado = "luz";
  const chancesBase = calcularChancesCaixa(0, sBase);
  const chancesLuz = calcularChancesCaixa(0, sLuz);
  assert.ok(chancesLuz.mitico > chancesBase.mitico);
  const soma = Object.values(chancesLuz).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(soma - 100) < 0.01);
});

test("Loja calcula compra em lote x1/x10/Máx e conversão de Mana", () => {
  const state = createInitialState();
  state.elementoSelecionado = "ar";
  state.mana = 10000;
  state.buyAmount = 10;

  const custo10 = calcularCustoLote(UPGRADE_DEFS[0], 0, 10);
  assert.equal(comprarUpgrade(0, state), true);
  assert.equal(state.upgradeNiveis[0], 10);
  assert.equal(state.mana, 10000 - custo10);

  const maxInfo = calcularMaxCompravel(UPGRADE_DEFS[0], 10, state.mana);
  assert.ok(maxInfo.qtd > 0);

  state.mana = 1_500_000;
  const ganho = converterManaEmDiamantes("max", state);
  assert.equal(ganho, 30);
  assert.equal(state.diamantes, 30);
  assert.equal(state.mana, 0);
});

test("Inventário: equipar melhores, reciclar sobras e fusão protegida contra poderes temporários", () => {
  const state = createInitialState();
  state.elementoSelecionado = "fogo";
  state.inventario.push("coroa_rei", "chapeu_pontudo", "chapeu_pontudo");

  equiparMelhoresEquipamentos(state);
  assert.equal(state.equipamentosEquipados.hat, "coroa_rei");

  const diamAntes = state.diamantes;
  const valorUnico = reciclarEquipamento("chapeu_pontudo", state);
  assert.ok(valorUnico > 0);
  assert.equal(state.diamantes, diamAntes + valorUnico);

  const sobras = reciclarTodasSobras(state);
  assert.equal(sobras.qtd, 2); // chapeu_basico e o outro chapeu_pontudo
  assert.equal(state.inventario.includes("coroa_rei"), true);

  // Fusão não pode usar poder temporário
  state.poderesInventario = ["fogo_comum", "fogo_comum", "fogo_comum"];
  state.poderesTemporarios = ["fogo_comum"];
  const falha = fundirPoder("fogo_comum", state);
  assert.equal(falha.ok, false);

  // Com 3 permanentes desequipados, funde para fogo_incomum
  state.poderesTemporarios = [];
  const sucesso = fundirPoder("fogo_comum", state);
  assert.equal(sucesso.ok, true);
  assert.equal(sucesso.novoPoder.id, "fogo_incomum");
  assert.deepEqual(state.poderesInventario, ["fogo_incomum"]);

  equiparMelhoresPoderes(state);
  assert.equal(state.poderesEquipados[0], "fogo_incomum");
});

test("Combate tático: HP/defesa escalam, sinergia elemental +25% e escalonamento pós-chefe", () => {
  const state = createInitialState();
  state.elementoSelecionado = "fogo";
  state.level = 10;
  state.inventario.push("coroa_rei", "armadura_cosmica", "cetro_eternidade");
  equiparMelhoresEquipamentos(state);

  const stats = calcularStatsBatalhaMago(state);
  assert.ok(stats.maxHp > 5000);
  assert.ok(stats.defesa > 150);

  const danoRecebido = calcularDanoRecebido(620, state);
  assert.ok(danoRecebido < 300 && danoRecebido >= 1);

  const danoFogo = calcularDanoPoder(poderesDB.fogo_raro, state, false);
  const danoAgua = calcularDanoPoder(poderesDB.agua_raro, state, false);
  assert.ok(danoFogo > danoAgua);

  const andar2 = escalarMonstroPorAndar(100, 20, 2);
  assert.equal(andar2.hp, 230);
  assert.equal(andar2.dano, 38);
});

test("Prestígio, Renascer com troca de elemento, Loja de Prestígio e Quests progressivas", () => {
  const state = createInitialState();
  state.elementoSelecionado = "fogo";
  const custo = calcularCustoRenascer(state);
  state.mana = custo * 10;

  const essPrevistas = calcularEssenciasAoRenascer(state);
  assert.ok(essPrevistas >= 5);

  const res = executarRenascimento("luz", state);
  assert.ok(res);
  assert.equal(state.elementoSelecionado, "luz");
  assert.equal(state.multiplicadorPrestige, 3);
  assert.equal(state.rebirthCount, 1);
  assert.equal(state.essenciasPrestige, essPrevistas);
  assert.equal(state.poderesInventario.includes("luz_comum"), true);

  // Compra upgrade permanente de prestígio
  const comprou = comprarUpgradePrestige("maestria_mana", state);
  assert.equal(comprou, true);
  assert.equal(state.prestigeUpgrades.maestria_mana, 1);

  // Quests progressivas
  state.stats.totalClicks = 60;
  const qAntes = obterQuestsAtuais(state).find((q) => q.id === "clicks");
  assert.equal(qAntes.pronta, true);
  assert.equal(resgatarQuest("clicks", state), true);
  const qDepois = obterQuestsAtuais(state).find((q) => q.id === "clicks");
  assert.equal(qDepois.tier, 2);
  assert.ok(qDepois.objetivo > qAntes.objetivo);
});

test("Sorteio de caixa sempre retorna item válido", () => {
  const state = createInitialState();
  state.elementoSelecionado = "eletricidade";
  for (let i = 0; i < 30; i++) {
    const res = sortearItemCaixa(i % 3, state);
    assert.ok(res.item && res.item.id);
    assert.ok(ORDEM_RARIDADES.includes(res.raridade));
  }
});

test("Todos os DOM IDs usados em src/ existem no index.html e imagens existem em assets/", () => {
  const html = fs.readFileSync("index.html", "utf8");
  const idsInHtml = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));

  const missing = [];
  const walk = (dir) => {
    for (const f of fs.readdirSync(dir)) {
      const p = path.join(dir, f);
      if (fs.statSync(p).isDirectory()) walk(p);
      else if (p.endsWith(".js")) {
        const code = fs.readFileSync(p, "utf8");
        for (const m of code.matchAll(/getElementById\("([^"]+)"\)/g)) {
          if (!idsInHtml.has(m[1])) missing.push(`${p}: #${m[1]}`);
        }
      }
    }
  };
  walk("src");
  assert.deepEqual(missing, [], `IDs ausentes no index.html: ${missing.join(", ")}`);

  for (const m of html.matchAll(/<img[^>]+src="([^"]+)"/g)) {
    assert.equal(fs.existsSync(m[1]), true, `Imagem ausente: ${m[1]}`);
  }
});
