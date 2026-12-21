'use strict';

const STORAGE_KEY = 'pc-qa-tracker-v1';
const STATUSES = ['New', 'Shortlisted', 'Applied', 'Interview', 'Offer', 'Rejected', 'Withdrawn'];
const CLOSED = new Set(['Offer', 'Rejected', 'Withdrawn']);
const ACTIVE = new Set(['Applied', 'Interview']);
const FIELD_NAMES = ['company', 'title', 'location', 'workMode', 'status', 'fit', 'postedDate', 'appliedDate', 'followUpDate', 'compensation', 'url', 'matchedSkills', 'gaps', 'notes'];
const $ = id => document.getElementById(id);
let jobs = [];
let view = 'all';
let editingId = null;
let toastTimer;

function today() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
}
function text(value) { return Array.isArray(value) ? value.map(text).join(', ') : typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''; }
function date(value) {
  const s = text(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  const parsed = new Date(s + 'T00:00:00Z');
  return !isNaN(parsed) && parsed.toISOString().slice(0, 10) === s ? s : '';
}
function safeUrl(value) {
  try { const url = new URL(text(value)); return ['http:', 'https:'].includes(url.protocol) ? url.href : ''; }
  catch { return ''; }
}
function id() { return globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2); }
function normalize(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const company = text(raw.company), title = text(raw.title || raw.role || raw.jobTitle);
  if (!company || !title) return null;
  const fit = Number(raw.fit ?? raw.fitScore);
  const status = STATUSES.find(s => s.toLowerCase() === text(raw.status).toLowerCase()) || 'New';
  return {
    id: text(raw.id) || id(), company, title, location: text(raw.location), workMode: text(raw.workMode),
    status, availability: text(raw.availability) === 'Unavailable' ? 'Unavailable' : '', availabilityNote: text(raw.availabilityNote), fit: Number.isInteger(fit) && fit >= 1 && fit <= 5 ? fit : '',
    postedDate: date(raw.postedDate), appliedDate: date(raw.appliedDate), followUpDate: date(raw.followUpDate),
    compensation: text(raw.compensation || raw.salary), url: safeUrl(raw.url || raw.link || raw.applicationLink),
    matchedSkills: text(raw.matchedSkills), gaps: text(raw.gaps || raw.criticalGaps), notes: text(raw.notes),
    updatedAt: text(raw.updatedAt) || new Date().toISOString()
  };
}
function persist(next) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); jobs = next; render(); return true; }
  catch { notify('Could not save. Browser storage may be unavailable or full. Export your data before closing.'); return false; }
}
function readStorage() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(data)) throw new Error('Invalid local storage');
    jobs = data.map(normalize).filter(Boolean);
  } catch { notify('Stored data could not be read. Import a backup to recover it.'); }
}
function key(job) {
  const url = job.url;
  if (url) {
    const parsed = new URL(url);
    // Preserve query parameters such as Greenhouse job IDs, omit only known tracking parameters.
    [...parsed.searchParams.keys()].forEach(k => { if (/^utm_|^(trk|trackingId|refId)$/i.test(k)) parsed.searchParams.delete(k); });
    parsed.hash = '';
    return parsed.href.replace(/\/$/, '');
  }
  return '';
}
function descriptor(job) { return [job.company, job.title, job.location].map(s => s.toLowerCase().replace(/\s+/g, ' ').trim()).join('|'); }
function sameJob(a, b) {
  const ka = key(a), kb = key(b);
  return a.id === b.id || (ka && kb && ka === kb) || ((!ka || !kb) && descriptor(a) === descriptor(b));
}
function isDue(job) { return ACTIVE.has(job.status) && job.followUpDate && job.followUpDate <= today(); }
function inView(job) {
  if (view === 'all') return true;
  if (view === 'New') return job.availability !== 'Unavailable' && ['New', 'Shortlisted'].includes(job.status);
  if (view === 'closed') return CLOSED.has(job.status);
  if (view === 'followups') return isDue(job);
  return job.status === view;
}
function notify(message) {
  clearTimeout(toastTimer);
  $('toast').textContent = message; $('toast').hidden = false;
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 5500);
}
function node(tag, content, cls) {
  const el = document.createElement(tag);
  if (content !== undefined) el.textContent = content;
  if (cls) el.className = cls;
  return el;
}
function formatDate(value) {
  return value ? new Date(value + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
}
function cell(row, value, cls) { row.append(node('td', value, cls)); }
function render() {
  $('totalCount').textContent = jobs.length;
  $('newCount').textContent = jobs.filter(j => j.availability !== 'Unavailable' && ['New', 'Shortlisted'].includes(j.status)).length;
  $('appliedCount').textContent = jobs.filter(j => j.status === 'Applied').length;
  $('interviewCount').textContent = jobs.filter(j => j.status === 'Interview').length;
  $('followupCount').textContent = jobs.filter(isDue).length;
  $('viewTitle').textContent = ({all:'All opportunities', New:'New & shortlisted', Applied:'Applied jobs', Interview:'Interviews', followups:'Follow-ups due', closed:'Closed applications'})[view] || view;
  document.querySelectorAll('.nav').forEach(n => n.classList.toggle('active', n.dataset.view === view));
  const query = $('search').value.toLowerCase().trim(), status = $('statusFilter').value, sort = $('sort').value;
  const visible = jobs.filter(j => inView(j) && (!status || j.status === status) && (!query || [j.company,j.title,j.location,j.matchedSkills,j.notes].join(' ').toLowerCase().includes(query)));
  visible.sort((a,b) => {
    if (sort === 'fit') return Number(b.fit) - Number(a.fit);
    if (sort === 'posted') return b.postedDate.localeCompare(a.postedDate);
    if (sort === 'followup') return (a.followUpDate || '9999').localeCompare(b.followUpDate || '9999');
    return b.updatedAt.localeCompare(a.updatedAt);
  });
  $('resultCount').textContent = visible.length + (visible.length === 1 ? ' job' : ' jobs');
  $('jobRows').replaceChildren();
  for (const job of visible) {
    const tr = node('tr');
    const company = node('td'); company.append(node('strong',job.company),node('small',job.title)); if (job.availability === 'Unavailable') { const flag=node('small','Listing unavailable','due');flag.title=job.availabilityNote;company.append(flag); } tr.append(company);
    cell(tr, [job.location,job.workMode].filter(Boolean).join(' · ') || '—');
    cell(tr, job.fit ? job.fit + '/5' : '—','fit');
    const statusCell = node('td'); statusCell.append(node('span',job.status,'pill ' + job.status.toLowerCase())); tr.append(statusCell);
    cell(tr,formatDate(job.postedDate)); cell(tr,formatDate(job.appliedDate)); cell(tr,formatDate(job.followUpDate),isDue(job)?'due':'');
    const actions = node('td'), inner = node('div',undefined,'row-actions');
    if (job.url && job.availability !== 'Unavailable') { const link = node('a','Open'); link.href=job.url; link.target='_blank'; link.rel='noopener noreferrer'; inner.append(link); }
    const edit = node('button','Edit'); edit.type='button'; edit.addEventListener('click',()=>openForm(job)); inner.append(edit);
    const remove = node('button','Delete','delete'); remove.type='button'; remove.addEventListener('click',()=>{if(confirm('Delete ' + job.title + ' at ' + job.company + '?')) { if(persist(jobs.filter(j=>j.id!==job.id))) notify('Job deleted.'); }}); inner.append(remove);
    actions.append(inner);tr.append(actions);$('jobRows').append(tr);
  }
  $('empty').hidden = !!visible.length;
  $('emptyTitle').textContent = jobs.length ? 'No matching jobs' : 'No jobs tracked yet';
  $('emptyText').textContent = jobs.length ? 'Try a different view or clear the filters.' : 'Add a job manually or import results from your QA Job Scout.';
  $('emptyAdd').textContent = jobs.length ? 'Add another job' : 'Add your first job';
}
function openForm(job) {
  editingId = job?.id || null;
  $('jobForm').reset();
  $('formTitle').textContent = job ? 'Edit job' : 'Add job';
  for (const field of FIELD_NAMES) $('jobForm').elements[field].value = job?.[field] ?? (field === 'status' ? 'New' : '');
  $('jobDialog').showModal();
}
function closeForm() { $('jobDialog').close(); editingId = null; }
function changeView(newView) {
  view = newView; $('statusFilter').value = ''; $('search').value = ''; render();
}
function exportData() {
  const blob = new Blob([JSON.stringify({ schemaVersion:1, exportedAt:new Date().toISOString(), jobs },null,2)],{type:'application/json'});
  const url = URL.createObjectURL(blob), a = node('a'); a.href=url; a.download='qa-job-tracker-'+today()+'.json'; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  notify('Backup exported. Keep it somewhere private.');
}
async function importData(file) {
  try {
    if(file.size > 10*1024*1024) throw new Error('File exceeds 10 MB.');
    const content = JSON.parse(await file.text());
    const records = Array.isArray(content) ? content : content?.jobs;
    if (!Array.isArray(records)) throw new Error('Expected a JSON array or an object with a jobs array.');
    const next = [...jobs]; let added=0, duplicates=0, skipped=0;
    for(const raw of records) {
      const incoming = normalize(raw);
      if(!incoming) {skipped++; continue;}
      if(next.some(existing=>sameJob(existing,incoming))) {duplicates++;continue;}
      next.push(incoming); added++;
    }
    if (persist(next)) notify('Import: '+added+' added, '+duplicates+' existing kept, '+skipped+' invalid skipped.');
  } catch(e){notify('Import failed: '+e.message);}
}

const SCOUT_SEEN_KEY = 'pc-qa-tracker-scout-seen-v1';
let scoutSyncPending = false;
async function syncScoutFeed() {
  if (scoutSyncPending) return;
  scoutSyncPending = true;
  try {
    const response = await fetch(new URL('jobs-feed.json', document.baseURI), {cache:'no-store'});
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    if (!Array.isArray(data.jobs)) throw new Error('Invalid scout feed');
    let seen;
    try { const saved = JSON.parse(localStorage.getItem(SCOUT_SEEN_KEY) || '[]'); seen = new Set(Array.isArray(saved) ? saved : []); }
    catch { seen = new Set(); }
    readStorage();
    const next = [...jobs];
    let added = 0, availabilityChanged = 0;
    for (const raw of data.jobs) {
      // Treat every feed record as a new prospect, never as an application update.
      if (!raw || typeof raw.id !== 'string' || !raw.id.startsWith('scout:')) continue;
      const incoming = normalize({...raw, status:'New', appliedDate:'', followUpDate:''});
      if (!incoming || !incoming.url) continue;
      const index = next.findIndex(existing => sameJob(existing, incoming));
      if (index >= 0) {
        const existing = next[index];
        // Only change the public listing availability, never local application history or custom links.
        if (key(existing) === key(incoming) && (existing.availability !== incoming.availability || existing.availabilityNote !== incoming.availabilityNote)) {
          next[index] = {...existing, availability:incoming.availability, availabilityNote:incoming.availabilityNote}; availabilityChanged++;
        }
      } else if (!seen.has(incoming.id) && incoming.availability !== 'Unavailable') { next.push(incoming); added++; }
      if (index >= 0 || incoming.availability !== 'Unavailable') seen.add(incoming.id);
    }
    if ((added || availabilityChanged) && !persist(next)) return;
    localStorage.setItem(SCOUT_SEEN_KEY, JSON.stringify([...seen]));
    if (added || availabilityChanged) notify('QA Job Scout: ' + added + ' new, ' + availabilityChanged + ' availability updates.');
  } catch { notify('Scout feed unavailable. Your existing applications are unchanged.'); }
  finally { scoutSyncPending = false; }
}

for (const status of STATUSES) {
  $('statusFilter').append(new Option(status,status));
  $('jobForm').elements.status.append(new Option(status,status));
}
document.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>changeView(button.dataset.view)));
for(const event of ['input','change']) $('search').addEventListener(event,render);
$('statusFilter').addEventListener('change',render);$('sort').addEventListener('change',render);
$('add').addEventListener('click',()=>openForm());$('emptyAdd').addEventListener('click',()=>openForm());
$('closeDialog').addEventListener('click',closeForm);$('cancel').addEventListener('click',closeForm);
$('jobForm').elements.status.addEventListener('change',e=>{const field=$('jobForm').elements.appliedDate;if(e.target.value==='Applied'&&!field.value)field.value=today();});
$('jobForm').addEventListener('submit',event=>{
  event.preventDefault(); const data=Object.fromEntries(new FormData(event.target));
  const previous=jobs.find(j=>j.id===editingId);
  const availability=safeUrl(data.url)===previous?.url ? {availability:previous.availability,availabilityNote:previous.availabilityNote} : {};
  const record=normalize({...data,...availability,id:editingId || id(),updatedAt:new Date().toISOString()});
  if(!record){notify('Provide a company and role.');return;}
  if(data.url && !record.url){notify('Application link must be HTTP or HTTPS.');return;}
  if(record.status==='Applied'&&!record.appliedDate)record.appliedDate=today();
  const next=jobs.filter(j=>j.id!==editingId);
  if(next.some(j=>sameJob(j,record))){notify('A matching job already exists. Edit that record instead.');return;}
  next.push(record); if(persist(next)){closeForm();notify('Job saved.');}
});
$('import').addEventListener('click',()=>$('fileInput').click());
$('fileInput').addEventListener('change',async e=>{if(e.target.files[0])await importData(e.target.files[0]);e.target.value='';});
$('export').addEventListener('click',exportData);
window.addEventListener('storage',e=>{if(e.key===STORAGE_KEY){readStorage();render();}});
readStorage();
render();
void syncScoutFeed();
window.addEventListener('focus', () => void syncScoutFeed());
