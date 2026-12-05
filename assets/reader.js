(() => {
'use strict';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const view=$('#viewport'),strip=$('#strip'),world=$('#world'),stage=$('#stage');
const imageWindow=new StarImageWindow(view);
const float=$('#glyphFloat'),ghost=$('#dragGhost'),help=$('#helpDialog');
const referencesDialog=$('#referencesDialog');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const COVER_W=1195*2048/751,INTERLUDE_W=1000,A2_LOCAL=11111,A2_W=8975,A3_LOCAL=8375,A3_W=1195*5818/1078,A4_W=1195*4946.91/1086.41,A5_W=1195*3053/724,A6_W=2535+1195*2048/385,A6_OVERLAP=553.9,A6_ENDING_X=7450;
const actorX=[2268,3036,3970,4782,5628,6448],timeline=new Act2Timeline(actorX);
const rain=new StarRain($('#rain'),motion.matches),timeline3=new Act3Timeline(),timeline5=new Act5Timeline();
$('.act2-bg').addEventListener('load',()=>rain.sampleBackground($('.act2-bg')));
const sound=new StarSoundscape(XINGQI_SOUND_ASSETS,$('#sound'),$('#soundVolume'));
let previousSoundAct=0;
const curtainDelay=new VisibleSceneDelay();let pausedCurtainAnimations=[];
const puzzleNames=['','五谷丰登','一帆风顺','比翼双飞','笑口常开','养育之恩','学有所成'];
const progression=new BookProgression([0,0,0,0,0,0]);
const danceOptions=globalThis.XINGQI_DANCE_OPTIONS={referenceWidth:900,referenceHeight:1600,radius:1000,size:720,count:5,orbitSeconds:72,spinSeconds:8,initialAngle:-Math.PI/9,centerX:2525,centerY:597.5};
const danceRig=new StarDanceRig(danceOptions),torchFade=new StarTorchFade(1.8);
const dancerSources=Array.from($('#dancerSources').content.querySelectorAll('img'));
const dancerAnchors=[[.483,.4565],[.4895,.522],[.522,.4385],[.4815,.549],[.522,.4385],[.4895,.522]];
const puzzles=[null,
 {id:1,el:$('#puzzle1'),model:new StarNestPuzzle(),done:false,selected:null},
 {id:2,el:$('#puzzle2'),model:new StarNestPuzzle(['one','sail','wind','smooth']),done:false,selected:null},
 {id:3,el:$('#puzzle3'),model:new StarNestPuzzle(['pair1','pair2','wing','bird']),done:false,selected:null},
 {id:4,el:$('#puzzle4'),model:new StarNestPuzzle(['smile','mouth','always','open']),done:false,selected:null},
 {id:5,el:$('#puzzle5'),model:new StarNestPuzzle(['nurture1','nurture2','nurture3','nurture4','nurture5']),done:false,selected:null},
 {id:6,el:$('#puzzle6'),model:new StarNestPuzzle(['learn1','learn2','learn3','learn4']),done:false,selected:null}
];
for(const p of puzzles.slice(1))p.sources=Object.fromEntries($$('.loose',p.el).map(b=>[b.dataset.piece,$('img',b).src]));
let scale=1,coverWidth=COVER_W,act1X=coverWidth+INTERLUDE_W,act2X=act1X+A2_LOCAL,act3X=act2X+A3_LOCAL,act4X=act3X+A3_W-350,act5X=act4X+A4_W-450,act6X=act5X+A6_OVERLAP,totalWidth=act6X+A6_W;
let progress=0,fullArt=false,pan=null,drag=null,noClick=false,scrollFrame=0,doneTimer=0,cueTimer=0,litWord=null,tipTimer=0,pinnedGlyph=false,glyphScrollLeft=0,danceFrame=0,danceStamp=0,spatialStamp=0;

const endingScene = $('#act6');
const endingPanel = $('#act6Ending');
const endingButton = $('#endingAdvance');
const endingWriting = $('#act6After');
const endingMontage = $('#endingMontage');
const endingClosing = $('#endingClosing');
const endingQuoteButton = $('#endingQuoteAdvance');
const endingFrames = $$('.ending-slide', endingMontage);

function renderEnding(phase, frame) {
  const oldPhase = endingPanel.dataset.phase;
  endingPanel.dataset.phase = phase;
  endingScene.classList.toggle('hands-withdrawn', phase !== 'locked' && phase !== 'writing');
  if (phase === 'montage' && frame === 0) requestCulture(null);
  hideGlyph();
  endingWriting.inert = phase !== 'writing';
  endingMontage.inert = phase !== 'montage' && phase !== 'ready';
  endingWriting.setAttribute('aria-hidden', String(endingWriting.inert));
  endingMontage.setAttribute('aria-hidden', String(endingMontage.inert));
  endingClosing.inert = phase !== 'closing';
  endingClosing.setAttribute('aria-hidden', String(endingClosing.inert));
  for (const [index, image] of endingFrames.entries()) {
    const isCurrent = index === frame;
    image.classList.toggle('is-current', isCurrent);
    image.setAttribute('aria-hidden', String(!isCurrent));
  }
  endingButton.hidden = phase !== 'writing' && phase !== 'ready';
  if (!endingButton.hidden) {
    endingButton.setAttribute('aria-label', phase === 'writing' ? '轻点继续，播放回顾插画' : '轻点继续，阅读结语');
  }
  if (phase === 'closing' && oldPhase !== phase) {
    sound.cue('finale', { once: 'ending:finale', gain: .88 });
    if (document.activeElement === endingPanel) endingClosing.focus({ preventScroll: true });
  }
  view.classList.toggle('ending-action', (phase === 'closing' || !endingButton.hidden) && endingInView());
  if (phase === 'hand-return' && oldPhase !== phase) startLesson();
}

const ending = new StarBookEnding(endingFrames.length, renderEnding);

function endingInView() {
  const position = (act6X + A6_ENDING_X) * scale - view.scrollLeft;
  return position >= view.clientWidth * .14 && position <= view.clientWidth * .86;
}

function endingInset(worldViewportWidth) {
  return Math.min(worldViewportWidth * .18, Math.max(0, (worldViewportWidth - 1500) * .33));
}

function endingScrollLeft() {
  return ((act6X + A6_ENDING_X) * scale - view.clientWidth / 2 - endingInset(view.clientWidth / scale) * scale);
}

function layoutEnding(vw, storySize) {
  const width = Math.min(2160, Math.max(220, vw - 2 * endingInset(vw) - 76));
  const recapSize = Math.min(storySize, width / 20.8);
  const pictureHeight = Math.min(621, Math.max(260, width * .44));
  const rightSpace = Math.min(A6_W - A6_ENDING_X, vw / 2 - endingInset(vw));
  const viewportCenter = rightSpace - vw / 2;
  const lessonWidth = Math.min(1530, Math.max(240,vw - 54));
  const lessonInk = Math.min(950, lessonWidth * .82);
  const compactReward = vw < 1250;
  const rewardWidth = Math.min(905, vw * (compactReward ? .60 : .41));
  const halfPen = 470;
  const returnPenCenter = vw < 2 * halfPen + 32 ? viewportCenter :
    Math.max(rightSpace - vw + halfPen + 16, Math.min(rightSpace - halfPen - 16, rightSpace - vw * .43));
  const finalSize = Math.min(storySize, width / 12.8);
  const glyphWidth = Math.min(1030, width * .96);
  const finalTextHeight = finalSize * 2.72 * 3;
  const finalTop = Math.max(215, (1195 - finalTextHeight - glyphWidth * 792 / 1986) / 2);
  const values = {
    width,
    'writing-size': Math.min(storySize, width / 17.6),
    'recap-size': recapSize,
    'final-size': finalSize,
    'picture-height': pictureHeight,
    'final-top': finalTop,
    'glyph-top': finalTop + finalTextHeight + 12,
    'closing-glyph-width': glyphWidth,
    'return-pen-center': returnPenCenter,
    'lesson-center': viewportCenter,
    'lesson-width': lessonWidth,
    'lesson-ink-width': lessonInk,
    'lesson-font': Math.min(75, Math.max(27, Math.min(48,lessonWidth / 21.5), 14 / scale)),
    'lesson-control-height': Math.min(124, Math.max(71, 34 / scale)),
    'lesson-pen-left': viewportCenter - lessonInk / 2 + 386,
    'lesson-reward-offset': vw * -.09,
    'lesson-reward-width': rewardWidth,
    'lesson-reward-pen': viewportCenter + vw * (compactReward ? .215 : .12) + 386,
    spacing: Math.min(3, width / 400),
    'cue-size': Math.min(39, Math.max(27, 14 / scale)),
  };
  for (const [name, value] of Object.entries(values)) endingPanel.style.setProperty('--ending-' + name, value + 'px');
}

function syncEndingVisibility() {
  const visible = endingInView() && !referencesDialog.open;
  ending.setVisible(visible && !document.hidden);
  syncLessonVisibility(visible && !document.hidden);
  view.classList.toggle('ending-action', visible && ending.actionable);
}

for (const button of [endingButton, endingQuoteButton]) {
  button.addEventListener('click', event => {
    event.stopPropagation();
    if (document.activeElement === button) endingPanel.focus({ preventScroll: true });
    ending.advance(motion.matches);
  });
}
view.addEventListener('click', event => {
  if (!noClick && !help.open && !referencesDialog.open && !event.target.closest('button,a[href]') && endingInView()) {
    ending.advance(motion.matches);
  }
});
document.addEventListener('visibilitychange', syncEndingVisibility);
document.addEventListener('xingqi:references-visibility', syncEndingVisibility);

const lesson = new StarDongbaLesson(XINGQI_LESSON_CARDS);
const lessonClock = new VisibleSceneDelay();
const lessonSection = $('#dongbaLesson');
const lessonWord = $('#lessonWord');
const lessonQuestion = $('#lessonQuestion');
const lessonResult = $('#lessonResult');
const lessonOptions = $('#lessonOptions');
const lessonFeedback = $('#lessonFeedback');
const lessonCardImage = $('#lessonCardImage');
const lessonDownload = $('#lessonDownload');
const lessonDialog = $('#lessonPreviewDialog');
let lessonVisible = false;

function syncLessonVisibility(visible) {
  lessonVisible = visible;
  endingPanel.classList.toggle('lesson-paused', !visible);
  if (visible) lessonClock.resume();
  else lessonClock.pause();
}

function scheduleLesson(delay, callback) {
  lessonClock.start(delay, callback);
  if (!lessonVisible) lessonClock.pause();
}

function resetLesson() {
  lessonClock.reset();
  lesson.reset();
  if (lessonDialog.open) lessonDialog.close();
  delete endingPanel.dataset.lessonPhase;
  lessonSection.inert = true;
  lessonSection.setAttribute('aria-hidden','true');
  lessonWord.replaceChildren();
  lessonOptions.replaceChildren();
  lessonFeedback.textContent = '';
  lessonQuestion.hidden = true;
  lessonResult.hidden = true;
  lessonCardImage.removeAttribute('src');
  $('#lessonZoomImage').removeAttribute('src');
  lessonDownload.removeAttribute('href');
  lessonDownload.removeAttribute('download');
}

function startLesson() {
  if (lesson.question) return;
  const { correct, options } = lesson.begin();
  const puzzle = puzzles[correct.id].el;
  const glyphs = $$('.landing .target img', puzzle);
  lessonWord.replaceChildren(...glyphs.map(original => {
    const image = document.createElement('img');
    image.src = original.src;
    image.alt = '';
    image.draggable = false;
    image.style.flexGrow = Math.min(2.2, Math.max(.58, original.naturalWidth / original.naturalHeight || 1));
    return image;
  }));
  lessonOptions.replaceChildren(...options.map(option => {
    const button = document.createElement('button');
    button.className = 'lesson-button';
    button.type = 'button';
    button.textContent = option.title;
    button.addEventListener('click', () => answerLesson(option.id, button));
    return button;
  }));
  endingPanel.dataset.lessonPhase = 'intro';
  $('#lessonHeading').hidden = false;
  lessonWord.hidden = false;
  lessonSection.inert = false;
  lessonSection.setAttribute('aria-hidden','false');
  $('#lessonHeading').focus({preventScroll:true});
  jump('ending');
  syncLessonVisibility(endingInView() && !document.hidden);

  const showQuestion = () => {
    endingPanel.dataset.lessonPhase = 'question';
    lessonQuestion.hidden = false;
    if (document.activeElement === $('#lessonHeading')) $('#lessonQuestionText').focus({preventScroll:true});
  };
  if (motion.matches) {
    showQuestion();
    return;
  }
  scheduleLesson(1850, () => {
    endingPanel.dataset.lessonPhase = 'aim';
    scheduleLesson(675, () => {
      endingPanel.dataset.lessonPhase = 'writing';
      sound.cue('brush',{gain:.50});
      scheduleLesson(3050, showQuestion);
    });
  });
}

function answerLesson(id, button) {
  if (endingPanel.dataset.lessonPhase !== 'question') return;
  const answer = lesson.answer(id);
  if (answer === null) return;
  if (!answer) {
    lessonFeedback.textContent = '再想一想';
    button.classList.add('is-rejected');
    return;
  }
  const card = lesson.question.correct;
  endingPanel.dataset.lessonPhase = 'answered';
  lessonQuestion.hidden = true;
  $('#lessonHeading').hidden = true;
  lessonWord.hidden = true;
  lessonResult.hidden = false;
  $('#lessonDefinition').textContent = '答对了。' + card.title + '，' + card.definition + '。游戏结束。';
  lessonCardImage.alt = card.title + '的东巴文纪念图';
  lessonCardImage.src = card.png;
  lessonDownload.href = card.png;
  lessonDownload.download = '星栖-' + card.title + '.png';
  lessonResult.focus({preventScroll:true});
  sound.cue('complete',{gain:.65});
}

$('#lessonPreview').addEventListener('click', () => {
  if (!lesson.answered) return;
  const card = lesson.question.correct;
  const zoom = $('#lessonZoomImage');
  zoom.alt = card.title + '的东巴文纪念图';
  zoom.src = card.png;
  if (!lessonDialog.open) lessonDialog.showModal();
});
$('#lessonZoomClose').addEventListener('click', () => lessonDialog.close());
$('#lessonRestart').addEventListener('click', reset);

const cultureBands = ['#cultureTop', '#cultureBottom'].map(selector => {
  const band = $(selector);
  return {
    card: $('.culture-card', band),
    icon: $('.culture-icon', band),
    title: $('h2', band),
    copy: $('.culture-text', band),
    next: $('.culture-next', band),
  };
});
/* Cue positions are in unscaled artwork coordinates. */
function cultureAtPosition(center, lead, marks, solved, endingPhase) {
  if (center < marks.opening) return null;
  if (center < marks.firstStory) return 0;
  if (lead < marks.harvestPuzzle) return 1;

  for (let id = 6; id >= 2; id--) {
    const window = marks.afterPuzzle[id];
    if (!solved[id] || center < window.start || center >= window.end) continue;
    if (id === 6 && endingPhase !== 'locked' && endingPhase !== 'writing') return null;
    return id;
  }
  return null;
}

let cultureAct = null, requestedCulture = null, cultureTransition = null;
let cultureTopic = [0, 0], cultureMarks;

function setCultureVisible(visible) {
  for (const { card } of cultureBands) {
    card.classList.toggle('is-visible', visible);
    card.inert = !visible;
    card.setAttribute('aria-hidden', String(!visible));
  }
}

function showRequestedCulture() {
  cultureTransition = null;
  cultureAct = requestedCulture;
  if (cultureAct === null) return;
  cultureTopic = [0, 0];
  for (let side = 0; side < cultureBands.length; side++) renderCultureBand(side);
  setCultureVisible(true);
}

function requestCulture(next) {
  if (requestedCulture === next) return;
  requestedCulture = next;
  if (next === cultureAct && cultureTransition !== null) {
    clearTimeout(cultureTransition);
    cultureTransition = null;
    setCultureVisible(true);
    return;
  }
  if (cultureTransition !== null) return;
  if (cultureAct === null || motion.matches) {
    setCultureVisible(false);
    showRequestedCulture();
    return;
  }
  setCultureVisible(false);
  cultureTransition = setTimeout(showRequestedCulture, 680);
}

function layoutCultureCues(vw) {
  const actStarts = [null, null, act2X, act3X, act4X, act5X, act6X];
  const nextText = [
    null, null,
    act3X + $('#act3Intro').offsetLeft,
    act4X + $('#act4Intro').offsetLeft,
    act5X + $('#act5Intro').offsetLeft,
    act6X + 3860,
    Infinity,
  ];
  const afterPuzzle = nextText.map((end, id) => id < 2 ? null : ({
    start: Math.max(actStarts[id], progression.gates[id - 1] / scale - vw * .58),
    end,
  }));
  cultureMarks = {
    opening: coverWidth + $('#opening p').offsetLeft - 2,
    firstStory: act1X + $('.story-first').offsetLeft,
    harvestPuzzle: act1X + Number(puzzles[1].el.dataset.reveal),
    afterPuzzle,
  };
}

function updateCultureForReading(center, lead) {
  const solved = puzzles.map(puzzle => Boolean(puzzle?.done));
  requestCulture(cultureAtPosition(center, lead, cultureMarks, solved, ending.phase));
}


function writeCultureLine(element, text) {
  const chars = Array.from(text);
  let cut = chars.length, remaining = 3;
  // Keep the last three non-punctuation characters and the punctuation that follows them together.
  while (cut > 0 && remaining > 0) {
    if (!/[\p{P}\p{Z}\s]/u.test(chars[--cut])) remaining--;
  }
  const tail = document.createElement('span');
  tail.className = 'culture-keep';
  tail.textContent = chars.slice(cut).join('');
  element.replaceChildren(document.createTextNode(chars.slice(0, cut).join('')), tail);
}

function renderCultureBand(side) {
  const { card, icon, title, copy, next } = cultureBands[side];
  const topics = XINGQI_CULTURE[cultureAct][side];
  const topic = topics[cultureTopic[side]];
  writeCultureLine(title, topic.title);
  copy.replaceChildren(...topic.body.map(text => {
    const p = document.createElement('p');
    writeCultureLine(p, text);
    return p;
  }));
  icon.replaceChildren(...topic.glyphs.map(glyph => {
    const image = document.createElement('img');
    image.src = glyph.src;
    image.alt = glyph.meaning + '的东巴字形';
    return image;
  }));
  icon.hidden = topic.glyphs.length === 0;
  next.hidden = topics.length < 2;
  if (!next.hidden) {
    const nextIndex = (cultureTopic[side] + 1) % topics.length;
    next.setAttribute('aria-label', '下一则：' + topics[nextIndex].title);
    next.title = '下一则：' + topics[nextIndex].title;
  }
  card.scrollTop = 0;
}

cultureBands.forEach(({ next }, side) => next.addEventListener('click', () => {
  cultureTopic[side] = (cultureTopic[side] + 1) % XINGQI_CULTURE[cultureAct][side].length;
  renderCultureBand(side);
}));

function hideGlyph(){if(litWord){litWord.classList.remove('is-lit');litWord.removeAttribute('aria-describedby');}litWord=null;pinnedGlyph=false;float.classList.remove('visible');float.setAttribute('aria-hidden','true');clearTimeout(tipTimer);}
function positionGlyphAbove(wordRect, textRects, size, glyphCount, smaller, stageBounds, screenWidth) {
  const x = (wordRect.left + wordRect.right) / 2;
  const gap = Math.max(3, Math.min(9, wordRect.height * .17));
  const aspect = glyphCount * 1.45;
  const maxHalf = Math.min(size * aspect / 2, x - 3, screenWidth - x - 3);
  // The selected text and the font inside its button may have different ascent.
  // Anchor to the top of the whole local line, while keeping the selected x.
  const localLine = textRects.filter(rect => rect.width > 1 && rect.height > 1 &&
    rect.bottom > wordRect.top && rect.top < wordRect.bottom &&
    rect.left < x + maxHalf && rect.right > x - maxHalf);
  const bottom = Math.min(wordRect.top, ...localLine.map(rect => rect.top)) - gap;
  const safeTop = Math.max(3, stageBounds.top + 3);
  const maximum = Math.min(size, bottom - safeTop, (2 * Math.min(x, screenWidth - x) - 6) / aspect);
  if (maximum <= 0) return null;

  const fits = height => {
    const half = aspect * height / 2;
    return textRects.every(rect =>
      rect.width < 1 || rect.height < 1 || rect.left >= x + half + 2 || rect.right <= x - half - 2 ||
      rect.top >= bottom + 1 || rect.bottom <= bottom - height - 2);
  };
  let height = maximum;
  if (!fits(height)) {
    let low = 0, high = height;
    for (let step = 0; step < 9; step++) {
      const candidate = (low + high) / 2;
      if (fits(candidate)) low = candidate;
      else high = candidate;
    }
    height = low;
  }
  if (smaller) height *= .55;
  if (height < 2) return null;
  return { x, bottom, top: bottom - height, height, width: height * aspect };
}

function visibleGlyphTextRects(word, anchor, margin) {
  const paragraph = word.closest('[data-annotate]');
  const scene = word.closest('.scene');
  const candidates = scene ? $$('[data-annotate]', scene) : [paragraph];
  const range = document.createRange();
  const rects = [];
  for (const block of candidates) {
    if (block.closest('[inert]')) continue;
    const r = block.getBoundingClientRect();
    if (r.top > anchor.top || r.bottom < anchor.top - margin ||
        r.left > anchor.right + margin || r.right < anchor.left - margin) continue;
    range.selectNodeContents(block);
    rects.push(...range.getClientRects());
  }
  return rects;
}

function showGlyph(word){
 if(!word||pan||drag||help.open||word.closest('[inert]'))return;
 const entries=word.dataset.glyph.split(' ').map(code=>XINGQI_GLYPHS[code]);
 const onPaper=Boolean(word.closest('.ending-panel'));
 const textRange=document.createRange();textRange.selectNodeContents(word);
 const r=textRange.getBoundingClientRect(),sr=stage.getBoundingClientRect();
 if(!r.width||r.right<0||r.left>innerWidth||r.bottom<sr.top||r.top>sr.bottom)return;
 const size=Math.min(82,Math.max(37,r.height*2.15),Math.max(25,sr.height*.17));
 const rects=visibleGlyphTextRects(word,r,size*entries.length*1.5+16);
 const pos=positionGlyphAbove(r,rects,size,entries.length,word.dataset.glyph==='D027',sr,innerWidth);
 if(!pos){hideGlyph();return;}
 if(litWord!==word){
  hideGlyph();sound.cue('glint',{gain:.61});
  float.replaceChildren(...entries.map(entry=>{
   const image=document.createElement('img');
   image.src=onPaper?(entry.ink || entry.src):entry.src;
   image.alt=(entries.length===1?word.textContent:entry.meaning)+'的东巴字形';
   return image;
  }));
 }
 litWord=word;glyphScrollLeft=view.scrollLeft;word.classList.add('is-lit');word.setAttribute('aria-describedby','glyphFloat');
 float.dataset.ink=onPaper?'dark':'light';
 float.style.width=pos.width+'px';float.style.height=pos.height+'px';
 float.style.left=pos.x+'px';float.style.top=pos.top+'px';
 float.setAttribute('aria-hidden','false');float.classList.add('visible');
}
function setMode(full){fullArt=full;$('#fit').setAttribute('aria-pressed',String(full));$('#letterbox').setAttribute('aria-pressed',String(!full));$('#immersive').setAttribute('aria-pressed',String(full));layout();}
function clearStyles(selectors,root){selectors.forEach(s=>$(s,root)?.removeAttribute('style'));}
function layout(){
 const saved=progress, keepEnding=ending.phase!=='locked'&&endingInView();
 $('#book').classList.toggle('full-art',fullArt);
 const artRatio=innerWidth<=700?.61:(innerHeight<=500?.64:.70);
 stage.style.height=Math.min(innerHeight,Math.max(100,fullArt?innerHeight:Math.round(innerHeight*artRatio)))+'px';
 scale=stage.clientHeight/1195;
 const vw=view.clientWidth/scale;coverWidth=Math.max(COVER_W,vw);act1X=coverWidth+INTERLUDE_W;act2X=act1X+A2_LOCAL;act3X=act2X+A3_LOCAL;act4X=act3X+A3_W-350;act5X=act4X+A4_W-450;act6X=act5X+A6_OVERLAP;totalWidth=act6X+A6_W;
 $('.jacket-copy').style.left=Math.min(1880,Math.max(1250,vw-1080))+'px';
 $('#jacket').style.width=coverWidth+'px';$('#opening').style.left=(coverWidth-2)+'px';$('#act1').style.left=act1X+'px';$('#act2').style.left=act2X+'px';$('#act3').style.left=act3X+'px';$('#act4').style.left=act4X+'px';$('#act5').style.left=act5X+'px';$('#act6').style.left=act6X+'px';
 world.style.width=totalWidth+'px';world.style.setProperty('--scale',scale);strip.style.width=totalWidth*scale+'px';
 const narrow=vw<1650,font=narrow?Math.min(48,Math.max(30,17/scale,(vw-110)/20))+4:null;
 layoutEnding(vw,font ?? 48);
 for(const selector of ['.story-first','.story-question','.story-memory','.story-before','.story-after']){
  const el=$(selector),p=$('p',el);el.style.width=narrow?Math.max(380,vw-140)+'px':'';p.style.fontSize=narrow?font+'px':'';p.style.letterSpacing=narrow?'1px':'';
  if(selector==='.story-first'){el.style.left='840px';el.style.width=narrow?Math.max(380,vw-140)+'px':'1000px';}
 }
 $$('.act2-line').forEach(el=>{el.style.width=narrow?Math.max(420,vw-100)+'px':'';$('p',el).style.fontSize=narrow?(Math.max(34,17/scale)+4)+'px':'';});
 const opening=$('#opening p');opening.style.width=narrow?Math.max(380,vw-140)+'px':'';opening.style.fontSize=narrow?font+'px':'';
 $$('.act3-intro,.act3-after,.act4-intro,.act4-after,.act5-intro,.act5-after').forEach(el=>{if(el.id==='act5After')return;el.style.width=narrow?Math.max(380,vw-140)+'px':'';$('p',el).style.fontSize=narrow?font+'px':'';});
 const p1=puzzles[1].el,p2=puzzles[2].el,p3=puzzles[3].el,p4=puzzles[4].el,p5=puzzles[5].el,p6=puzzles[6].el;
 if(narrow){
  const tw=Math.min(230,(vw-100)*.35),gap=Math.min(55,vw*.08),land=$('.landing',p1);
  land.style.left=(vw-(tw*2+gap))*.5+'px';land.style.top='70px';land.style.width=tw*2+gap+'px';land.style.gap=gap+'px';
  $$('.target',p1).forEach(t=>{t.style.width=tw+'px';t.style.height=tw*.86+'px';});$('.puzzle-word',p1).style.top=tw*.9+30+'px';
  const a=$('.loose-left',p1),b=$('.loose-right',p1),w=Math.min(235,(vw-100)*.43);
  Object.assign(a.style,{left:'30px',top:'380px',width:w+'px',height:w*.8+'px'});Object.assign(b.style,{left:Math.max(40,vw-w-45)+'px',top:'600px',width:w*.85+'px',height:w*.85+'px'});
  Object.assign(p1.style,{width:vw+'px',height:'1040px'});Object.assign($('#hint1').style,{left:'25px',top:'930px',width:vw-50+'px',fontSize:(Math.max(20,18/scale)+4)+'px'});$('#afterStory').style.left='9380px';
  const factor=Math.min(1,(vw-100)/910),widths=[200,160,200,200].map(w=>w*factor),g2=50*factor,lw=910*factor,lx=4555-lw/2,l2=$('.landing',p2);
  Object.assign(l2.style,{left:lx+'px',top:'1010px',width:lw+'px',gap:g2+'px'});$$('.target',p2).forEach((t,i)=>{t.style.width=widths[i]+'px';t.style.height=160*factor+'px';});$('.puzzle-word',p2).style.top='-170px';
  const positions=[['.loose-one',lx+lw*.72,730,160,95],['.loose-sail',lx-10,870,100,120],['.loose-wind',lx+lw*.8,1080,135,80],['.loose-smooth',lx+lw*.11,740,145,80]];
  positions.forEach(([s,x,y,w,h])=>Object.assign($(s,p2).style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'}));
  Object.assign($('#hint2').style,{left:4555-vw/2+25+'px',top:'935px',width:vw-50+'px',fontSize:(Math.max(22,13/scale)+4)+'px'});
 }else{
  clearStyles(['.landing','.loose-left','.loose-right','.puzzle-word','#hint1'],p1);$$('.target',p1).forEach(t=>t.removeAttribute('style'));p1.removeAttribute('style');$('#afterStory').style.left='9690px';
  clearStyles(['.landing','.loose-one','.loose-sail','.loose-wind','.loose-smooth','.puzzle-word','#hint2'],p2);$$('.target',p2).forEach(t=>t.removeAttribute('style'));
 }
 if(vw<2250){
  const f=Math.min(1,(vw-100)/950),t=200*f,g=50*f,w=t*4+g*3,lx=3385-w/2,l=$('.landing',p3);
  Object.assign(l.style,{left:lx+'px',top:'845px',width:w+'px',height:160*f+'px',gap:g+'px'});
  $$('.target',p3).forEach(b=>Object.assign(b.style,{width:t+'px',height:160*f+'px'}));$('.puzzle-word',p3).style.top=160*f+32+'px';
  const positions=[['.loose-pair1',lx-10,600,140,112],['.loose-pair2',lx+w-140,600,140,112],['.loose-wing',lx+w*.15,330,140,112],['.loose-bird',lx+w*.68,350,145,115]];
  positions.forEach(([q,x,y,w,h])=>Object.assign($(q,p3).style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'}));
  Object.assign($('#hint3').style,{left:3385-vw/2+25+'px',top:'1080px',width:vw-50+'px',fontSize:(Math.max(24,13/scale)+4)+'px'});
 }else{clearStyles(['.landing','.puzzle-word','.loose-pair1','.loose-pair2','.loose-wing','.loose-bird','#hint3'],p3);$$('.target',p3).forEach(t=>t.removeAttribute('style'));}
 const f4=Math.min(1,(vw-100)/620),w4=620*f4,l4=$('.landing',p4),center4=danceOptions.centerX;p4.dataset.gateCenter=center4;
 Object.assign(l4.style,{left:center4-w4/2+'px',top:'970px',width:w4+'px',height:80*f4+'px',gap:20*f4+'px'});
 $$('.target',p4).forEach(b=>Object.assign(b.style,{width:140*f4+'px',height:80*f4+'px'}));$('.puzzle-word',p4).style.top=80*f4+16+'px';
 const x4=center4-vw/2;
 [['smile',.18,220],['mouth',.77,200],['always',.16,820],['open',.79,820]].forEach(([name,x,y])=>Object.assign($('.loose-'+name,p4).style,{left:x4+vw*x+'px',top:y+'px',width:Math.min(160,vw*.18)+'px',height:'115px'}));
 Object.assign($('#hint4').style,{left:x4+25+'px',top:'895px',width:vw-50+'px',fontSize:(Math.max(24,13/scale)+4)+'px'});
 const f5=Math.min(1,(vw-100)/745),widths5=[120,120,140,130,115],w5=745*f5,l5=$('.landing',p5);
 Object.assign(l5.style,{left:3000-w5/2+'px',top:'960px',width:w5+'px',height:135*f5+'px',gap:30*f5+'px'});
 $$('.target',p5).forEach((b,i)=>Object.assign(b.style,{width:widths5[i]*f5+'px',height:135*f5+'px'}));$('.puzzle-word',p5).style.top=135*f5+18+'px';
 const x5=3000-vw/2;
 [['nurture1',.13,400],['nurture2',.74,520],['nurture3',.33,210],['nurture4',.79,210],['nurture5',.18,760]].forEach(([name,x,y])=>Object.assign($('.loose-'+name,p5).style,{left:x5+vw*x+'px',top:y+'px',width:Math.min(165,vw*.20)+'px',height:'135px'}));
 Object.assign($('#hint5').style,{left:x5+25+'px',top:'870px',width:vw-50+'px',fontSize:(Math.max(24,13/scale)+4)+'px'});
 
 if(vw<1560){
  const f6=Math.max(.5,Math.min(1,(vw-110)/1560)),c6=4995,w6=1330*f6,l6=$('.landing',p6);
  Object.assign(l6.style,{left:c6-w6/2+'px',top:320+(1-f6)*140+'px',width:w6+'px',height:420*f6+'px'});
  const t6=[[62,105,289,197],[423,124,203,146],[664,105,247,100],[969,42,257,135]];
  $$('.target',p6).forEach((b,i)=>{const[x,y,wd,ht]=t6[i];Object.assign(b.style,{left:x*f6+'px',top:y*f6+'px',width:wd*f6+'px',height:ht*f6+'px'});});
  const word6=$('.puzzle-word',p6);
  Object.assign(word6.style,{left:618*f6+'px',top:330*f6+'px',width:300*f6+'px',fontSize:58*f6+'px',letterSpacing:17*f6+'px',textIndent:17*f6+'px'});
  const g6=[[5655,159,234,159],[5527,792,199,143],[4333,923,172,70],[4420,158,242,128]];
  $$('.loose',p6).forEach((b,i)=>{const[x,y,wd,ht]=g6[i];Object.assign(b.style,{left:c6+(x+wd/2-c6)*f6-wd*f6/2+'px',top:470+(y+ht/2-470)*f6-ht*f6/2+'px',width:wd*f6+'px',height:ht*f6+'px'});});
  Object.assign($('#hint6').style,{left:c6-645*f6+'px',top:780+(1-f6)*140+'px',width:1290*f6+'px',fontSize:27*f6+'px'});
 }else{
  clearStyles(['.landing','.puzzle-word','.loose-learn1','.loose-learn2','.loose-learn3','.loose-learn4','#hint6'],p6);
  $$('.target',p6).forEach(t=>{t.style.left='';t.style.top='';t.style.width='';t.style.height='';});
 }
 renderDance();
 updateGates();layoutCultureCues(vw);const left=keepEnding?endingScrollLeft():saved*Math.max(0,totalWidth*scale-view.clientWidth);
 view.scrollLeft=progression.clamp(left,view.clientWidth,totalWidth*scale);hideGlyph();rain.resize();update();
}
function updateGates(){
 const bases=[act1X+9300,act2X,act3X,act4X,act5X,act6X];
 progression.setGates(puzzles.slice(1).map((p,i)=>{const l=$('.landing',p.el);return (bases[i]+(p.id===4?Number(p.el.dataset.gateCenter):l.offsetLeft+l.offsetWidth/2))*scale;}));
 strip.style.width=(progression.limit(view.clientWidth,totalWidth*scale)+view.clientWidth)+'px';
}
function renderDance(){
 const poses=danceRig.positions(),unit=1195/danceOptions.referenceHeight,root=$('#danceStage');
 root.style.left=danceOptions.centerX+'px';root.style.top=danceOptions.centerY+'px';$('#act4').style.setProperty('--torch-x',danceOptions.centerX+'px');$('#act4').style.setProperty('--torch-y',danceOptions.centerY+'px');
 if(root.children.length!==poses.length){
  root.replaceChildren();poses.forEach((_,i)=>{const d=document.createElement('div');d.className='dancer';d.dataset.dancer=i;const spin=document.createElement('div');spin.className='dancer-spin';const img=dancerSources[i%dancerSources.length].cloneNode(true),anchor=dancerAnchors[i%dancerAnchors.length];img.style.left=(.5-anchor[0])*100+'%';img.style.top=(.5-anchor[1])*100+'%';spin.append(img);d.append(spin);root.append(d);});
 }
 Array.from(root.children).forEach((d,i)=>{const q=poses[i],size=danceOptions.size*unit;Object.assign(d.style,{left:-size/2+'px',top:-size/2+'px',width:size+'px',height:size+'px',transform:'translate('+q.x*unit+'px,'+q.y*unit+'px)'});$('.dancer-spin',d).style.transform='rotate('+q.spin+'rad)';});
}
function renderTorch(){const o=torchFade.opacity;$('#act4Dark').style.opacity=o.unlit;$('#act4Bright').style.opacity=o.lit;}
function setTorchLit(lit){
 torchFade.set(lit);if(motion.matches)torchFade.advance(torchFade.duration);
 $('#act4Bright').setAttribute('aria-hidden',String(!lit));$('#act4Dark').setAttribute('aria-hidden',String(lit));renderTorch();updateDance();
}
globalThis.XINGQI_SCENE_EVENTS={setTorchLit};
document.addEventListener('xingqi:torch',e=>setTorchLit(Boolean(e.detail?.lit)));
function animateDance(stamp){
 danceFrame=0;const r=$('#danceStage').getBoundingClientRect(),reach=(danceOptions.radius+danceOptions.size/2)*1195/danceOptions.referenceHeight*scale;
 const visible=r.left+reach>0&&r.left-reach<innerWidth;
 if(document.hidden){danceStamp=0;return;}
 const dt=danceStamp?Math.max(0,(stamp-danceStamp)/1000):0;danceStamp=stamp;
 torchFade.advance(dt);renderTorch();
 if(visible&&puzzles[4].done&&!motion.matches){danceRig.advance(dt);renderDance();if(stamp-spatialStamp>250){spatialStamp=stamp;updateSound((view.scrollLeft+view.clientWidth*.52)/scale);}}
 if(!torchFade.settled||(visible&&puzzles[4].done&&!motion.matches))danceFrame=requestAnimationFrame(animateDance);else danceStamp=0;
}
function updateDance(){if(!danceFrame&&!document.hidden){danceStamp=0;danceFrame=requestAnimationFrame(animateDance);}}
function handleSceneVisibility(){if(document.hidden){cancelAnimationFrame(danceFrame);danceFrame=0;danceStamp=0;}else updateDance();}
function handleCurtainVisibility(){
 if(document.hidden){curtainDelay.pause();pausedCurtainAnimations=$('.curtain-stage').getAnimations({subtree:true}).filter(a=>a.playState==='running');pausedCurtainAnimations.forEach(a=>a.pause());}
 else{pausedCurtainAnimations.forEach(a=>a.play());pausedCurtainAnimations=[];curtainDelay.resume();}
}
function updateSound(center){
 const act=center<act1X?0:center<act2X?1:center<act3X?2:center<act4X?3:center<act5X?4:center<act6X?5:6;
 const bases=[0,act1X,act2X,act3X,act4X,act5X,act6X],local=center-bases[act];
 const puzzle=puzzles[act];
 let atPuzzle=false;
 if(puzzle&&!puzzle.done&&puzzle.el.classList.contains('revealed')){
  const landing=$('.landing',puzzle.el).getBoundingClientRect();
  const viewport=view.getBoundingClientRect();
  atPuzzle=landing.right>viewport.left+viewport.width*.12&&landing.left<viewport.right-viewport.width*.12;
 }
 if(act!==previousSoundAct){
  sound.cue('turn',{gain:.52});
  previousSoundAct=act;
 }
 sound.update({act,local,puzzle:atPuzzle,stage:timeline.current,solved:puzzles.slice(1).map(p=>p.done),childRevealed:timeline5.childRevealed,firePan:Math.max(-.7,Math.min(.7,((act4X+danceOptions.centerX)*scale-view.scrollLeft)/view.clientWidth*2-1)),danceAngle:danceOptions.initialAngle+danceRig.orbit});
 if(act===1&&local>=5300&&local<7000)sound.cue('memory',{once:'memory'});
}
function update(){
 imageWindow.update();
 scrollFrame=0;const permitted=progression.clamp(view.scrollLeft,view.clientWidth,totalWidth*scale);if(view.scrollLeft>permitted+.5)view.scrollLeft=permitted;progress=Math.max(0,Math.min(1,view.scrollLeft/Math.max(1,totalWidth*scale-view.clientWidth)));
 const right=(view.scrollLeft+view.clientWidth*.85)/scale,center=(view.scrollLeft+view.clientWidth*.52)/scale;
 if((act1X+1470)*scale-view.scrollLeft<=view.clientWidth*.32&&!document.body.classList.contains('started')){document.body.classList.add('started');if(center<act1X+5000)sound.cue('sleeve',{once:'hand'});}
 $$('.story[data-reveal],#puzzle1',$('#act1')).forEach(el=>{
  if(el.classList.contains('story-question')&&!document.body.classList.contains('started'))return;
  if(right>=act1X+Number(el.dataset.reveal)){el.classList.add('revealed');if(el!==puzzles[1].el||!puzzles[1].done)el.inert=false;}
 });
 timeline.advance(center-act2X);
 $$('.figure').forEach((f,i)=>{const active=timeline.current===i;f.classList.toggle('active',active);f.setAttribute('aria-hidden',String(!active));});
 $$('.act2-line').forEach((el,i)=>{if(timeline.seen[i]){el.classList.add('revealed');el.inert=false;}});
 if(timeline.seen[2]&&!puzzles[2].done){puzzles[2].el.classList.add('revealed');puzzles[2].el.inert=false;}
 timeline3.advance(right-act3X);
 if(timeline3.introSeen){$('#act3Intro').classList.add('revealed');$('#act3Intro').inert=false;}
 if(timeline3.puzzleSeen&&!puzzles[3].done){puzzles[3].el.classList.add('revealed');puzzles[3].el.inert=false;}
 if(timeline3.afterSeen){$('#act3After').classList.add('revealed');$('#act3After').inert=false;$('#act3After').setAttribute('aria-hidden','false');}
 if(right>=act4X+600){$('#act4Intro').classList.add('revealed');$('#act4Intro').inert=false;}
 if(right>=act4X+1600&&!puzzles[4].done){puzzles[4].el.classList.add('revealed');puzzles[4].el.inert=false;}
 if(puzzles[4].done&&right>=act4X+4100){$('#act4After').classList.add('revealed');$('#act4After').inert=false;$('#act4After').setAttribute('aria-hidden','false');}
 if(right>=act5X+820){$('#act5Intro').classList.add('revealed');$('#act5Intro').inert=false;}
 timeline5.advance(right-act5X,$('#act5After').offsetLeft);
 if(timeline5.puzzleSeen&&!puzzles[5].done){puzzles[5].el.classList.add('revealed');puzzles[5].el.inert=false;}
 if(timeline5.afterSeen){$('#act5After').classList.add('revealed');$('#act5After').inert=false;$('#act5After').setAttribute('aria-hidden','false');}
 if(right>=act6X+4260&&!puzzles[6].done){puzzles[6].el.classList.add('revealed');puzzles[6].el.inert=false;sound.cue('brush',{once:'act6-brush'});}
 updateDance();updateSound(center);syncEndingVisibility();updateCultureForReading(center,right);
 const left2=act2X*scale-view.scrollLeft,right2=act3X*scale-view.scrollLeft;
 rain.region(left2,right2,scale);protectRain();rain.sampleBackground($('.act2-bg'));rain.set(timeline.isRaining(puzzles[2].done)&&right2>0&&left2<view.clientWidth);
 if(view.scrollLeft>80)$('#readCue').classList.remove('visible');
 if(litWord&&Math.abs(view.scrollLeft-glyphScrollLeft)>.5)hideGlyph();
}
function protectRain(){
 const sr=stage.getBoundingClientRect(),zones=[];
 for(const el of $$('.act2-line.revealed p')){
  const range=document.createRange();range.selectNodeContents(el);
  for(const r of range.getClientRects())if(r.right>0&&r.left<innerWidth&&r.bottom>sr.top&&r.top<sr.bottom)zones.push({left:r.left,top:r.top-sr.top,width:r.width,height:r.height});
 }
 for(const f of $$('.figure.active')){const r=f.getBoundingClientRect(),[x,y,w,h]=f.dataset.face.split(' ').map(Number);zones.push({left:r.left+r.width*x,top:r.top-sr.top+r.height*y,width:r.width*w,height:r.height*h});}
 const tools=$('.tools').getBoundingClientRect();zones.push({left:tools.left,top:tools.top-sr.top,width:tools.width,height:tools.height});rain.protect(zones);
}
function jump(where){
 help.close();hideGlyph();const vw=view.clientWidth/scale;
 const points={cover:0,act1:coverWidth+120,act2:act2X+actorX[0]+80-vw*.52,act3:act3X+250,act4:act4X+100,act5:act5X+200,act6:act6X+3970-vw*.2,puzzle1:progression.gates[0]/scale-vw/2,puzzle2:act2X+4555-vw*.5,puzzle3:act3X+3385-vw*.5,puzzle4:act4X+danceOptions.centerX-vw*.5,puzzle5:act5X+3000-vw*.5,puzzle6:act6X+4995-vw*.5,ending:endingScrollLeft()/scale};const x=points[where]??0;
 view.scrollTo({left:progression.clamp(x*scale,view.clientWidth,totalWidth*scale),behavior:motion.matches?'auto':'smooth'});
}
function renderPuzzle(p){
 $$('.loose',p.el).forEach(b=>{const used=p.model.slots.includes(b.dataset.piece);b.classList.toggle('used',used);b.disabled=used||p.done;b.setAttribute('aria-pressed',String(p.selected===b.dataset.piece));});
 $$('.target',p.el).forEach((b,i)=>{b.classList.toggle('filled',Boolean(p.model.slots[i]));b.disabled=p.done;b.classList.toggle('expected',p.selected!==null&&p.model.order[i]===p.selected);});
}
function finish(p){
 if(p.done||!progression.complete(p.id))return;p.done=true;p.selected=null;p.el.classList.add('solved');p.el.inert=true;hideGlyph();renderPuzzle(p);sound.cue('complete',{once:'complete-'+p.id,gain:.65});
 if(p.id===1){sound.cue('warmth',{delay:.3,once:'sunrise'});sound.cue('straw',{delay:1,once:'straw'});document.body.classList.add('harvest');$('#dayLayer').setAttribute('aria-hidden','false');clearTimeout(doneTimer);doneTimer=setTimeout(()=>{const el=$('#afterStory');el.classList.add('revealed');el.inert=false;el.setAttribute('aria-hidden','false');},motion.matches?0:3700);}
 else if(p.id===3){sound.cue('warmth',{delay:.3,once:'door-warmth'});timeline3.complete();document.body.classList.add('act3-lit');$('#act3Bright').setAttribute('aria-hidden','false');$('#act3Dark').setAttribute('aria-hidden','true');}
 else if(p.id===4){sound.cue('ignite',{delay:.15,once:'ignite'});document.body.classList.add('act4-lit');setTorchLit(true);updateDance();}
 else if(p.id===5){
  timeline5.complete();document.body.classList.add('act5-open');$('#curtainBefore').setAttribute('aria-hidden','true');$('#curtainAfter').setAttribute('aria-hidden','false');
  sound.cue('curtain_wind',{delay:.1,once:'curtain-wind'});sound.cue('curtain_cloth',{once:'curtain-cloth'});sound.cue('baby_cry',{delay:motion.matches?.2:1.6,once:'baby-cry'});
  curtainDelay.start(motion.matches?4000:5400,()=>{if(!puzzles[5].done)return;if(timeline5.revealChild()){document.body.classList.add('act5-ready');sound.cue('baby_cloth',{once:'baby-cloth'});}$('#replay').hidden=false;update();});
  if(document.hidden)handleCurtainVisibility();
 }
 else if(p.id===6){
  document.body.classList.add('act6-done');
  clearTimeout(doneTimer);
  doneTimer=setTimeout(()=>{
   ending.open();
   if(view.scrollLeft+view.clientWidth>(act6X+4200)*scale)jump('ending');
  },motion.matches?0:1900);
 }
 updateGates();
 $('#hint'+p.id).textContent=puzzleNames[p.id]+'。';
 if(p.el.contains(document.activeElement))view.focus({preventScroll:true});update();
}
function accept(p,piece){
 if(p.done||p.id!==progression.unlocked+1)return;if(p.model.trySnap(piece,p.model.order.indexOf(piece))){sound.cue('snap',{once:'snap-'+p.id+'-'+piece});p.selected=null;renderPuzzle(p);$('#hint'+p.id).textContent=p.model.correct?puzzleNames[p.id]+'。':'再轻放下一个字形。';if(p.model.correct)finish(p);}
}
function reset(){
 clearTimeout(doneTimer);curtainDelay.reset();resetLesson();ending.reset();pausedCurtainAnimations.forEach(a=>a.cancel());pausedCurtainAnimations=[];previousSoundAct=0;sound.reset();hideGlyph();drag=null;pan=null;ghost.style.display='none';view.classList.remove('panning');document.body.classList.remove('harvest','started','act3-lit','act4-lit','act5-open','act5-ready','act6-done');
 progression.reset();cancelAnimationFrame(danceFrame);danceFrame=0;danceStamp=0;danceRig.reset();renderDance();setTorchLit(false);
 timeline.reset();timeline3.reset();timeline5.reset();puzzles.slice(1).forEach(p=>{p.model.reset();p.done=false;p.selected=null;p.el.classList.remove('revealed','solved');p.el.inert=true;renderPuzzle(p);});
 $$('.story').forEach(el=>{el.classList.remove('revealed');el.inert=true;});$$('.figure').forEach(f=>f.classList.remove('active'));
 $('#dayLayer').setAttribute('aria-hidden','true');$('#afterStory').setAttribute('aria-hidden','true');$('#act3After').setAttribute('aria-hidden','true');$('#act3Bright').setAttribute('aria-hidden','true');$('#act3Dark').setAttribute('aria-hidden','false');$('#act4After').setAttribute('aria-hidden','true');$('#act4Bright').setAttribute('aria-hidden','true');$('#act4Dark').setAttribute('aria-hidden','false');$('#act5After').setAttribute('aria-hidden','true');$('#curtainBefore').setAttribute('aria-hidden','false');$('#curtainAfter').setAttribute('aria-hidden','true');$('#replay').hidden=true;
 $('#hint1').textContent='将散落的字形，放回微光里。';$('#hint2').textContent='把散落的字形，轻放到桥洞的微光里。';$('#hint3').textContent='将字形轻放到牵手下方的微光里。';
 $('#hint4').textContent='轻点字形，或把它放到微光附近。';$('#hint5').textContent='轻点字形，或轻放到微光处。';$('#hint6').textContent='轻点字形，或轻放到纸面的微光里。';updateGates();progress=0;view.scrollLeft=0;update();view.focus({preventScroll:true});
}

view.addEventListener('scroll',()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(update);},{passive:true});
view.addEventListener('wheel',e=>{if(e.ctrlKey||help.open||referencesDialog.open||drag)return;const k=e.deltaMode===1?18:e.deltaMode===2?view.clientWidth:1,d=(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)*k;if(d){e.preventDefault();view.scrollLeft+=d;}},{passive:false});
/* Taps retain their glyph; touch movement is handled by native scrolling. */
function showTappedGlyph(word){
 showGlyph(word);
 if(litWord!==word)return;
 pinnedGlyph=true;
 clearTimeout(tipTimer);
 tipTimer=setTimeout(hideGlyph,5000);
}
view.addEventListener('pointerdown',e=>{
 const word=e.target.closest('.glyph-word');if(e.button!==0||e.pointerType==='touch'||e.target.closest('.puzzle')||(e.target.closest('button,a[href]')&&!word))return;
 hideGlyph();pan={x:e.clientX,left:view.scrollLeft,id:e.pointerId,word,moved:false};if(!word)view.setPointerCapture(e.pointerId);
});
view.addEventListener('pointermove',e=>{if(!pan||pan.id!==e.pointerId)return;if(!pan.moved&&Math.abs(e.clientX-pan.x)>6){pan.moved=true;hideGlyph();view.setPointerCapture(e.pointerId);view.classList.add('panning');}if(pan.moved)view.scrollLeft=pan.left-(e.clientX-pan.x);});
function stopPan(e){if(e.type==='lostpointercapture'&&e.target!==view)return;if(!pan||pan.id!==e.pointerId)return;const p=pan;pan=null;if(view.hasPointerCapture(e.pointerId))view.releasePointerCapture(e.pointerId);view.classList.remove('panning');if(p.moved){noClick=true;setTimeout(()=>{noClick=false;},120);}else if(p.word&&e.type==='pointerup')showGlyph(p.word);}
['pointerup','pointercancel','lostpointercapture'].forEach(e=>view.addEventListener(e,stopPan));
for(const p of puzzles.slice(1)){
 p.el.addEventListener('click',e=>{if(noClick||p.done)return;const b=e.target.closest('.loose'),t=e.target.closest('.target');if(b)accept(p,b.dataset.piece);if(t&&p.selected)accept(p,p.selected);});
 p.el.addEventListener('pointerdown',e=>{const b=e.target.closest('.loose');if(!b||b.disabled||p.done||e.button!==0)return;e.stopPropagation();hideGlyph();drag={p,piece:b.dataset.piece,source:b,x:e.clientX,y:e.clientY,id:e.pointerId,moving:false};b.setPointerCapture(e.pointerId);});
 p.el.addEventListener('pointermove',e=>{
  const d=drag;if(!d||d.id!==e.pointerId)return;
  if(!d.moving&&Math.hypot(e.clientX-d.x,e.clientY-d.y)>6){d.moving=true;ghost.replaceChildren();const img=new Image();img.src=p.sources[d.piece];ghost.append(img);const r=d.source.getBoundingClientRect();ghost.style.width=r.width+'px';ghost.style.height=r.height+'px';ghost.style.display='block';d.source.classList.add('dragging');}
  if(!d.moving)return;e.preventDefault();ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';
  const r=$('.landing',p.el).getBoundingClientRect(),m=Math.max(100,view.clientWidth*.075),hot=e.clientX>=r.left-m&&e.clientX<=r.right+m&&e.clientY>=r.top-m&&e.clientY<=r.bottom+m;
  $$('.target',p.el).forEach((t,i)=>t.classList.toggle('hovered',hot&&p.model.order[i]===d.piece));
  if(e.clientX<35)view.scrollLeft-=10;else if(e.clientX>innerWidth-35)view.scrollLeft+=10;
 });
 p.el.addEventListener('pointerup',e=>endDrag(e));p.el.addEventListener('pointercancel',e=>endDrag(e,true));p.el.addEventListener('lostpointercapture',e=>{if(drag)endDrag(e,true);});
}
function endDrag(e,cancelled=false){
 const d=drag;if(!d||d.id!==e.pointerId)return;drag=null;ghost.style.display='none';d.source.classList.remove('dragging');$$('.target',d.p.el).forEach(t=>t.classList.remove('hovered'));
 if(d.source.hasPointerCapture(e.pointerId))d.source.releasePointerCapture(e.pointerId);
 if(!d.moving)return;noClick=true;setTimeout(()=>{noClick=false;},120);
 const r=$('.landing',d.p.el).getBoundingClientRect(),m=Math.max(100,view.clientWidth*.075);
 if(!cancelled&&d.p.model.snapInRegion(d.piece,{x:e.clientX,y:e.clientY},r,m)){sound.cue('snap',{once:'snap-'+d.p.id+'-'+d.piece});d.p.selected=null;renderPuzzle(d.p);$('#hint'+d.p.id).textContent='再轻放下一个字形。';if(d.p.model.correct)finish(d.p);}
}

document.addEventListener('pointerover',e=>{
 if(e.pointerType==='touch'||drag||pan||help.open||referencesDialog.open)return;
 const word=e.target.closest('.glyph-word');
 if(word){showGlyph(word);return;}
 const piece=e.target.closest('.loose:not(:disabled)');
 if(piece&&!piece.contains(e.relatedTarget))sound.cue('glint',{gain:.43});
});
document.addEventListener('pointerout',e=>{if(e.pointerType==='touch'||pinnedGlyph)return;const w=e.target.closest('.glyph-word');if(w===litWord&&!w?.contains(e.relatedTarget))hideGlyph();});
document.addEventListener('focusin',e=>{if(e.target.matches('.glyph-word'))showGlyph(e.target);});document.addEventListener('focusout',e=>{if(e.target===litWord&&!pinnedGlyph)hideGlyph();});
document.addEventListener('click',e=>{
 if(noClick)return;
 const w=e.target.closest('.glyph-word');
 if(!w){if(pinnedGlyph)hideGlyph();return;}
 if(e.pointerType==='touch'||e.pointerType==='pen'||pinnedGlyph||matchMedia('(hover: none)').matches)showTappedGlyph(w);
 else showGlyph(w);
});
document.addEventListener('click',e=>{
 const button=e.target.closest('button');
 if(!noClick&&button&&!button.disabled&&button.id!=='sound'&&
    button.matches('.tool,.view-options button,.help-links button,.close-dialog,.replay')){
  sound.cue('tap',{gain:.70});
 }
},{capture:true});
$('#help').addEventListener('click',()=>{hideGlyph();help.showModal();});$('#closeHelp').addEventListener('click',()=>help.close());
help.addEventListener('click',e=>{const r=help.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)help.close();});
$('#fit').addEventListener('click',()=>setMode(!fullArt));$('#letterbox').addEventListener('click',()=>setMode(false));$('#immersive').addEventListener('click',()=>setMode(true));
$('#fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen?.();}catch{}});
$('#home').addEventListener('click',()=>jump('cover'));$('#toAct1').addEventListener('click',()=>jump('act1'));$('#toAct2').addEventListener('click',()=>jump('act2'));$('#toAct3').addEventListener('click',()=>jump('act3'));$('#toAct4').addEventListener('click',()=>jump('act4'));$('#toAct5').addEventListener('click',()=>jump('act5'));$('#toAct6').addEventListener('click',()=>jump('act6'));
$('#restart').addEventListener('click',()=>{help.close();reset();});$('#replay').addEventListener('click',reset);
document.addEventListener('keydown',e=>{
 if($('#book').inert||e.target.closest?.('input,select,textarea,[contenteditable=true],.culture-band'))return;
 if(e.key==='Escape')hideGlyph();if(help.open||lessonDialog.open||referencesDialog.open||e.altKey||e.metaKey||e.ctrlKey)return;
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();view.scrollBy({left:(e.key==='ArrowRight'?1:-1)*view.clientWidth*.6,behavior:motion.matches?'auto':'smooth'});}
 if(e.key==='Home'){e.preventDefault();jump('cover');}
 if(e.key==='End'){e.preventDefault();jump(puzzles[6].done&&ending.phase!=='locked'?'ending':'puzzle'+Math.min(6,progression.unlocked+1));}
});
document.addEventListener('visibilitychange',handleSceneVisibility);document.addEventListener('visibilitychange',handleCurtainVisibility);motion.addEventListener('change',updateDance);
$$('.story,.puzzle').forEach(el=>{el.inert=true;});puzzles.slice(1).forEach(renderPuzzle);
renderTorch();new ResizeObserver(layout).observe(document.documentElement);layout();document.fonts.ready.then(()=>{if(litWord)showGlyph(litWord);});
async function finishBoot(){
 const started=globalThis.XINGQI_BOOT_STARTED??performance.now(),screen=$('#loadingScreen');
 if(globalThis.XINGQI_LOW_MEMORY){
  await Promise.allSettled([imageWindow.ready(),document.fonts.ready]);
  void sound.prepare();
 }else{
  const imageTasks=Array.from(document.images).filter(img=>img.src&&!img.classList.contains('ending-slide')).map(img=>typeof img.decode==='function'?img.decode().catch(()=>{}):Promise.resolve());
  void sound.start();
  await Promise.allSettled([Promise.all(imageTasks),document.fonts.ready]);
 }
 const wait=Math.max(0,650-(performance.now()-started));if(wait)await new Promise(resolve=>setTimeout(resolve,wait));
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 screen.dataset.loadedAt=performance.now().toFixed(1);screen.classList.add('done');screen.setAttribute('aria-hidden','true');$('#book').inert=false;$('#book').setAttribute('aria-busy','false');
 $('#readCue').classList.add('visible');cueTimer=setTimeout(()=>$('#readCue').classList.remove('visible'),7000);
}
finishBoot();
})();
