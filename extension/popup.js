const $ = selector => document.querySelector(selector);
const status = $('#status');
const statusText = $('#statusText');
const connection = $('#connection');
const message = $('#pairMessage');
const form = $('#pairForm');
const list = $('#list');
const summary = $('#summary');
const listMessage = $('#listMessage');
const refreshButton = $('#refresh');
const search = $('#search');
let notebooks = [];
let origin = 'https://notebook.google.com';
let firstStatus = true;
let loading = false;
let readError = '';
let lastRead = false;

async function refreshStatus() {
  try {
    const s = await chrome.runtime.sendMessage({type:'status'});
    status.className = 'status' + (s.paired ? ' connected' : s.connecting ? ' waiting' : '');
    statusText.textContent = s.paired ? 'Connected' : s.connecting ? 'Connecting' : 'Not connected';
    if (firstStatus && !s.paired && !s.connecting) connection.open = true;
    firstStatus = false;
  } catch {
    status.className = 'status';
    statusText.textContent = 'Unavailable';
  }
}
function render() {
  list.replaceChildren();
  const query = search.value.trim().toLocaleLowerCase();
  const items = notebooks.filter(item => !query || (item.title || '').toLocaleLowerCase().includes(query) || item.id.toLowerCase().includes(query));
  if (!lastRead && !readError) {
    summary.textContent = 'Reading your dashboard…';
  } else if (readError) {
    summary.textContent = 'Dashboard unavailable';
  } else {
    const titled = notebooks.filter(item => Boolean(item.title)).length;
    summary.textContent = query ? items.length+' of '+notebooks.length+' matching' : notebooks.length+' notebooks · '+titled+'/'+notebooks.length+' titles';
  }
  listMessage.hidden = items.length > 0;
  listMessage.textContent = readError || (query ? 'No notebooks match your search.' : loading ? 'Reading your dashboard…' : 'Open your Google Notebook dashboard in Chrome, then choose Refresh.');
  for (const item of items) {
    const row = document.createElement('article');
    row.className = 'notebook';
    const icon = document.createElement('span');
    icon.className = 'book-icon'; icon.setAttribute('aria-hidden','true'); icon.textContent = (item.title || 'N').trim().slice(0,1).toUpperCase() || 'N';
    const info = document.createElement('div');
    info.style.minWidth = '0';
    const link = document.createElement('a');
    link.className = 'book-title'; link.textContent = item.title || 'Title unavailable';
    link.title = item.title || item.id;
    link.href = origin+'/notebook/'+encodeURIComponent(item.id);
    link.target = '_blank'; link.rel = 'noopener noreferrer';
    const id = document.createElement('span');
    id.className = 'book-id'; id.textContent = item.id.slice(0,8)+'…'; id.title = item.id;
    const copy = document.createElement('button');
    copy.className = 'copy-id'; copy.type = 'button'; copy.textContent = 'Copy ID';
    copy.setAttribute('aria-label','Copy notebook ID for '+(item.title || item.id));
    copy.addEventListener('click',async () => {
      try { await navigator.clipboard.writeText(item.id); copy.textContent = 'Copied'; }
      catch { copy.textContent = 'Unavailable'; }
      setTimeout(()=>copy.textContent='Copy ID',1800);
    });
    info.append(link,id); row.append(icon,info,copy); list.append(row);
  }
}
async function loadNotebooks() {
  if(loading)return;
  loading=true; readError=''; refreshButton.disabled=true; refreshButton.textContent='Reading…'; render();
  try {
    const r=await chrome.runtime.sendMessage({type:'listDashboard'});
    if(r?.error) throw new Error(r.error);
    if(!Array.isArray(r?.items)) throw new Error('No dashboard response.');
    notebooks=r.items.filter(item => /^[A-Za-z0-9_-]{10,128}$/.test(item.id || '')).map(item=>({id:item.id,title:typeof item.title==='string'?item.title:null}));
    if(['https://notebook.google.com','https://notebooklm.google.com'].includes(r.origin)) origin=r.origin;
  } catch(error) { notebooks=[]; readError=String(error.message).slice(0,240); }
  finally { loading=false; lastRead=true; refreshButton.disabled=false; refreshButton.textContent='Refresh'; render(); }
}
form.addEventListener('submit', async event => {
  event.preventDefault(); const key=$('#key');
  try {
    const response=await chrome.runtime.sendMessage({type:'pair',key:key.value.trim(),port:Number($('#port').value)});
    key.value=''; message.textContent=response?.ok?'Pairing requested. Waiting for the local server.':response?.error||'Pairing failed.';
    await refreshStatus();
  } catch { message.textContent='Unable to contact the extension worker.'; }
});
$('#pairFile').addEventListener('change',async event=>{
  try {
    const file=event.target.files?.[0];
    if(!file || file.size>4096)throw new Error('Select the small local pairing file.');
    const {token,port}=JSON.parse(await file.text());
    if(!/^[A-Za-z0-9_-]{40,100}$/.test(token||'')||!Number.isInteger(port)||port<1024||port>65535)throw new Error('Invalid pairing file.');
    $('#key').value=token; $('#port').value=port; message.textContent='Pairing file loaded. Choose Pair with local server.';
  } catch(error) { message.textContent=error.message; }
  finally { event.target.value=''; }
});
$('#disconnect').addEventListener('click',async()=>{
  await chrome.runtime.sendMessage({type:'disconnect'});message.textContent='Local pairing forgotten.';await refreshStatus();
});
refreshButton.addEventListener('click',loadNotebooks);
search.addEventListener('input',render);
void refreshStatus(); void loadNotebooks(); setInterval(refreshStatus,1000);
