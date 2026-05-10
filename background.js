"use strict";

// ─────────────────────────────────────────────────────────────────────────────
// Configurações
// ─────────────────────────────────────────────────────────────────────────────

const CONFIG = {
  // Listas a serem baixadas. Você pode adicionar outras da https://filterlists.com
  filterLists: [
    {
      name: "EasyList",
      url: "https://easylist.to/easylist/easylist.txt"
    },
    {
      name: "EasyPrivacy",
      url: "https://easylist.to/easylist/easyprivacy.txt"
    },
    {
      name: "uBlock YouTube Ads",
      url: "https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/filters.txt"
    }
  ],
  // ID base para regras dinâmicas (evita conflito com as regras estáticas do rules.json)
  dynamicRuleIdStart: 1000,
  // Máximo de regras dinâmicas (limite do Chrome MV3 é ~30.000 no total)
  maxDynamicRules: 25000,
  // Intervalo de atualização das listas (em horas)
  updateIntervalHours: 24
};

// ─────────────────────────────────────────────────────────────────────────────
// Parser de regras EasyList → declarativeNetRequest
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Converte uma linha do formato ABP/EasyList para o formato declarativeNetRequest do MV3.
 * Suporta os padrões mais comuns usados nas listas.
 *
 * @param {string} line - Linha da EasyList
 * @param {number} id   - ID único da regra
 * @returns {object|null} Regra no formato declarativeNetRequest ou null se não suportada
 */
function parseEasyListLine(line, id) {
  // Ignora comentários, cabeçalhos e linhas vazias
  if (!line || line.startsWith("!") || line.startsWith("[")) return null;

  // Ignora regras cosméticas (##) — tratadas pelo content.js
  if (line.includes("##") || line.includes("#@#") || line.includes("#?#")) return null;

  // Ignora exceções ($@ / @@) por ora — muito complexas de mapear
  if (line.startsWith("@@")) return null;

  // Ignora opções não suportadas
  const unsupportedOptions = ["$popup", "$object", "rewrite=", "redirect=", "csp=", "webrtc"];
  if (unsupportedOptions.some(opt => line.includes(opt))) return null;

  let urlFilter = line;
  let resourceTypes = ["script", "image", "xmlhttprequest", "sub_frame", "stylesheet", "font", "media", "other"];
  let isThirdParty = null;
  let domainIncludes = [];
  let domainExcludes = [];

  // ── Processa opções ($...) ──────────────────────────────────────────────────
  const dollarIndex = line.indexOf("$");
  if (dollarIndex !== -1 && !line.startsWith("$")) {
    const filterPart = line.substring(0, dollarIndex);
    const optionsPart = line.substring(dollarIndex + 1);
    urlFilter = filterPart;

    const options = optionsPart.split(",");
    const mappedTypes = [];

    for (const opt of options) {
      const clean = opt.trim().replace(/^~/, "");

      if (opt === "third-party" || opt === "3p")  { isThirdParty = true; continue; }
      if (opt === "first-party" || opt === "1p")  { isThirdParty = false; continue; }
      if (opt.startsWith("domain=")) {
        const domains = opt.replace("domain=", "").split("|");
        domains.forEach(d => {
          if (d.startsWith("~")) domainExcludes.push(d.slice(1));
          else domainIncludes.push(d);
        });
        continue;
      }

      // Mapeamento de tipos de recurso
      const typeMap = {
        "script": "script",
        "image": "image",
        "stylesheet": "stylesheet",
        "object": "object",
        "xmlhttprequest": "xmlhttprequest",
        "subdocument": "sub_frame",
        "font": "font",
        "media": "media",
        "ping": "ping",
        "other": "other"
      };

      if (typeMap[clean]) mappedTypes.push(typeMap[clean]);
    }

    if (mappedTypes.length > 0) resourceTypes = mappedTypes;
  }

  // ── Converte a sintaxe de padrão ────────────────────────────────────────────

  // Remove âncoras de início/fim de domínio ||
  if (urlFilter.startsWith("||")) {
    urlFilter = urlFilter.substring(2);
  } else if (urlFilter.startsWith("|")) {
    urlFilter = urlFilter.substring(1);
  }

  if (urlFilter.endsWith("|")) {
    urlFilter = urlFilter.slice(0, -1);
  }

  // Substitui ^ pelo terminador de URL (declarativeNetRequest usa * para wildcards)
  urlFilter = urlFilter.replace(/\^/g, "*");

  // Limpa wildcards duplos
  urlFilter = urlFilter.replace(/\*{2,}/g, "*");

  // Ignora filtros muito curtos ou genéricos demais
  if (urlFilter.length < 5 || urlFilter === "*") return null;

  // ── Monta a regra ────────────────────────────────────────────────────────────

  const condition = {
    urlFilter: urlFilter,
    resourceTypes: resourceTypes
  };

  if (isThirdParty === true)  condition.domainType = "thirdParty";
  if (isThirdParty === false) condition.domainType = "firstParty";
  if (domainIncludes.length > 0) condition.initiatorDomains = domainIncludes;
  if (domainExcludes.length > 0) condition.excludedInitiatorDomains = domainExcludes;

  return {
    id,
    priority: 1,
    action: { type: "block" },
    condition
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Download e processamento das listas
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Baixa uma lista de filtros e retorna as linhas como array.
 */
async function fetchFilterList(url) {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const text = await response.text();
    return text.split("\n");
  } catch (err) {
    console.warn(`[FocusTube] Falha ao baixar lista: ${url}`, err);
    return [];
  }
}

/**
 * Converte todas as listas configuradas em regras declarativeNetRequest
 * e atualiza as regras dinâmicas da extensão.
 */
async function updateFilterRules() {
  console.log("[FocusTube] Atualizando regras EasyList...");

  let allRules = [];
  let currentId = CONFIG.dynamicRuleIdStart;

  for (const list of CONFIG.filterLists) {
    const lines = await fetchFilterList(list.url);
    let count = 0;

    for (const line of lines) {
      if (allRules.length >= CONFIG.maxDynamicRules) break;

      const rule = parseEasyListLine(line.trim(), currentId);
      if (rule) {
        allRules.push(rule);
        currentId++;
        count++;
      }
    }

    console.log(`[FocusTube] ${list.name}: ${count} regras carregadas`);
  }

  // Remove todas as regras dinâmicas anteriores
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const existingIds = existingRules.map(r => r.id);

  try {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: existingIds,
      addRules: allRules
    });

    // Salva o timestamp da última atualização
    await chrome.storage.local.set({
      lastUpdate: Date.now(),
      ruleCount: allRules.length
    });

    console.log(`[FocusTube] ✅ ${allRules.length} regras dinâmicas ativas.`);
  } catch (err) {
    console.error("[FocusTube] Erro ao atualizar regras dinâmicas:", err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Ciclo de vida da extensão
// ─────────────────────────────────────────────────────────────────────────────

// Executa na instalação ou atualização da extensão
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log("[FocusTube] Instalado/atualizado. Motivo:", details.reason);
  await updateFilterRules();

  // Agenda atualização automática a cada 24h
  chrome.alarms.create("updateEasyList", {
    periodInMinutes: CONFIG.updateIntervalHours * 60
  });
});

// Executa quando o alarm dispara
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "updateEasyList") {
    await updateFilterRules();
  }
});

// Permite que o popup solicite uma atualização manual
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === "forceUpdate") {
    updateFilterRules().then(() => sendResponse({ success: true }));
    return true; // mantém o canal aberto para resposta assíncrona
  }

  if (message.action === "getStatus") {
    chrome.storage.local.get(["lastUpdate", "ruleCount"], (data) => {
      sendResponse(data);
    });
    return true;
  }
});
