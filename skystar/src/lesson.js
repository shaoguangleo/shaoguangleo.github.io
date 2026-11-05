/** 本课只有受控选项与自报选择；这些状态不代表发音评分或实际掌握。 */
export const SKILLS = Object.freeze([
  Object.freeze({ id: 'run', word: 'run', sentence: 'I can run.', zh: '跑步', name: 'Dash' }),
  Object.freeze({ id: 'jump', word: 'jump', sentence: 'I can jump.', zh: '跳跃', name: 'Pip' }),
  Object.freeze({ id: 'swim', word: 'swim', sentence: 'I can swim.', zh: '游泳', name: 'Nori' }),
]);

export const LISTEN_ROUNDS = Object.freeze([
  Object.freeze({ target: 'jump', options: Object.freeze(['swim', 'run', 'jump']) }),
  Object.freeze({ target: 'run', options: Object.freeze(['jump', 'swim', 'run']) }),
  Object.freeze({ target: 'swim', options: Object.freeze(['run', 'swim', 'jump']) }),
]);

const SKILL_IDS = new Set(SKILLS.map(({ id }) => id));
const SPEECH_CHOICES = new Set(['said', 'listened', 'skipped']);
const STAGES = new Set(['story', 'listen', 'speak', 'mission', 'done']);
const FEEDBACK = new Set([null, 'retry', 'correct']);
const SESSION_FIELDS = [
  'version', 'stage', 'round', 'feedback', 'answers', 'mistakes', 'hints',
  'replays', 'skill', 'speech', 'missionAnswer', 'missionFeedback', 'completed',
];

export function createSession() {
  return {
    version: 1, stage: 'story', round: 0, feedback: null, answers: [],
    mistakes: 0, hints: 0, replays: 0, skill: 'jump', speech: null,
    missionAnswer: null, missionFeedback: null, completed: false,
  };
}

const isCount = (value) => Number.isSafeInteger(value) && value >= 0;
const increment = (value) => Math.min(Number.MAX_SAFE_INTEGER, value + 1);

/** 校验结构与阶段约束，防止损坏的本地数据跳过尚未完成的步骤。 */
export function isSession(value) {
  try {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return false;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== SESSION_FIELDS.length || !SESSION_FIELDS.every((key) => Object.hasOwn(value, key))) return false;
    if (!SESSION_FIELDS.every((key) => Object.hasOwn(Object.getOwnPropertyDescriptor(value, key), 'value'))) return false;
    if (value.version !== 1 || !STAGES.has(value.stage)) return false;
    if (!Number.isInteger(value.round) || value.round < 0 || value.round > 2) return false;
    if (!FEEDBACK.has(value.feedback) || !FEEDBACK.has(value.missionFeedback)) return false;
    if (!Array.isArray(value.answers) || value.answers.length > 3) return false;
    for (let index = 0; index < value.answers.length; index += 1) {
      if (!Object.hasOwn(value.answers, index) || value.answers[index] !== LISTEN_ROUNDS[index].target) return false;
    }
    if (![value.mistakes, value.hints, value.replays].every(isCount)) return false;
    if (!SKILL_IDS.has(value.skill) || !(value.speech === null || SPEECH_CHOICES.has(value.speech))) return false;
    if (!(value.missionAnswer === null || value.missionAnswer === 'swim')) return false;
    if (typeof value.completed !== 'boolean' || value.completed !== (value.stage === 'done')) return false;
    if ((value.feedback === 'retry' || value.missionFeedback === 'retry') && value.mistakes === 0) return false;

    if (value.stage === 'story' || value.stage === 'listen') {
      if (value.skill !== 'jump' || value.speech !== null || value.missionAnswer !== null || value.missionFeedback !== null) return false;
      if (value.stage === 'story') {
        return value.round === 0 && value.feedback === null && value.answers.length === 0;
      }
      return value.answers.length === value.round + (value.feedback === 'correct' ? 1 : 0);
    }

    if (value.round !== 2 || value.answers.length !== 3 || value.feedback !== null) return false;
    if (value.stage === 'speak') return value.missionAnswer === null && value.missionFeedback === null;
    if (!SPEECH_CHOICES.has(value.speech)) return false;
    if (value.stage === 'done') return value.missionAnswer === 'swim' && value.missionFeedback === 'correct';
    return value.missionFeedback === 'correct' ? value.missionAnswer === 'swim' : value.missionAnswer === null;
  } catch {
    // 也拒绝抛异常的 getter、Proxy 等非 JSON 输入，保证状态入口可恢复。
    return false;
  }
}

/** 下一步必须来自显式操作；答对后的重复 answer 不会偷偷推进。 */
export function advance(session) {
  if (!isSession(session)) return createSession();
  if (session.stage === 'story') return { ...session, stage: 'listen' };
  if (session.stage === 'listen' && session.feedback === 'correct') {
    return session.round < 2
      ? { ...session, round: session.round + 1, feedback: null }
      : { ...session, stage: 'speak', feedback: null };
  }
  if (session.stage === 'speak' && session.speech !== null) return { ...session, stage: 'mission' };
  if (session.stage === 'mission' && session.missionFeedback === 'correct') {
    return { ...session, stage: 'done', completed: true };
  }
  return session;
}

export function answer(session, skill) {
  if (!isSession(session)) return createSession();
  if (!SKILL_IDS.has(skill)) return session;
  if (session.stage === 'listen' && session.feedback !== 'correct') {
    return skill === LISTEN_ROUNDS[session.round].target
      ? { ...session, feedback: 'correct', answers: [...session.answers, skill] }
      : { ...session, feedback: 'retry', mistakes: increment(session.mistakes) };
  }
  if (session.stage === 'mission' && session.missionFeedback !== 'correct') {
    return skill === 'swim'
      ? { ...session, missionAnswer: 'swim', missionFeedback: 'correct' }
      : { ...session, missionFeedback: 'retry', mistakes: increment(session.mistakes) };
  }
  return session;
}

export function chooseSkill(session, skill) {
  if (!isSession(session)) return createSession();
  if (session.stage !== 'speak' || !SKILL_IDS.has(skill) || session.skill === skill) return session;
  return { ...session, skill, speech: null };
}

export function recordSpeech(session, choice) {
  if (!isSession(session)) return createSession();
  if (session.stage !== 'speak' || !SPEECH_CHOICES.has(choice) || session.speech === choice) return session;
  return { ...session, speech: choice };
}

export function addHint(session) {
  if (!isSession(session)) return createSession();
  if (session.stage === 'done' || session.hints === Number.MAX_SAFE_INTEGER) return session;
  return { ...session, hints: increment(session.hints) };
}

export function recordReplay(session) {
  if (!isSession(session)) return createSession();
  if (session.stage === 'done' || session.replays === Number.MAX_SAFE_INTEGER) return session;
  return { ...session, replays: increment(session.replays) };
}
