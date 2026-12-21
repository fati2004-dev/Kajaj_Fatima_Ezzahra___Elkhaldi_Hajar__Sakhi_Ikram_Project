// Appel à l'API (via le proxy Vite /api -> backend). Gère les réponses non-JSON proprement.
export async function api(path, options = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, { headers: { "Content-Type": "application/json" }, ...options });
  } catch {
    throw new Error("API injoignable : le backend est-il démarré ?");
  }
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* réponse non-JSON (mauvais serveur, proxy en erreur...) */
  }
  if (!res.ok) throw new Error(data?.error?.message || `Erreur API (HTTP ${res.status})`);
  if (data === null && text) throw new Error("Réponse inattendue : ce n'est pas l'API Agent DevOps.");
  return data;
}
