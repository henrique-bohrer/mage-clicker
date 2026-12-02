import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import puppeteer from "puppeteer";

const ROOT = process.cwd();
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = decodeURIComponent((req.url || "/").split("?")[0]);
      let filePath = path.join(ROOT, cleanUrl === "/" ? "index.html" : cleanUrl);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end("Not Found");
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}` });
    });
  });
}

async function run() {
  const { server, url } = await startStaticServer();
  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  const consoleErrors = [];
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    page.on("pageerror", (err) => consoleErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto(url, { waitUntil: "networkidle0" });

    // 1. Intro -> Seleção de Elemento
    await page.click("#start-intro-btn");
    await page.waitForSelector('.element-btn[data-element="fogo"]', { visible: true });
    await page.click('.element-btn[data-element="fogo"]');
    await page.waitForSelector("#game-screen:not(.hidden)");

    // 2. Cliques no Canvas (verifica ganho de Mana + Combo)
    const box = await page.locator("#gameCanvas").boundingBox();
    for (let i = 0; i < 6; i++) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    }
    const manaAfterClicks = await page.evaluate(() => window.__MAGE_CLICKER__.gameState.mana);
    assert.ok(manaAfterClicks >= 6, `Esperava mana >= 6, veio ${manaAfterClicks}`);

    // 3. Loja: compra upgrade x1
    await page.evaluate(() => {
      window.__MAGE_CLICKER__.gameState.mana = 500;
      window.__MAGE_CLICKER__.gameState.diamantes = 100;
    });
    await page.click('.icon-btn[data-target="loja"]');
    await page.waitForSelector("#upgrade-0:not([disabled])");
    await page.click("#upgrade-0");
    const up0 = await page.evaluate(() => window.__MAGE_CLICKER__.gameState.upgradeNiveis[0]);
    assert.equal(up0, 1, "Upgrade 0 deveria subir para nível 1");
    await page.click("#close-modal-btn");

    // 4. Caixas: abrir fecha o modal automaticamente e revela ao clicar no Canvas
    await page.click('.icon-btn[data-target="caixas"]');
    await page.waitForSelector("#caixas-container button");
    await page.click("#caixas-container button");
    const modalHiddenOnBox = await page.$eval("#modal-overlay", (el) =>
      el.classList.contains("hidden"),
    );
    assert.equal(modalHiddenOnBox, true, "Modal deve fechar ao abrir caixa para mostrar Canvas");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); // Pula animação
    await page.waitForSelector("#box-reveal-actions:not(.hidden)");
    await page.click("#box-close-reveal-btn");

    // 5. Aventura: fecha modal, mostra painel de batalha integrado e permite atacar e fugir
    await page.click('.icon-btn[data-target="aventuras"]');
    await page.waitForSelector(".adventure-card:not(.locked)");
    await page.click(".adventure-card:not(.locked)");
    await page.waitForSelector("#battle-panel:not(.hidden)");
    const modalHiddenOnBattle = await page.$eval("#modal-overlay", (el) =>
      el.classList.contains("hidden"),
    );
    assert.equal(modalHiddenOnBattle, true, "Modal deve fechar durante a batalha");

    await page.waitForSelector("#poderes-batalha-container button:not([disabled])");
    await page.click("#poderes-batalha-container button:not([disabled])");
    await new Promise((r) => setTimeout(r, 700));
    await page.click("#btn-leave-adventure");
    await page.waitForSelector("#main-sidebar:not(.hidden)");

    // 6. Configurações: exportar save
    await page.click("#config-btn");
    await page.waitForSelector("#config-modal:not(.hidden)");
    await page.click("#export-save-btn");
    const exportedCode = await page.$eval("#save-code-textarea", (el) => el.value);
    assert.ok(exportedCode.length > 20, "Código de save exportado deve ser preenchido");
    await page.click("#close-config-btn");

    // 7. Verifica layout Mobile (390x844) sem overflow horizontal
    await page.setViewport({ width: 390, height: 844 });
    await new Promise((r) => setTimeout(r, 200));
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2,
    );
    assert.equal(hasHorizontalOverflow, false, "Não deve haver overflow horizontal no Mobile");

    // 8. Verifica persistência após reload
    await page.reload({ waitUntil: "networkidle0" });
    await page.waitForSelector("#game-screen:not(.hidden)");
    const savedEl = await page.evaluate(
      () => window.__MAGE_CLICKER__.gameState.elementoSelecionado,
    );
    assert.equal(savedEl, "fogo", "Elemento salvo deve persistir após reload");

    assert.equal(
      consoleErrors.length,
      0,
      `Erros no console do navegador: ${consoleErrors.join(" | ")}`,
    );

    console.log("E2E OK: todos os fluxos Desktop e Mobile passaram sem erros!");
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error("E2E FALHOU:", err);
  process.exit(1);
});
