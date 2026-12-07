// Set this to the public URL of the Railway pairing API, without a trailing slash.
const API_BASE = "https://YOUR-RAILWAY-SERVICE.up.railway.app";

const statusText = document.getElementById("server-status");
const statusDetail = document.getElementById("status-detail");
const statusDot = document.getElementById("status-dot");
const pairButton = document.getElementById("pair-btn");
const phoneInput = document.getElementById("phone");
const codeArea = document.getElementById("code-area");
const pairCode = document.getElementById("pair-code");
const pairMessage = document.getElementById("pair-message");

async function checkServer() {
  if (API_BASE.includes("YOUR-RAILWAY-SERVICE")) {
    statusText.textContent = "Server not connected yet";
    statusDetail.textContent = "Add your Railway API address in app.js";
    return;
  }
  try {
    const response = await fetch(API_BASE + "/api/status");
    if (!response.ok) throw new Error("Status request failed");
    const data = await response.json();
    statusText.textContent = data.online ? "Server Online" : "Server Offline";
    statusDetail.textContent = Number.isFinite(data.connectedUsers)
      ? data.connectedUsers + " connected"
      : "Princess Bot pairing service";
    statusDot.classList.toggle("online", Boolean(data.online));
  } catch {
    statusText.textContent = "Server Offline";
    statusDetail.textContent = "Could not reach the pairing service";
    statusDot.classList.remove("online");
  }
}

pairButton.addEventListener("click", async () => {
  const number = phoneInput.value.replace(/\D/g, "");
  codeArea.hidden = false;
  pairCode.textContent = "";
  pairMessage.textContent = "";
  if (!number || number.length < 8) {
    pairMessage.textContent = "Please enter a valid WhatsApp number with country code.";
    return;
  }
  if (API_BASE.includes("YOUR-RAILWAY-SERVICE")) {
    pairMessage.textContent = "Pairing API is not connected yet. The Railway backend must be set up before codes can be requested.";
    return;
  }
  pairButton.disabled = true;
  pairButton.textContent = "Requesting…";
  try {
    const response = await fetch(API_BASE + "/api/pair", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ number })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Pairing request failed");
    pairCode.textContent = data.code || "Pending";
    pairMessage.textContent = data.message || "Open WhatsApp → Linked Devices → Link with phone number.";
  } catch (error) {
    pairMessage.textContent = error.message || "Unable to request a pairing code.";
  } finally {
    pairButton.disabled = false;
    pairButton.textContent = "Get Pairing Code";
  }
});

checkServer();
setInterval(checkServer, 15000);