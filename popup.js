"use strict";

const ruleCountEl = document.getElementById("ruleCount");
const lastUpdateEl = document.getElementById("lastUpdate");
const updateBtn = document.getElementById("updateBtn");

// Busca status atual do background
chrome.runtime.sendMessage({ action: "getStatus" }, (data) => {
  if (data) {
    ruleCountEl.textContent = data.ruleCount?.toLocaleString("pt-BR") ?? "—";
    if (data.lastUpdate) {
      const date = new Date(data.lastUpdate);
      lastUpdateEl.textContent = date.toLocaleDateString("pt-BR", {
        day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"
      });
    }
  }
});

// Botão de atualização manual
updateBtn.addEventListener("click", () => {
  updateBtn.disabled = true;
  updateBtn.textContent = "Atualizando...";

  chrome.runtime.sendMessage({ action: "forceUpdate" }, () => {
    updateBtn.textContent = "✅ Concluído!";
    setTimeout(() => {
      updateBtn.disabled = false;
      updateBtn.textContent = "↻ Atualizar Listas Agora";
    }, 2000);

    // Atualiza os números na UI
    chrome.runtime.sendMessage({ action: "getStatus" }, (data) => {
      if (data) {
        ruleCountEl.textContent = data.ruleCount?.toLocaleString("pt-BR") ?? "—";
        const date = new Date(data.lastUpdate);
        lastUpdateEl.textContent = date.toLocaleDateString("pt-BR", {
          day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"
        });
      }
    });
  });
});
