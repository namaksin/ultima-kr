/**
 * 멀티 슬롯 세이브/로드 매니저 (시리즈 편별 독립 네임스페이스 + JSON 백업/복원)
 */

export const SAVE_SLOTS = ['autosave', 'slot_1', 'slot_2', 'slot_3'];

function prefixFor(gameId = 'ultima1') {
  return `${gameId}_kr_save_v1_`;
}

export function saveToSlot(slotKey, stateSnapshot, gameId = 'ultima1') {
  const hero = stateSnapshot.hero;
  const gemsCount = hero.gems ? Object.values(hero.gems).filter(Boolean).length : 0;
  const payload = {
    schemaVersion: 1,
    gameId,
    slotKey,
    savedAt: new Date().toISOString(),
    summary: {
      name: hero.name,
      level: hero.level,
      raceId: hero.raceId,
      classId: hero.classId,
      mode: stateSnapshot.mode,
      location: stateSnapshot.locationLabel,
      gemsCount,
      spaceKills: hero.spaceKills || 0,
      hasRing: Boolean(hero.hasRing),
      hasEnilno: Boolean(hero.ownedWeapons?.includes('enilno')),
      turn: stateSnapshot.turn,
    },
    data: stateSnapshot,
  };
  try {
    localStorage.setItem(prefixFor(gameId) + slotKey, JSON.stringify(payload));
    return { ok: true, payload };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

export function loadFromSlot(slotKey, gameId = 'ultima1') {
  try {
    const raw = localStorage.getItem(prefixFor(gameId) + slotKey);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function deleteSlot(slotKey, gameId = 'ultima1') {
  try {
    localStorage.removeItem(prefixFor(gameId) + slotKey);
    return true;
  } catch {
    return false;
  }
}

export function listSaveSlots(gameId = 'ultima1') {
  return SAVE_SLOTS.map((slotKey) => {
    const entry = loadFromSlot(slotKey, gameId);
    return {
      slotKey,
      exists: Boolean(entry),
      savedAt: entry?.savedAt || null,
      summary: entry?.summary || null,
    };
  });
}

export function exportSaveJson(stateSnapshot, gameId = 'ultima1') {
  const blob = new Blob(
    [JSON.stringify({ schemaVersion: 1, gameId, exportedAt: new Date().toISOString(), data: stateSnapshot }, null, 2)],
    { type: 'application/json' }
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${gameId}-kr-${stateSnapshot.hero.name || 'hero'}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
