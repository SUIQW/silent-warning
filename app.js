(() => {
  'use strict';
  const endings = {
    a: { title: '沉默之后', source: 'ending-a.mp4', summary: '暂停意见被压下，试验继续。人员受伤、设备损坏，原本的交付压力最终变成停工与调查。', label: '安全优先 · 专业独立', message: '风险预警不应被沉默。\n安全责任，不能向进度让步。' },
    b: { title: '一个人的反对', source: 'ending-b.mp4', summary: '试验暂停，检查证实隐患。林远保护了现场人员，却为坚持专业判断付出了职业代价。', label: '道德勇气 · 组织责任', message: '坚持专业判断，需要道德勇气。\n保护合理异议，是组织的责任。' },
    c: { title: '被听见的预警', source: 'ending-c.mp4', summary: '异议进入记录，证据改变决定。团队承担延期与整改成本，并让安全问题进入共同评审。', label: '风险沟通 · 共同责任', message: '让反对进入记录，让证据进入决策。\n预警被认真处理，责任才真正落地。' }
  };
  const $ = id => document.getElementById(id);
  const film = $('film');
  const stage = $('stage');
  const screens = { lobby: $('lobbyScreen'), choice: $('choiceScreen'), result: $('resultScreen') };
  const state = { screen: 'lobby', route: null, source: null, request: 0, watched: new Set() };
  try { const saved = JSON.parse(localStorage.getItem('silent-warning-watched') || '[]'); if (Array.isArray(saved)) saved.filter(x => endings[x]).forEach(x => state.watched.add(x)); } catch (_) {}

  function announce(message) { $('liveStatus').textContent = message; }
  function refreshWatched() { document.querySelectorAll('[data-watched]').forEach(el => { el.hidden = !state.watched.has(el.dataset.watched); }); }
  function showScreen(screen) {
    state.screen = screen;
    stage.dataset.screen = screen;
    Object.entries(screens).forEach(([name, el]) => { el.hidden = name !== screen; });
    film.hidden = screen !== 'watch';
    $('errorScreen').hidden = true;
    $('loadingIndicator').hidden = true;
    $('skipButton').hidden = screen !== 'watch' || state.route !== null;
    document.querySelectorAll('[data-step]').forEach(el => { el.classList.toggle('active', el.dataset.step === (screen === 'choice' ? 'choice' : ((screen === 'result' || state.route) ? 'ending' : 'story'))); });
    if (screen === 'lobby') { $('chapterLabel').textContent = '故事，即将开始'; $('screenHint').textContent = '戴上耳机，进入这场关于责任的选择。'; }
    if (screen === 'choice') { $('chapterLabel').textContent = '关键抉择 · 技术确认之前'; $('screenHint').textContent = '三个选项同等重要。请依据此刻掌握的信息作出决定。'; refreshWatched(); $('choiceTitle').focus({ preventScroll: true }); }
  }
  async function leaveNativeFullscreen() {
    try { if (document.fullscreenElement && document.fullscreenElement !== stage) await document.exitFullscreen(); } catch (_) {}
    try { if (film.webkitDisplayingFullscreen && film.webkitExitFullscreen) film.webkitExitFullscreen(); } catch (_) {}
  }
  async function showChoices() {
    state.request++;
    film.pause();
    state.route = null;
    await leaveNativeFullscreen();
    showScreen('choice');
    announce('前置剧情结束，请选择林远的行动。');
  }
  async function playSource(route) {
    const request = ++state.request;
    state.route = route;
    const item = route ? endings[route] : null;
    state.source = item ? item.source : 'prologue.mp4';
    film.pause();
    showScreen('watch');
    $('chapterLabel').textContent = item ? `结局 ${route.toUpperCase()} · ${item.title}` : '前置剧情 · 当风险遇上进度';
    $('screenHint').textContent = item ? '结局结束后，可以回到选择界面，探索其他走向。' : '前置剧情结束后，将自动进入三个选项的选择界面。';
    film.src = state.source;
    film.load();
    try { await film.play(); } catch (error) { if (request !== state.request) return; if (error.name === 'NotAllowedError') { announce('请点击播放器中的播放按钮继续。'); } else if (error.name !== 'AbortError' && !film.error) { announce('请点击播放按钮继续观看。'); } }
  }
  async function showResult() {
    const route = state.route;
    if (!route || !endings[route]) return;
    state.watched.add(route);
    try { localStorage.setItem('silent-warning-watched', JSON.stringify([...state.watched])); } catch (_) {}
    await leaveNativeFullscreen();
    const item = endings[route];
    $('resultEyebrow').textContent = `结局 ${route.toUpperCase()} · 选择的回响`;
    $('resultTitle').textContent = item.title;
    $('resultSummary').textContent = item.summary;
    $('ethicsLabel').textContent = item.label;
    $('ethicsMessage').textContent = item.message;
    showScreen('result');
    $('chapterLabel').textContent = `结局 ${route.toUpperCase()} · 观看完成`;
    $('screenHint').textContent = '回到同一个决定之前，看看另一种选择会带来什么。';
    $('resultTitle').focus({ preventScroll: true });
    announce(`结局${route.toUpperCase()}观看结束。你可以重新选择或重看本结局。`);
  }

  $('startButton').addEventListener('click', () => playSource(null));
  document.querySelectorAll('[data-choice]').forEach(button => button.addEventListener('click', () => playSource(button.dataset.choice)));
  $('skipButton').addEventListener('click', showChoices);
  $('chooseAgainButton').addEventListener('click', showChoices);
  $('replayButton').addEventListener('click', () => playSource(state.route));
  $('restartButton').addEventListener('click', () => playSource(null));
  film.addEventListener('ended', () => { if (state.screen === 'watch') state.route ? showResult() : showChoices(); });
  film.addEventListener('waiting', () => { if (state.screen === 'watch' && !film.error) $('loadingIndicator').hidden = false; });
  ['playing', 'canplay', 'pause', 'ended'].forEach(name => film.addEventListener(name, () => { $('loadingIndicator').hidden = true; }));
  film.addEventListener('error', () => {
    if (state.screen !== 'watch' || !state.source) return;
    $('loadingIndicator').hidden = true;
    $('errorMessage').textContent = film.error && film.error.code === 4 ? '当前浏览器无法读取这段影片。请使用较新的 Chrome、Edge 或 Safari，并确认媒体文件完整。' : '影片读取遇到问题，请检查网络后重新载入。离线使用时，请保留网页文件夹中的 media 目录。';
    $('errorScreen').hidden = false;
  });
  $('retryButton').addEventListener('click', () => playSource(state.route));
  $('errorBackButton').addEventListener('click', () => { if (state.route) showChoices(); else { state.request++; film.pause(); state.route = null; showScreen('lobby'); } });
  $('fullscreenButton').addEventListener('click', async () => {
    try { if (document.fullscreenElement) { await document.exitFullscreen(); } else if (stage.requestFullscreen) { await stage.requestFullscreen(); } else if (state.screen === 'watch' && film.webkitEnterFullscreen) { film.webkitEnterFullscreen(); } else { announce('此浏览器暂不支持全屏，请横屏观看。'); } } catch (_) { announce('暂时无法进入全屏，请在播放器中尝试。'); }
  });
  const help = $('helpDialog');
  $('helpButton').addEventListener('click', () => help.showModal());
  $('closeHelpButton').addEventListener('click', () => help.close());
  help.addEventListener('click', event => { if (event.target === help) { const box = help.getBoundingClientRect(); if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) help.close(); } });
  document.addEventListener('keydown', event => {
    if (help.open || event.altKey || event.ctrlKey || event.metaKey || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
    if (state.screen === 'choice' && ['1', '2', '3'].includes(event.key)) { event.preventDefault(); playSource(['a', 'b', 'c'][Number(event.key) - 1]); }
  });
  refreshWatched();
  showScreen('lobby');
})();
