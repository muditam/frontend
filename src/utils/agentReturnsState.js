export function readAgentReturnsUser() {
  try {
    const user = JSON.parse(sessionStorage.getItem('user') || 'null');
    if (user && !Array.isArray(user) && typeof user === 'object' &&
        typeof user.fullName === 'string' && user.fullName.trim()) return user;
  } catch { /* Invalid or inaccessible storage must not break rendering. */ }
  try { sessionStorage.removeItem('user'); } catch { /* Storage may be unavailable. */ }
  return null;
}

export function returnsProvenance(payload) {
  if (!payload) return { label: 'Source unavailable', color: 'default' };
  const rows = payload.data || [];
  const counts = payload.sourceCounts;
  const historical = Number(counts?.historicalLms || 0) > 0 || rows.some(row => row.shipmentStatusSource === 'historical_lms');
  const shiptrack = Number(counts?.shiptrack || 0) > 0 || rows.some(row => ['shiptrack', 'shiptrack_order'].includes(row.shipmentStatusSource));
  if (historical && shiptrack) return { label: 'Hybrid shipment data', color: 'warning' };
  if (historical || ['historical', 'historical_lms'].includes(payload.source)) return { label: 'Historical LMS data', color: 'warning' };
  if (payload.source === 'hybrid') return { label: 'Hybrid shipment data', color: 'warning' };
  if (shiptrack || payload.source === 'shiptrack') return { label: 'ShipTrack data', color: 'success' };
  return { label: 'Source unavailable', color: 'default' };
}
