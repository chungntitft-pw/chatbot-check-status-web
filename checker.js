// checker.js
import axios from "axios";

export async function checkSite(url) {
  const start = Date.now();
  try {
    const res = await axios.get(url, {
      timeout: 10000,
      maxRedirects: 5,
      validateStatus: null,
    });
    const timeMs = Date.now() - start;

    if (res.status !== 200) {
      return {
        url,
        status: res.status,
        statusText: res.statusText,
        timeMs,
      };
    }

    return null; // status 200 → skip log
  } catch (err) {
    const timeMs = Date.now() - start;
    return {
      url,
      status: null,
      error: err.message,
      timeMs,
    };
  }
}
