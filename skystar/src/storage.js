import { createSession, isSession } from './lesson.js';

const KEY_PREFIX = 'skystar.robot-teammates.v1.';
const OBSERVATION_LIMIT = 50;
const ENUMS = {
  engagement: new Set(['willing', 'reminded', 'reluctant', '']),
  speaking: new Set(['word', 'phrase', 'sentence', 'not-yet', '']),
  help: new Set(['none', 'replay', 'prompt', 'parent', '']),
  returnIntent: new Set(['yes', 'maybe', 'no', '']),
};

function profileKey(id) {
  if (id !== 'sky' && id !== 'star') throw new RangeError('未知档案：仅支持 sky 或 star');
  return `${KEY_PREFIX}${id}`;
}

function isRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function emptyProfile() {
  return { session: createSession(), observations: [] };
}

/** 不推测缺失日期；只接受可复核的 UTC ISO 时间，再统一为毫秒格式。 */
function normalizeTimestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const canonical = value.includes('.')
    ? value.replace(/\.(\d{1,3})Z$/, (_, fraction) => `.${fraction.padEnd(3, '0')}Z`)
    : value.replace(/Z$/, '.000Z');
  return date.toISOString() === canonical ? canonical : null;
}

function normalizeObservation(value) {
  try {
    if (!isRecord(value) || !Object.hasOwn(value, 'observedAt')) return null;
    const observedAt = normalizeTimestamp(value.observedAt);
    if (observedAt === null) return null;
    const result = { observedAt };
    for (const [field, allowed] of Object.entries(ENUMS)) {
      result[field] = Object.hasOwn(value, field) && allowed.has(value[field]) ? value[field] : '';
    }
    // HTML 等输入保留为纯文本数据；页面必须使用 textContent 显示。
    result.note = Object.hasOwn(value, 'note') && typeof value.note === 'string'
      ? Array.from(value.note).slice(0, 300).join('') : '';
    return result;
  } catch {
    return null;
  }
}

function normalizeProfile(value) {
  if (!isRecord(value) || !Object.hasOwn(value, 'session') || !isSession(value.session)) return null;
  const observations = Array.isArray(value.observations)
    ? value.observations.map(normalizeObservation).filter(Boolean).slice(-OBSERVATION_LIMIT) : [];
  return { session: { ...value.session, answers: [...value.session.answers] }, observations };
}

export function readProfile(storage, id) {
  const key = profileKey(id);
  try {
    const serialized = storage.getItem(key);
    if (typeof serialized !== 'string') return emptyProfile();
    return normalizeProfile(JSON.parse(serialized)) ?? emptyProfile();
  } catch {
    return emptyProfile();
  }
}

export function writeProfile(storage, id, data) {
  const key = profileKey(id);
  try {
    const profile = normalizeProfile(data);
    if (profile === null) return false;
    storage.setItem(key, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}

export function appendObservation(data, observation) {
  let profile;
  try {
    profile = normalizeProfile(data) ?? emptyProfile();
  } catch {
    profile = emptyProfile();
  }
  const normalized = normalizeObservation(observation);
  if (normalized === null) return profile;
  return { ...profile, observations: [...profile.observations, normalized].slice(-OBSERVATION_LIMIT) };
}

export function clearProfile(storage, id) {
  const key = profileKey(id);
  try {
    storage.removeItem(key);
    storage.removeItem(`${key}.intent`);
    return true;
  } catch {
    return false;
  }
}

function normalizeIntent(value) {
  try {
    if (!isRecord(value) || !['yes', 'maybe', 'no'].includes(value.choice)) return null;
    const observedAt = normalizeTimestamp(value.observedAt);
    return observedAt === null ? null : { choice: value.choice, observedAt };
  } catch { return null; }
}

/** Child preference is a replaceable setting, never an item in the parent's history quota. */
export function readIntent(storage, id) {
  const key = `${profileKey(id)}.intent`;
  try { return normalizeIntent(JSON.parse(storage.getItem(key))); }
  catch { return null; }
}

export function writeIntent(storage, id, value) {
  const key = `${profileKey(id)}.intent`;
  try {
    if (value === null) { storage.removeItem(key); return true; }
    const normalized = normalizeIntent(value);
    if (normalized === null) return false;
    storage.setItem(key, JSON.stringify(normalized));
    return true;
  } catch { return false; }
}
