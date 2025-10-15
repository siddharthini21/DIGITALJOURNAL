
/* Full single-file UI logic
   - users & journal in localStorage
   - analyze mood by keywords (>7 moods)
   - graph with Chart.js animations
   - games, stories, therapist/help options
*/

const $ = sel => document.querySelector(sel);
const $$ = sel => document.querySelectorAll(sel);

// screens
const auth = $('#auth'), journal = $('#journal'), moodScreen = $('#moodScreen'), graph = $('#graph'), games = $('#games'), stories = $('#stories');
const userLabel = $('#userLabel');
const usernameInput = $('#username'), passwordInput = $('#password');
const authError = $('#auth-error');

const entryDate = $('#entryDate'), entryDay = $('#entryDay'), entryText = $('#entryText');
const analyzeBtn = $('#analyzeBtn'), saveBtn = $('#saveBtn'), exportBtn = $('#exportBtn');
const moodTitle = $('#moodTitle'), emojiBig = $('#emojiBig'), moodQuote = $('#moodQuote');
const shareBtn = $('#shareBtn'), talkFamily = $('#talkFamily'), talkFriend = $('#talkFriend'), therapistBtn = $('#therapistBtn'), backToJournal = $('#backToJournal');

const toGraph = $('#toGraph'), toGames = $('#toGames'), toStories = $('#toStories'), logout = $('#logout');
const backFromGraph = $('#backFromGraph'), downloadSummary = $('#downloadSummary');
const toGamesBtn = $('#toGames');
const toStoriesBtn = $('#toStories');

// games
const xoBoard = $('#xoBoard'), resetXO = $('#resetXO');
const missingArea = $('#missingArea'), nextMissing = $('#nextMissing');
const breathAnim = $('#breathAnim'), startBreath = $('#startBreath');

// stories
const storyArea = $('#storyArea'), nextStory = $('#nextStory');

// chart
const moodChartCanvas = $('#moodChart'), legendDiv = $('#legend');
let moodChart = null;

// app state
let CURRENT_USER = null;

// localStorage helpers
const usersKey = 'mw_users_v2', journalKey = 'mw_journal_v2';
function getUsers(){ return JSON.parse(localStorage.getItem(usersKey) || '{}'); }
function saveUsers(u){ localStorage.setItem(usersKey, JSON.stringify(u)); }
function getJournal(){ return JSON.parse(localStorage.getItem(journalKey) || '{}'); }
function saveJournal(j){ localStorage.setItem(journalKey, JSON.stringify(j)); }

// ---------- auth ----------
$('#loginBtn').addEventListener('click', ()=>{
  const u = usernameInput.value.trim(), p = passwordInput.value;
  if(!u||!p){ authError.textContent = 'Enter username & password'; return; }
  const users = getUsers();
  if(users[u]){
    if(users[u] === p){ authError.textContent = ''; loginSuccess(u); }
    else { authError.textContent = 'Incorrect password!'; }
  } else { authError.textContent = 'User not found. Use Sign up.'; }
});

$('#signupBtn').addEventListener('click', ()=>{
  const u = usernameInput.value.trim(), p = passwordInput.value;
  if(!u||!p){ authError.textContent = 'Choose username & password'; return; }
  const users = getUsers();
  if(users[u]){ authError.textContent = 'User exists. Login.'; return; }
  users[u] = p; saveUsers(users); authError.textContent=''; loginSuccess(u);
});

function showScreen(s){
  [auth, journal, moodScreen, graph, games, stories].forEach(x=>x.classList.remove('show-screen'));
  s.classList.add('show-screen');
}

function loginSuccess(user){
  CURRENT_USER = user;
  userLabel.textContent = user;
  // prefill date/day
  entryDate.value = new Date().toISOString().slice(0,10);
  const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  entryDay.value = days[new Date().getDay()];
  usernameInput.value = ''; passwordInput.value = '';
  // animate to journal
  showScreen(journal);
  renderChart();
}

// logout
logout.addEventListener('click', ()=>{
  CURRENT_USER = null; showScreen(auth);
});

// ---------- mood analyzer ----------
function analyzeMoodText(text){
  text = (text||'').toLowerCase();
  const rules = [
    {tags:['happy','joy','excited','glad','great','awesome','yay'],'m':'Happy','e':'😄'},
    {tags:['sad','lonely','depressed','unhappy','cry'],'m':'Sad','e':'😢'},
    {tags:['angry','mad','furious','irritat','pissed'],'m':'Angry','e':'😠'},
    {tags:['anxious','nervous','panic','worried','scared'],'m':'Anxious','e':'😰'},
    {tags:['tired','exhausted','sleepy','drained'],'m':'Tired','e':'😴'},
    {tags:['calm','relaxed','peaceful','chill'],'m':'Calm','e':'😌'},
    {tags:['motivated','driven','energetic','determined'],'m':'Motivated','e':'💪'},
    {tags:['confused','lost','uncertain'],'m':'Confused','e':'🤔'},
    {tags:['guilty','ashamed'],'m':'Guilty','e':'😔'},
    {tags:['hopeful','optimistic'],'m':'Hopeful','e':'🌤️'}
  ];
  const scores = {};
  for(const r of rules) for(const k of r.tags) if(text.includes(k)) scores[r.m] = (scores[r.m]||0)+1;
  let best = {m:'Neutral', e:'😐', s:0};
  for(const r of rules){ const s = scores[r.m]||0; if(s>best.s) best={m:r.m,e:r.e,s}; }
  return best;
}

analyzeBtn.addEventListener('click', ()=>{
  const text = entryText.value.trim();
  if(!text) { alert('Write something to analyze'); return; }
  const res = analyzeMoodText(text);
  // quick popup mood preview then save screen
  showMoodResult(res, text);
});

// save
saveBtn.addEventListener('click', ()=>{
  if(!CURRENT_USER){ alert('Login first'); return; }
  const date = entryDate.value || new Date().toISOString().slice(0,10);
  const day = entryDay.value || '';
  const text = entryText.value.trim();
  if(!text){ alert('Write something before saving'); return; }
  const mood = analyzeMoodText(text);
  const j = getJournal();
  if(!j[CURRENT_USER]) j[CURRENT_USER] = [];
  j[CURRENT_USER].push({ id:Date.now(), date, day, text, mood:mood.m, emoji:mood.e });
  saveJournal(j);
  entryText.value = '';
  showMoodResult(mood, text);
  renderChart();
});

// export JSON
exportBtn.addEventListener('click', ()=>{
  if(!CURRENT_USER) return alert('Login first');
  const j = getJournal()[CURRENT_USER] || [];
  const blob = new Blob([JSON.stringify(j,null,2)], {type:'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${CURRENT_USER}_journal.json`; a.click();
});

// show mood result
function showMoodResult(res, entryText){
  emojiBig.textContent = res.e;
  moodTitle.textContent = `Mood Detected: ${res.m}`;
  moodQuote.textContent = getQuoteForMood(res.m);
  // animate emoji
  emojiBig.classList.remove('visible');
  setTimeout(()=> emojiBig.classList.add('visible'), 40);
  showScreen(moodScreen);
  // store recent temp where user can share etc.
  moodScreen.dataset.lastMood = res.m;
  moodScreen.dataset.lastEmoji = res.e;
  moodScreen.dataset.lastText = entryText||'';
}

// quotes per mood
function getQuoteForMood(m){
  const map = {
    Happy: "Shine on — enjoy the good vibes ✨",
    Sad: "It's okay to feel low. Be kind to yourself. 🌱",
    Angry: "Take a breath. This moment will pass. 💨",
    Anxious: "Ground yourself: 5 things you see, 4 you can touch... 🧘",
    Tired: "Rest is productive. Sleep is a reset. 😴",
    Calm: "You're doing fine. Keep this peace. 🌊",
    Motivated: "Small wins stack into power. Keep going. 💪",
    Confused: "One step at a time. Clarity comes with action. 🔎",
    Guilty: "Forgive — learn — move forward. ❤️",
    Hopeful: "Hold onto this light. You're moving forward. 🌤️",
    Neutral: "A quiet day is still a day lived."
  };
  return map[m] || "You're seen. Breathe. You're okay.";
}

// share / contact actions
shareBtn.addEventListener('click', ()=> {
  const text = moodScreen.dataset.lastText || '';
  if(!text) return alert('No entry to share');
  navigator.clipboard?.writeText(text).then(()=> alert('Entry copied — paste anywhere to share'));
});
talkFamily.addEventListener('click', ()=> alert('Try: "Can we talk? I want to share something that happened today."'));
talkFriend.addEventListener('click', ()=> alert('Try a short message: "Feeling a bit off — can we chat?"'));
therapistBtn.addEventListener('click', ()=> {
  const url = 'https://www.betterhelp.com/'; // suggestion
  if(confirm('Open therapist resources in your browser?')) window.open(url, '_blank');
});
backToJournal.addEventListener('click', ()=> showScreen(journal));

// ---------- chart ----------
function renderChart(){
  if(!CURRENT_USER) return;
  const data = getJournal()[CURRENT_USER] || [];
  const counts = {};
  data.forEach(d => counts[d.mood] = (counts[d.mood]||0)+1);
  const labels = Object.keys(counts).length ? Object.keys(counts) : ['Neutral'];
  const values = Object.keys(counts).length ? Object.values(counts) : [1];

  const colorMap = { Happy:'#34d399', Sad:'#60a5fa', Angry:'#ef4444', Anxious:'#fb923c', Tired:'#a78bfa', Calm:'#60a5fa', Motivated:'#fbbf24', Confused:'#94a3b8', Guilty:'#fb7185', Hopeful:'#34d399', Neutral:'#9ca3af' };
  const bg = labels.map(l => colorMap[l] || '#9ca3af');

  if(moodChart) moodChart.destroy();
  moodChart = new Chart(moodChartCanvas.getContext('2d'), {
    type:'bar',
    data:{ labels, datasets:[{ label:'Mood count', data:values, backgroundColor:bg, borderRadius:8 }]},
    options:{
      responsive:true, animation:{duration:800}, plugins:{legend:{display:false}}
    }
  });

  // legend
  legendDiv.innerHTML = '';
  labels.forEach(l=>{
    const el = document.createElement('div'); el.className='item';
    el.innerHTML = `<div style="width:12px;height:12px;background:${colorMap[l]||'#9ca3af'};border-radius:3px"></div><div style="margin-left:8px;font-weight:700">${l}</div>`;
    legendDiv.appendChild(el);
  });
}

// graph nav
toGraph.addEventListener('click', ()=>{ if(!CURRENT_USER) return alert('Login first'); showScreen(graph); renderChart(); });
backFromGraph.addEventListener('click', ()=> showScreen(journal));
downloadSummary.addEventListener('click', ()=> {
  if(!CURRENT_USER) return alert('Login first');
  const entries = getJournal()[CURRENT_USER] || [];
  let txt = `Summary for ${CURRENT_USER}\nTotal entries: ${entries.length}\n\n`;
  entries.forEach(e => txt += `Date: ${e.date} (${e.day})\nMood: ${e.mood} ${e.emoji}\n${e.text.substring(0,200)}\n---\n`);
  const blob = new Blob([txt], {type:'text/plain'}); const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `${CURRENT_USER}_summary.txt`; a.click();
});

// games logic
function initXO(){
  xoBoard.innerHTML = '';
  for(let i=0;i<9;i++){
    const cell = document.createElement('div'); cell.className='xo-cell'; cell.dataset.i=i; cell.textContent='';
    cell.addEventListener('click', xoClick); xoBoard.appendChild(cell);
  }
  window.xoState = Array(9).fill(null); window.xoTurn = 'X'; window.xoOver = false;
}
function xoClick(e){
  if(window.xoOver) return;
  const idx = +e.currentTarget.dataset.i;
  if(window.xoState[idx]) return;
  window.xoState[idx] = window.xoTurn; e.currentTarget.textContent = window.xoTurn;
  if(checkWin(window.xoState)) { alert(window.xoTurn + ' wins!'); window.xoOver=true; return; }
  window.xoTurn = window.xoTurn === 'X' ? 'O' : 'X';
}
function checkWin(s){
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  return lines.some(([a,b,c]) => s[a] && s[a]===s[b] && s[a]===s[c]);
}
$('#resetXO').addEventListener('click', initXO);

// missing letter
const words = ['breathe','sunshine','rainbow','coffee','journey','chocolate','friends','laughter'];
let missingIdx = 0;
function nextMissingWord(){
  const w = words[missingIdx % words.length];
  const remove = Math.floor(Math.random()*w.length);
  const hint = w.split('').map((ch,i)=> i===remove ? '_' : ch).join('');
  missingArea.textContent = `Guess: ${hint}   (answer: ${w})`;
  missingIdx++;
}
nextMissing.addEventListener('click', nextMissingWord);

// breathing relax
let breathingTimer = null;
startBreath.addEventListener('click', ()=>{
  if(breathingTimer) { clearInterval(breathingTimer); breathingTimer=null; breathAnim.textContent='Inhale'; return; }
  let phase = 0; const phases = ['Inhale','Hold','Exhale','Hold']; breathAnim.textContent = phases[phase];
  breathingTimer = setInterval(()=>{ phase = (phase+1)%phases.length; breathAnim.textContent = phases[phase]; }, 4000);
});

// stories
const storiesList = [
  "The Sun's Alarm: A lazy sun forgot to rise, so the moon did a tiny dance. The flowers were early and the birds clapped.",
  "The Shoe That Dreamed: One shoe wanted to be a boat. It floated on puddles telling fish jokes to surprised ducks.",
  "Tomato and the Moon: Tomato wanted to be redder. It shouted at the moon who rolled its eyes and gave a wink."
];
let storyIndex = 0;
function nextStoryFn(){ storyArea.textContent = storiesList[storyIndex % storiesList.length]; storyIndex++; }
nextStory.addEventListener('click', nextStoryFn);

// navigation
toGames.addEventListener('click', ()=>{ showScreen(games); });
$('#backFromGames').addEventListener('click', ()=> showScreen(journal));
toStories.addEventListener('click', ()=>{ showScreen(stories); nextStoryFn(); });
$('#backFromStories').addEventListener('click', ()=> showScreen(journal));

// init games and UI
initXO(); nextMissingWord();

// on load: show auth
window.addEventListener('load', ()=>{
  // if one user exists, prefill username
  const keys = Object.keys(getUsers());
  if(keys.length===1) usernameInput.value = keys[0];
  showScreen(auth);
});

// basic auto-login for dev (comment out in real use)
// if(getUsers()['demo']) { loginSuccess('demo'); }
