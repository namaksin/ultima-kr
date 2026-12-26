/**
 * 멀티 슬롯 세이브/로드 매니저 (자동 1 + 수동 3 + JSON 백업/복원)
 */

const PREFIX = 'ultima1_kr_save_v1_';
export const SAVE_SLOTS = ['autosave', 'slot_1', 'slot_2', 'slot_3'];

export function saveToSlot(slotKey, stateSnapshot) {
  const payload = {
    schemaVersion: 1,
    slotKey,
    savedAt: new Date().toISOString(),
    summary: {
      name: stateSnapshot.hero.name,
      level: stateSnapshot.hero.level,
      raceId: stateSnapshot.hero.raceId,
      classId: stateSnapshot.hero.classId,
      mode: stateSnapshot.mode,
      location: stateSnapshot.locationLabel,
      gemsCount: Object.values(stateSnapshot.hero.gems).filter(Boolean).length,
      spaceKills: stateSnapshot.hero.spaceKills,
      turn: stateSnapshot.turn,
    },
    data: stateSnapshot,
  };
  try {
    localStorage.setItem(PREFIX + slotKey, JSON.stringify(payload));
    return { ok: true, payload };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

export function loadFromSlot(slotKey) {
  try {
    const raw = localStorage.getItem(PREFIX + slotKey);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function deleteSlot(slotKey) {
  try {
    localStorage.removeItem(PREFIX + slotKey);
    return true;
  } catch {
    return false;
  }
}

export function listSaveSlots() {
  return SAVE_SLOTS.map((slotKey) => {
    const entry = loadFromSlot(slotKey);
    return {
      slotKey,
      exists: Boolean(entry),
      savedAt: entry?.savedAt || null,
      summary: entry?.summary || null,
    };
  });
}

export function exportSaveJson(stateSnapshot) {
  const blob = new Blob(
    [JSON.stringify({ schemaVersion: 1, exportedAt: new Date().toISOString(), data: stateSnapshot }, null, 2)],
    { type: 'application/json' }
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ultima1-kr-${stateSnapshot.hero.name || 'hero'}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
