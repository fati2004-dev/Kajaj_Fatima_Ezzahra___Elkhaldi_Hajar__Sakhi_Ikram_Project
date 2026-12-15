// Toutes les requêtes vers le backend passent par ici (/api est redirigé vers FastAPI).
async function call(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `Erreur ${res.status}`);
  return data;
}

export const api = {
  health: () => call("/health"),
  runs: () => call("/runs"),
  stats: () => call("/stats"),
  incidents: () => call("/incidents"),
  audit: (limit = 50) => call(`/audit?limit=${limit}`),
  analyze: (payload) => call("/analyze", { method: "POST", body: JSON.stringify(payload) }),
  decide: (id, verb) => call(`/incidents/${id}/${verb}`, { method: "POST" }), // approve | reject
};
