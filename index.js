import fetch from "node-fetch";
import fs from "fs";

const TELEGRAM_TOKEN = "8474915668:AAEvR09LlvQfwpf9WMydHk1hNIy__EgUQP4";
const CHAT_ID = "1370435825";

// Danh sách site cần check
const SITES = [
  "https://elvesna.com",
  "https://lusicas.com",
  "https://emlina.com",
];

// Lưu trạng thái riêng cho từng site
let siteStates = {};
SITES.forEach((url) => {
  siteStates[url] = {
    isDown: false,
    downTime: null,
    lastReason: "",
  };
});

// File log CSV
const LOG_FILE = "site_status_log.csv";
// Ghi header nếu chưa có file
if (!fs.existsSync(LOG_FILE)) {
  fs.writeFileSync(LOG_FILE, "timestamp,url,status,responseTime,reason\n");
}

async function sendTelegram(msg) {
  try {
    await fetch(
      `https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage?chat_id=${CHAT_ID}&text=${encodeURIComponent(
        msg
      )}`
    );
    console.log(`[Telegram] Sent: ${msg}`);
  } catch (err) {
    console.error("[Telegram] Error sending message:", err.message);
  }
}

function logToFile(url, status, responseTime, reason = "") {
  const line = `${new Date().toISOString()},${url},${status},${responseTime},${reason}\n`;
  fs.appendFileSync(LOG_FILE, line);
}

async function checkSite(url) {
  const state = siteStates[url];
  const start = Date.now();

  try {
    const res = await fetch(url, { timeout: 5000 });
    const status = res.status;
    const responseTime = Date.now() - start;

    // Ghi log CSV
    logToFile(url, status, responseTime, status === 200 ? "" : `HTTP ${status}`);

    if (status !== 200) {
      if (!state.isDown) {
        state.isDown = true;
        state.downTime = Date.now();
        state.lastReason = `HTTP ${status}`;
        console.warn(`[DOWN] ${url} - ${state.lastReason}`);
        await sendTelegram(`⚠ Website DOWN! ${url} (${state.lastReason})`);
      }
    } else {
      if (state.isDown) {
        const duration = Math.round((Date.now() - state.downTime) / 1000);
        console.log(`[BACK] ${url} - Up again after ${duration}s`);
        await sendTelegram(
          `✅ Website is BACK! ${url} - Was down for ${duration}s. Reason: ${state.lastReason}`
        );
        state.isDown = false;
        state.downTime = null;
        state.lastReason = "";
      } else {
        if (responseTime > 3000) {
          console.warn(`[SLOW] ${url} - Response time ${responseTime}ms`);
        }
      }
    }
  } catch (e) {
    const responseTime = Date.now() - start;
    console.error(`[ERROR] ${url} - ${e.message}`);

    logToFile(url, "ERR", responseTime, "Unreachable / Timeout");

    if (!state.isDown) {
      state.isDown = true;
      state.downTime = Date.now();
      state.lastReason = "Unreachable / Timeout";
      console.warn(`[DOWN] ${url} - ${state.lastReason}`);
      await sendTelegram(`⚠ Website DOWN! ${url} (${state.lastReason})`);
    }
  }
}

// khi start
console.log("🚀 Website monitor started...");
sendTelegram(`🚀 Start checking websites:\n${SITES.join("\n")}`);

// check mỗi 10 giây cho từng site
SITES.forEach((url) => {
  setInterval(() => checkSite(url), 10000);
});

// khi tắt
process.on("SIGINT", async () => {
  console.log("\n🛑 Website monitor stopped (SIGINT).");
  await sendTelegram(`🛑 Stopped checking websites: ${SITES.join(", ")}`);
  process.exit(0);
});
