const API_BASE = '/api';

export async function fetchLeaderboard(query = '', limit = 25) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (query.trim()) {
    params.set('q', query.trim());
  }
  const res = await fetch(`${API_BASE}/leaderboard?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`Leaderboard request failed (${res.status})`);
  }
  return res.json();
}

export async function submitReap({ targetName, ritualId, offense, tiltLevel }) {
  const res = await fetch(`${API_BASE}/reaps`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      target_name: targetName,
      ritual_id: ritualId,
      offense: offense || '',
      tilt_level: tiltLevel,
    }),
  });
  if (!res.ok) {
    throw new Error(`Reap submit failed (${res.status})`);
  }
  return res.json();
}
