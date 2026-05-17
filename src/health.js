export async function checkHealth(bridge, timeoutMs = 3000) {
  if (!bridge.healthPath) return { ok: true, skipped: true };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const url = `http://${bridge.host}:${bridge.port}${bridge.healthPath}`;

  try {
    const response = await fetch(url, { signal: controller.signal });
    return {
      ok: response.ok,
      status: response.status,
      url
    };
  } catch (error) {
    return {
      ok: false,
      error: error.name === "AbortError" ? "timeout" : error.message,
      url
    };
  } finally {
    clearTimeout(timeout);
  }
}
