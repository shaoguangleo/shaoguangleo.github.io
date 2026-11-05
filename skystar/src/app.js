import { SKILLS, LISTEN_ROUNDS, createSession, advance, answer, chooseSkill,
  recordSpeech, addHint, recordReplay } from './lesson.js';
import { readProfile, writeProfile, appendObservation, clearProfile, readIntent, writeIntent } from './storage.js';

const main = document.querySelector('#main');
const dialog = document.querySelector('#parent-dialog');
const storage = (() => { try { return window.localStorage; } catch { return null; } })();
const cache = new Map();
const intentCache = new Map();
const STAGES = ['story', 'listen', 'speak', 'mission', 'done'];
const STAGE_LABELS = ['认识队友', '听音找伙伴', '说说你的本领', '小队出发'];
const SPEECH_LABELS = { said: '我试着说了', listened: '这次选择先听', skipped: '这次先跳过' };
const AUDIO_TEXT = {
  run: 'I can run.', jump: 'I can jump.', swim: 'I can swim.',
  hello: 'Hello, explorer! I am Pip. Let us find a team!',
  mission: 'A river! We need a teammate who can swim.',
  'your-turn': 'Your turn! What can you do?',
  'can-you-jump': 'Can you jump? Yes, I can!', great: 'Thank you! Let us go, team!',
};
const OBSERVATION_LABELS = {
  engagement: { willing: '自愿开始', reminded: '提醒后开始', reluctant: '暂时不愿意' },
  speaking: { word: '说了词', phrase: '说了短语', sentence: '说了句子', 'not-yet': '暂未开口' },
  help: { none: '没有提示', replay: '重听', prompt: '图片／台词提示', parent: '家长帮助' },
  returnIntent: { yes: '还想再来', maybe: '想一想', no: '先休息' },
};
let selectedProfile = null;
let profileId = null;
let parentProfileId = 'sky';
let hintVisible = false;
let lastWrong = null;
let activeAudio = null;
let audioGeneration = 0;
let muted = false;
let slow = false;
let statusTimer;
let doneChoice = null;

const nameOf = (id) => id === 'star' ? 'Star' : 'Sky';
const skillOf = (id) => SKILLS.find((skill) => skill.id === id) ?? SKILLS[1];
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

function getProfile(id) {
  if (!cache.has(id)) cache.set(id, readProfile(storage, id));
  return cache.get(id);
}

function getIntent(id) {
  if (!intentCache.has(id)) intentCache.set(id, readIntent(storage, id));
  return intentCache.get(id);
}

function saveIntent(id, value) {
  intentCache.set(id, value);
  if (!writeIntent(storage, id, value)) document.querySelector('#storage-warning').hidden = false;
}

function saveProfile(id, data) {
  cache.set(id, data);
  const saved = writeProfile(storage, id, data);
  if (!saved) document.querySelector('#storage-warning').hidden = false;
  return saved;
}

function setSession(next, shouldRender = true) {
  if (!profileId) return;
  const data = getProfile(profileId);
  if (next.stage !== data.session.stage || next.round !== data.session.round) {
    hintVisible = false;
    lastWrong = null;
    stopAudio();
  }
  saveProfile(profileId, { ...data, session: next });
  if (shouldRender) render();
}

function showAudioStatus(message, persistent = false) {
  clearTimeout(statusTimer);
  const status = document.querySelector('#audio-status');
  status.textContent = message;
  status.hidden = !message;
  if (message && !persistent) statusTimer = setTimeout(() => { status.hidden = true; }, 4000);
}

function stopAudio() {
  audioGeneration += 1;
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.onended = null;
    activeAudio.onerror = null;
    activeAudio = null;
  }
  document.querySelectorAll('.is-playing').forEach((node) => node.classList.remove('is-playing'));
  showAudioStatus('');
}

/** Every clip starts from a user gesture. A rejected play never blocks the lesson. */
async function playClip(id, count = true) {
  if (!Object.hasOwn(AUDIO_TEXT, id)) return false;
  stopAudio();
  if (profileId && count) setSession(recordReplay(getProfile(profileId).session), false);
  if (muted) {
    revealAudioFallback(id);
    showAudioStatus('声音已关闭。可以看台词，或点击右上角打开声音。');
    return false;
  }
  const generation = audioGeneration;
  const audio = new Audio(new URL(`../assets/audio/${id}.wav`, import.meta.url).href);
  activeAudio = audio;
  audio.playbackRate = slow ? 0.8 : 1;
  const finish = () => {
    if (generation !== audioGeneration) return;
    document.querySelectorAll('.is-playing').forEach((node) => node.classList.remove('is-playing'));
    activeAudio = null;
    showAudioStatus('');
  };
  const failed = () => {
    if (generation !== audioGeneration) return;
    finish();
    revealAudioFallback(id);
    showAudioStatus(`这段声音暂时未能播放，可以重试。台词：${AUDIO_TEXT[id]}`);
  };
  audio.onended = finish;
  audio.onerror = failed;
  try {
    await audio.play();
    if (generation !== audioGeneration) return false;
    document.querySelectorAll(`[data-pose="${id}"]`).forEach((node) => node.classList.add('is-playing'));
    showAudioStatus(`♫ ${AUDIO_TEXT[id]}`, true);
    return true;
  } catch {
    failed();
    return false;
  }
}

function revealAudioFallback(id) {
  if (profileId && ['listen', 'mission'].includes(getProfile(profileId).session.stage)) {
    if (!hintVisible) {
      hintVisible = true;
      setSession(addHint(getProfile(profileId).session));
    }
  }
  // Story and speaking screens already include the target sentence.
  const caption = document.querySelector('[data-audio-caption]');
  if (caption && !['run', 'jump', 'swim'].includes(id)) caption.textContent = AUDIO_TEXT[id];
}

function robotCard(id, { mode = 'demo', correct = false, disabled = false } = {}) {
  const skill = skillOf(id);
  const action = mode === 'demo' ? `data-play="${id}"` : `data-answer="${id}"`;
  const trait = { run: '风一样的跑步手', jump: '弹簧腿小能手', swim: '水中的探险家' }[id];
  return `<button type="button" class="robot-card ${id} ${correct ? 'correct' : ''} ${lastWrong === id ? 'retry' : ''}" ${action} data-pose="${id}" ${disabled ? 'disabled' : ''} aria-label="${mode === 'demo' ? '听听' : '选择'} ${skill.name}，${skill.zh}机器人">
    ${correct ? '<span class="answer-dot" aria-hidden="true">✓</span>' : ''}
    <img class="robot" src="./assets/${id}.svg" alt="" width="195" height="195">
    <span class="robot-name">${skill.name}</span><span class="robot-trait">${trait}</span>
    ${mode === 'demo' ? `<span class="robot-sentence"><span class="play-small" aria-hidden="true">▶</span>${skill.sentence}</span>` : ''}
  </button>`;
}

function topbar(session) {
  const position = STAGES.indexOf(session.stage);
  return `<div class="lesson-topbar"><button type="button" class="back-button" data-home>← 暂停 / 换人</button>
    <nav class="progress-nav" aria-label="课程进度">${STAGE_LABELS.map((label, index) => `${index ? '<span class="progress-connector" aria-hidden="true"></span>' : ''}<span class="progress-item ${position === index ? 'active' : ''} ${position > index ? 'finished' : ''}" ${position === index ? 'aria-current="step"' : ''}><i aria-hidden="true">${position > index ? '✓' : index + 1}</i><span>${label}</span></span>`).join('')}</nav>
    <span class="current-user"><span class="user-dot ${profileId}" aria-hidden="true">${profileId === 'star' ? '★' : '☁'}</span>${nameOf(profileId)}</span></div>`;
}

function heading(label, title, subtitle) {
  return `<div class="lesson-heading"><span class="eyebrow">${label}</span><h1>${title}</h1><p>${subtitle}</p></div>`;
}

function feedback(kind, title, text) {
  return `<div class="feedback ${kind}" role="status"><b aria-hidden="true">${kind === 'retry' ? '↺' : kind === 'neutral' ? '✦' : '✓'}</b><p><strong>${title}</strong> ${text}</p></div>`;
}

function homeScreen() {
  return `<div class="home-layout fade-in"><section class="home-intro">
    <span class="pill"><span class="dot"></span> 机器人选队友 · 英语小探险</span>
    <h1><span class="english-title" lang="en">Hey, explorer.</span>小队就差<mark>你</mark>啦！</h1>
    <p class="home-description">三个机器人，三种超能力。<br>帮 Pip 找到队友，也告诉它：你有什么本领？</p>
    <div class="hero-art" aria-label="紫色弹簧机器人 Pip 和两位机器人伙伴"><div class="hero-orbit"></div>
      <span class="speech-bubble" lang="en">I can <em>jump!</em></span><span class="floating-note">你的声音，也是一种超能力 ✦</span>
      <img class="mini-bot run" src="./assets/run.svg" alt="跑步机器人 Dash" width="120" height="140">
      <img class="hero-bot" src="./assets/jump.svg" alt="跳跃机器人 Pip" width="260" height="280">
      <img class="mini-bot swim" src="./assets/swim.svg" alt="游泳机器人 Nori" width="120" height="140">
      <span class="spark one" aria-hidden="true">✧</span><span class="spark two" aria-hidden="true">✦</span><span class="spark three" aria-hidden="true">✶</span>
    </div></section>
    <section class="start-card" aria-labelledby="choose-profile"><span class="eyebrow">YOUR ADVENTURE STARTS HERE</span><h2 id="choose-profile">今天，谁来当队长？</h2><p class="subtle">选自己的探险卡，各自慢慢来。</p>
      <div class="profile-grid">${['sky', 'star'].map((id) => {
        const session = getProfile(id).session;
        const label = session.completed ? '已完成 · 查看本次探险' : session.stage !== 'story' ? '有一段未完的探险' : '准备好就出发';
        return `<button type="button" class="profile-option ${selectedProfile === id ? 'active' : ''}" data-profile="${id}" aria-pressed="${selectedProfile === id}">${selectedProfile === id ? '<span class="tick" aria-hidden="true">✓</span>' : ''}<span class="avatar ${id}" aria-hidden="true">${id === 'sky' ? '☁' : '★'}</span><strong>${nameOf(id)}</strong><small>${label}</small></button>`;
      }).join('')}</div>
      <button type="button" id="start-lesson" class="primary-button wide" ${selectedProfile ? '' : 'disabled'}>${selectedProfile && getProfile(selectedProfile).session.completed ? '查看我的探险' : selectedProfile && getProfile(selectedProfile).session.stage !== 'story' ? '继续我的探险' : '和 Pip 一起出发'} <span aria-hidden="true">→</span></button>
      <p class="time-note">一次小探险 · 可以慢慢来，随时休息</p>
      <div class="little-plan"><span><b aria-hidden="true">♫</b> 听一听</span><span><b aria-hidden="true">☝</b> 选一选</span><span><b aria-hidden="true">◌</b> 试着说</span></div>
    </section></div>`;
}

function storyScreen() {
  return `${heading('01 / MEET THE TEAM', '每个队友，都有超能力。', '点一点机器人，听听它的本领。可以多听几次。')}
    <section class="scene-container"><div class="story-context"><span class="context-icon" aria-hidden="true">⚑</span><p><strong>Pip 要带小队去探险。</strong> 前面有小路、石头和一条小河。<br>它想请你当队长，帮忙认识这些新朋友。</p></div>
      <div class="robot-grid">${SKILLS.map(({ id }) => robotCard(id)).join('')}</div>
      <p class="guide-note"><button type="button" class="sample-button" data-play="hello">▶ 听听 Pip 的邀请</button> <span data-audio-caption></span></p></section>
    <div class="stage-bottom"><p>先看动作、听声音，不用急着记单词。</p><button type="button" class="primary-button" data-next>认识了，听听看 <span aria-hidden="true">→</span></button></div>`;
}

function listenScreen(session) {
  const round = LISTEN_ROUNDS[session.round];
  const target = skillOf(round.target);
  const correct = session.feedback === 'correct';
  return `${heading(`02 / SOUND DETECTIVE · ${session.round + 1} OF 3`, '听一听，谁在说话？', '点播放，再选出那位队友。不确定就再听一次。')}
    <div class="audio-prompt"><button type="button" class="play-button" data-play="${round.target}" aria-label="播放这一题的声音">▶</button><div><strong>一条来自队友的声音线索</strong><small>线索 ${session.round + 1} / 3 · 点击左边播放</small></div><button type="button" class="hint-button" data-hint>需要一点提示</button></div>
    ${hintVisible ? `<p class="caption-hint">${target.sentence} <small>（${target.name} 会${target.zh}。）</small></p>` : ''}
    <div class="robot-grid listen-grid">${round.options.map((id) => robotCard(id, { mode: 'answer', correct: correct && id === round.target, disabled: correct })).join('')}</div>
    ${correct ? feedback('', '找到啦！', `${target.name} 说的是 “${target.sentence}”`) : session.feedback === 'retry' ? feedback('retry', '再听听看。', '留意它的动作，你可以重听，也可以要一点提示。') : ''}
    <div class="stage-bottom"><p>${correct ? '选对了就继续下一条线索。' : '没有倒计时，也不用和别人比快。'}</p><button type="button" class="primary-button" data-next ${correct ? '' : 'disabled'}>${session.round === 2 ? '轮到我介绍本领' : '下一条线索'} <span aria-hidden="true">→</span></button></div>`;
}

function speakScreen(session) {
  const skill = skillOf(session.skill);
  const response = { said: 'Pip 收到！准备好就一起去河边吧。', listened: '先听一听也可以，准备好就继续。', skipped: '没关系，这次先一起看故事。' }[session.speech];
  return `${heading('03 / YOUR SUPERPOWER', '这次，说说你的本领。', '选一个动作，试着对 Pip 或身边的家长说。不用按住按钮。')}
    <div class="speaking-layout"><section class="talent-card" data-pose="${skill.id}"><img class="robot" src="./assets/${skill.id}.svg" alt="${skill.name}，${skill.zh}机器人" width="235" height="225"><p class="big-sentence" lang="en">I can <em>${skill.word}</em>.</p><div class="skill-options">${SKILLS.map((item) => `<button type="button" class="skill-chip ${session.skill === item.id ? 'active' : ''}" data-skill="${item.id}" aria-pressed="${session.skill === item.id}">${item.word}<span>${item.zh}</span></button>`).join('')}</div></section>
      <section class="talk-panel"><span class="eyebrow">PIP IS LISTENING</span><h2>你的声音，<br>也能加入小队。</h2><button type="button" class="sample-button" data-play="${skill.id}">▶ 听一句示范</button><p>只说 <strong>${skill.word}</strong> 也可以。<br>今天想先听一听，也由你决定。</p><div class="speech-choices">
        <button type="button" class="speech-choice ${session.speech === 'said' ? 'active' : ''}" data-speech="said" aria-pressed="${session.speech === 'said'}"><span aria-hidden="true">✦</span>我试着说了！</button>
        <button type="button" class="speech-choice ${session.speech === 'listened' ? 'active' : ''}" data-speech="listened" aria-pressed="${session.speech === 'listened'}"><span aria-hidden="true">♫</span>我想先听听</button>
        <button type="button" class="speech-choice ${session.speech === 'skipped' ? 'active' : ''}" data-speech="skipped" aria-pressed="${session.speech === 'skipped'}"><span aria-hidden="true">☁</span>这次先跳过</button></div><p class="tiny-guidance">你可以慢慢说，不用和示范一模一样。</p></section></div>
      ${response ? feedback('neutral', '', response) : ''}
    <div class="stage-bottom"><p><button type="button" class="quiet-button" data-play="can-you-jump">♫ 还想听一轮小对话？</button></p><button type="button" class="primary-button" data-next ${session.speech ? '' : 'disabled'}>带小队出发 <span aria-hidden="true">→</span></button></div>`;
}

function riverScene(crossed) {
  return `<div class="river-scene ${crossed ? 'crossed' : ''}" aria-label="小队来到一条小河前"><svg viewBox="0 0 850 195" preserveAspectRatio="none" aria-hidden="true"><rect width="850" height="195" fill="#e4eeef"/><circle cx="720" cy="38" r="22" fill="#f9e7a1"/><path d="M0 90Q100 20 230 95T500 80T850 90V195H0Z" fill="#c6dcce"/><path d="M0 132Q110 65 260 132T580 117T850 120V195H0Z" fill="#accab7"/><path d="M380 -10C180 65 540 100 350 205H580C750 100 380 60 600 -10Z" fill="#9ccbdc"/><path d="M450 17l30 0m-91 39l25 0m36 36l30 0m50 41l34 0m-88 31l22 0" fill="none" stroke="#def2f5" stroke-width="3" stroke-linecap="round"/><path d="M80 163C220 110 250 130 335 144" fill="none" stroke="#f6eed7" stroke-width="5" stroke-dasharray="9 9"/><path d="M635 144l70-22" fill="none" stroke="#f6eed7" stroke-width="5" stroke-dasharray="9 9"/></svg><span class="river-caption">RIVER CROSSING · 小河任务</span><img class="river-robot" src="./assets/${crossed ? 'swim' : 'jump'}.svg" alt="${crossed ? 'Nori 带着小队过河' : 'Pip 正在等你选队友'}" width="135" height="145"><span class="river-flag" aria-hidden="true">⚑</span></div>`;
}

function missionScreen(session) {
  const correct = session.missionFeedback === 'correct';
  return `${heading('04 / LET’S GO, TEAM!', '前面有小河，谁来帮忙？', '小队要把地图送到对岸。选一位会游泳的队友。')}
    ${riverScene(correct)}<div class="audio-prompt"><button type="button" class="play-button" data-play="mission" aria-label="听小河任务">▶</button><div><strong>听听这次的任务</strong><small>换个场景，再试一次</small></div><button type="button" class="hint-button" data-hint>需要一点提示</button></div>
    ${hintVisible ? '<p class="caption-hint">swim 是游泳。谁说过 “I can swim.”？</p>' : ''}
    <div class="robot-grid listen-grid mission-grid">${['jump', 'swim', 'run'].map((id) => robotCard(id, { mode: 'answer', correct: correct && id === 'swim', disabled: correct })).join('')}</div>
    ${correct ? feedback('', 'Nori 加入小队！', '它会游泳，可以把地图送到对岸。') : session.missionFeedback === 'retry' ? feedback('retry', '这个本领在别处能帮忙。', '想想谁能在水里行动，也可以听听提示。') : ''}
    <div class="stage-bottom"><p>${correct ? '这次探险，大家都找到了自己的位置。' : '每个队友都有用，这一关需要水中的本领。'}</p><button type="button" class="primary-button" data-next ${correct ? '' : 'disabled'}>小队集合！ <span aria-hidden="true">✦</span></button></div>`;
}

function doneScreen(session) {
  return `<section class="completion fade-in"><div class="team-badge"><img src="./assets/jump.svg" alt="Pip 的小队徽章" width="95" height="106"></div><span class="eyebrow">MISSION COMPLETE</span><h1>${nameOf(profileId)} 的小队，出发！</h1><p>谢谢你帮 Pip 找到了伙伴。<br>今天的小探险到这里，休息一下吧。</p>
    <div class="achievement-row"><div class="achievement"><i aria-hidden="true">♫</i><b>找到三位队友</b>完成了三条声音线索</div><div class="achievement"><i aria-hidden="true">✦</i><b>${SPEECH_LABELS[session.speech]}</b>这是你为本次做的选择</div><div class="achievement"><i aria-hidden="true">⚑</i><b>帮小队过了河</b>在新场景选择游泳本领</div></div>
    <div class="return-question"><h2>下次，还想和 Pip 探险吗？</h2><div class="return-options">${[['yes', '✦ 想再来！'], ['maybe', '◌ 我想一想'], ['no', '☁ 先休息']].map(([value, text]) => `<button type="button" data-intent="${value}" class="${doneChoice === value ? 'active' : ''}" aria-pressed="${doneChoice === value}">${text}</button>`).join('')}</div>${doneChoice ? '<p class="subtle" role="status">收到你的想法啦，每一种选择都可以。</p>' : ''}</div>
    <div class="completion-actions"><button type="button" class="primary-button" data-home>回到探险卡 <span aria-hidden="true">→</span></button><button type="button" class="secondary-button" data-parent>请家长记一记</button></div></section>`;
}

function render({ focus = false } = {}) {
  if (!profileId) main.innerHTML = homeScreen();
  else {
    const session = getProfile(profileId).session;
    const content = { story: storyScreen, listen: listenScreen, speak: speakScreen, mission: missionScreen, done: doneScreen }[session.stage];
    main.innerHTML = `${topbar(session)}<div class="stage-content fade-in">${content(session)}</div>`;
  }
  if (focus) main.focus({ preventScroll: true });
}

function goHome() {
  selectedProfile = profileId ?? selectedProfile;
  profileId = null;
  hintVisible = false;
  lastWrong = null;
  stopAudio();
  render({ focus: true });
  window.scrollTo({ top: 0, behavior: 'instant' });
}

main.addEventListener('click', async (event) => {
  const button = event.target.closest('button');
  if (!button || button.disabled) return;
  if (button.hasAttribute('data-profile')) {
    selectedProfile = button.dataset.profile;
    render();
    main.querySelector(`[data-profile="${selectedProfile}"]`).focus();
  } else if (button.id === 'start-lesson' && selectedProfile) {
    profileId = selectedProfile;
    doneChoice = getProfile(profileId).session.completed ? getIntent(profileId)?.choice ?? null : null;
    hintVisible = false;
    render({ focus: true });
  } else if (button.hasAttribute('data-home')) goHome();
  else if (button.hasAttribute('data-play')) await playClip(button.dataset.play);
  else if (button.hasAttribute('data-hint') && profileId) {
    if (!hintVisible) { hintVisible = true; setSession(addHint(getProfile(profileId).session)); }
  } else if (button.hasAttribute('data-next') && profileId) {
    const before = getProfile(profileId).session;
    const next = advance(before);
    setSession(next);
    main.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (next.stage === 'done' && before.stage !== 'done') await playClip('great', false);
  } else if (button.hasAttribute('data-answer') && profileId) {
    const before = getProfile(profileId).session;
    const next = answer(before, button.dataset.answer);
    lastWrong = next.mistakes > before.mistakes ? button.dataset.answer : null;
    stopAudio();
    setSession(next);
    const nextButton = main.querySelector('[data-next]:not(:disabled)');
    if (nextButton) nextButton.focus({ preventScroll: true });
    else main.querySelector(`[data-answer="${button.dataset.answer}"]`)?.focus({ preventScroll: true });
  } else if (button.hasAttribute('data-skill') && profileId) {
    stopAudio();
    setSession(chooseSkill(getProfile(profileId).session, button.dataset.skill));
    main.querySelector(`[data-skill="${button.dataset.skill}"]`)?.focus({ preventScroll: true });
  } else if (button.hasAttribute('data-speech') && profileId) {
    const choice = button.dataset.speech;
    setSession(recordSpeech(getProfile(profileId).session, choice));
    main.querySelector(`[data-speech="${choice}"]`)?.focus({ preventScroll: true });
    if (choice === 'listened') await playClip(getProfile(profileId).session.skill);
  } else if (button.hasAttribute('data-intent') && profileId) {
    if (doneChoice === button.dataset.intent) return;
    doneChoice = button.dataset.intent;
    saveIntent(profileId, { observedAt: new Date().toISOString(), choice: doneChoice });
    render();
    main.querySelector(`[data-intent="${doneChoice}"]`)?.focus({ preventScroll: true });
  } else if (button.hasAttribute('data-parent')) openParent();
});

document.querySelector('#sound-toggle').addEventListener('click', (event) => {
  muted = !muted;
  stopAudio();
  const button = event.currentTarget;
  button.setAttribute('aria-pressed', String(muted));
  button.innerHTML = `${muted ? '♩' : '♫'} <span>${muted ? '声音关' : '声音开'}</span>`;
});
document.querySelector('#slow-toggle').addEventListener('click', (event) => {
  slow = !slow;
  if (activeAudio) activeAudio.playbackRate = slow ? 0.8 : 1;
  event.currentTarget.setAttribute('aria-pressed', String(slow));
  event.currentTarget.innerHTML = `${slow ? '0.8×' : '1×'} <span>语速</span>`;
});

function selectField(name, label) {
  return `<label>${label}<select name="${name}"><option value="">还没有观察 / 暂不填写</option>${Object.entries(OBSERVATION_LABELS[name]).map(([value, text]) => `<option value="${value}">${text}</option>`).join('')}</select></label>`;
}

function renderParent(message = '') {
  const data = getProfile(parentProfileId);
  const session = data.session;
  const history = [...data.observations].reverse().slice(0, 8);
  const intent = getIntent(parentProfileId);
  document.querySelector('#parent-content').innerHTML = `<p class="subtle">重点看是否愿意参与和尝试表达。页面点击、自报“说了”和真正开口，需要分别看待。</p>
    <div class="parent-tabs" aria-label="选择观察对象">${['sky', 'star'].map((id) => `<button type="button" data-parent-profile="${id}" class="${parentProfileId === id ? 'active' : ''}" aria-pressed="${parentProfileId === id}">${nameOf(id)}</button>`).join('')}</div>
    <div class="parent-summary"><b>${nameOf(parentProfileId)} 的本次进度：</b>${session.completed ? '已完成本课' : STAGE_LABELS[STAGES.indexOf(session.stage)]}。<br>已完成声音线索 ${session.answers.length} / 3；点击播放／重听 ${session.replays} 次；使用提示 ${session.hints} 次。点击不代表实际听完。<br>开口页选择：${session.speech ? SPEECH_LABELS[session.speech] + '（孩子自报）' : '尚未选择'}。这些数据不能证明发音或独立掌握。${intent ? `<br>完成页最新意愿：${OBSERVATION_LABELS.returnIntent[intent.choice]}（孩子自选，单独保存，不占观察条数）。` : ''}</div>
    <form class="observation-form" id="observation-form"><div class="form-grid">${selectField('engagement', '开始时是否愿意参与？')}${selectField('speaking', '您实际听到的表达是？')}${selectField('help', '主要需要什么帮助？')}${selectField('returnIntent', '孩子对下次的想法？')}</div><label class="notes-label">孩子原话 / 下次想改的地方（最多 300 字）<textarea name="note" maxlength="300" placeholder="例如：喜欢 Nori；说了 jump；不想被催着重复。请勿填写学校、班级等个人信息。"></textarea></label><div class="form-actions"><button type="submit" class="primary-button">保存这次观察</button><button type="button" class="quiet-button" data-restart>从头再玩本课</button></div>${message ? `<p class="form-message" role="status">${escape(message)}</p>` : ''}</form>
    <section class="history"><h3>最近的记录 <span class="subtle">共 ${data.observations.length} 条，显示最近 8 条</span></h3>${history.length ? history.map((item) => `<article class="history-item"><time datetime="${escape(item.observedAt)}">${escape(new Date(item.observedAt).toLocaleString('zh-CN'))}</time><div>${Object.keys(OBSERVATION_LABELS).map((key) => item[key] ? escape(OBSERVATION_LABELS[key][item[key]]) : '').filter(Boolean).join(' · ') || '仅备注'}</div>${item.note ? `<p>${escape(item.note)}</p>` : ''}</article>`).join('') : '<p class="subtle">还没有记录。允许留空，只写您实际看到或听到的情况。</p>'}</section>
    <div class="data-tools"><button type="button" class="secondary-button" data-export>导出 ${nameOf(parentProfileId)} 的记录</button><button type="button" class="danger-button" data-clear>清除此人的进度与记录</button></div><p class="data-notice">进度和观察只保存在此浏览器，不跨设备同步。清理浏览器数据会丢失记录。本课不调用麦克风、不上传记录，也不提供自动发音评分。</p>`;
}

function openParent() {
  stopAudio();
  parentProfileId = profileId ?? selectedProfile ?? 'sky';
  renderParent();
  dialog.showModal();
}
document.querySelector('#parent-open').addEventListener('click', openParent);
document.querySelector('#parent-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('submit', (event) => {
  if (event.target.id !== 'observation-form') return;
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.target));
  const next = appendObservation(getProfile(parentProfileId), { ...values, observedAt: new Date().toISOString() });
  const saved = saveProfile(parentProfileId, next);
  renderParent(saved ? '已保存本次观察。谢谢您留下真实的体验。' : '记录已暂存本页，但浏览器未能持久保存，请导出后再离开。');
});
dialog.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-parent-profile')) {
    parentProfileId = button.dataset.parentProfile;
    renderParent();
  } else if (button.hasAttribute('data-export')) {
    const exported = { lesson: 'robot-teammates', version: 1, profile: nameOf(parentProfileId),
      exportedAt: new Date().toISOString(), ...getProfile(parentProfileId), childIntent: getIntent(parentProfileId),
      evidenceNote: '播放/点击/开口页自报不代表实际发音能力；observations由家长填写，childIntent仅为孩子完成页最新自选意愿。' };
    const blob = new Blob([JSON.stringify(exported, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${nameOf(parentProfileId)}-robot-observation-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } else if (button.hasAttribute('data-restart')) {
    const data = getProfile(parentProfileId);
    saveProfile(parentProfileId, { ...data, session: createSession() });
    saveIntent(parentProfileId, null);
    if (profileId === parentProfileId) {
      hintVisible = false; lastWrong = null; doneChoice = null;
      render();
    }
    renderParent('本课已回到起点，已有观察记录保留。关闭窗口即可继续。');
  } else if (button.hasAttribute('data-clear')) {
    if (!window.confirm(`清除 ${nameOf(parentProfileId)} 在此浏览器的全部课程进度和观察记录？另一人的资料不受影响。`)) return;
    const cleared = clearProfile(storage, parentProfileId);
    cache.set(parentProfileId, { session: createSession(), observations: [] });
    intentCache.set(parentProfileId, null);
    if (profileId === parentProfileId) { hintVisible = false; lastWrong = null; doneChoice = null; render(); }
    renderParent(cleared ? '此人的进度与记录已清除。' : '已清除本页暂存数据，但浏览器拒绝删除持久数据；请在浏览器设置中检查。');
  }
});

// Leaving a step or putting the tab in the background never leaves a voice playing.
document.addEventListener('visibilitychange', () => { if (document.hidden) stopAudio(); });
window.addEventListener('pagehide', stopAudio);
render();
