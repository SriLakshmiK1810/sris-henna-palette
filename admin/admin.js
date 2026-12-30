const $ = selector => document.querySelector(selector);
const loginSection = $('#login');
const dashboard = $('#dashboard');
const editor = $('#editor');
const state = { data: null, baseline: null, selectedId: null, isNew: false, dirty: false, busy: false, pendingDelete: [], noticeTimer: null, disabledControls: [], reviewStatus: 'pending', reviews: [], feedback: [] };

async function api(url, options = {}) {
  const response = await fetch(url, { credentials: 'same-origin', ...options });
  const body = response.status === 204 ? {} : await response.json();
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status}).`);
  return body;
}

function notify(kind, title, message, progress = null) {
  clearTimeout(state.noticeTimer);
  const notice = $('#notification');
  notice.className = `notification notice-${kind}`;
  $('#notice-title').textContent = title;
  $('#notice-message').textContent = message;
  const progressWrap = $('#notice-progress-wrap');
  progressWrap.classList.toggle('hidden', progress === null);
  if (progress !== null) {
    const value = Math.max(0, Math.min(100, Math.round(progress)));
    $('#notice-progress').value = value;
    $('#notice-progress-label').textContent = `${value}%`;
  }
  if (kind !== 'working') state.noticeTimer = setTimeout(() => notice.classList.add('hidden'), kind === 'error' ? 8000 : 4500);
}

function dismissNotice() {
  clearTimeout(state.noticeTimer);
  $('#notification').classList.add('hidden');
}

function setBusy(busy) {
  state.busy = busy;
  document.body.classList.toggle('is-busy', busy);
  if (busy) {
    state.disabledControls = [...document.querySelectorAll('button, input, select, textarea')]
      .filter(control => !control.disabled)
      .map(control => { control.disabled = true; return control; });
    return;
  }
  state.disabledControls.forEach(control => { control.disabled = false; });
  state.disabledControls = [];
}

async function runOperation(title, successMessage, action) {
  if (state.busy) return false;
  setBusy(true);
  notify('working', title, 'Please wait…', 0);
  try {
    const result = await action(value => notify('working', title, 'Working…', value));
    setBusy(false);
    if (result?.warning) notify('error', 'Saved with a cleanup issue', result.warning);
    else notify('success', title, successMessage);
    return true;
  } catch (error) {
    setBusy(false);
    notify('error', `${title} failed`, error.message || 'Please try again.');
    return false;
  }
}

function showLogin() {
  loginSection.classList.remove('hidden');
  dashboard.classList.add('hidden');
  $('#logout').classList.add('hidden');
}

function showDashboard(data) {
  state.data = data;
  state.baseline = structuredClone(data);
  loginSection.classList.add('hidden');
  dashboard.classList.remove('hidden');
  $('#logout').classList.remove('hidden');
  refreshCategoryOptions();
  renderOverview();
  renderList();
  loadCustomerData().catch(error => notify('error', 'Supabase data unavailable', error.message));
}

async function loadCustomerData() {
  const [reviews, feedback] = await Promise.all([api('/api/reviews'), api('/api/feedback')]);
  state.reviews = reviews; state.feedback = feedback;
  renderCustomerRecords(); renderAnalytics();
}

function renderCustomerRecords() {
  const root = $('#customer-records');
  if (!root) return;
  const isFeedback = state.reviewStatus === 'feedback';
  const records = isFeedback ? state.feedback : state.reviews.filter(item => item.status === state.reviewStatus);
  if (!records.length) { root.innerHTML = `<p class="admin-empty">No ${isFeedback ? 'feedback' : `${state.reviewStatus} reviews`} to show.</p>`; return; }
  root.innerHTML = records.map(item => {
    const design = item.design_catalog?.title || item.design_id || '';
    const date = new Date(item.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    return `<article class="customer-record"><div class="record-top"><div><strong>${escapeHtml(item.customer_name || 'Anonymous customer')}</strong><small>${escapeHtml(date)}${isFeedback ? ` · ${escapeHtml(item.feedback_type)}` : ` · ${escapeHtml(design)} · ${'★'.repeat(item.rating)}${'☆'.repeat(5-item.rating)}`}</small></div><span class="record-status">${isFeedback ? 'Feedback' : escapeHtml(item.status)}</span></div><p>${escapeHtml(item.comment)}</p><div class="record-actions">${!isFeedback && item.status !== 'approved' ? `<button class="primary" data-review-action="approved" data-id="${item.id}">Approve</button>` : ''}${!isFeedback && item.status !== 'rejected' ? `<button class="secondary" data-review-action="rejected" data-id="${item.id}">Reject</button>` : ''}<button class="danger-outline" data-delete-record="${isFeedback ? 'feedback' : 'review'}" data-id="${item.id}">Delete</button></div></article>`;
  }).join('');
}

function renderAnalytics() {
  const root = $('#analytics-content');
  if (!root) return;
  const reviews = state.reviews, feedback = state.feedback;
  const approved = reviews.filter(review => review.status === 'approved');
  const average = approved.length ? approved.reduce((sum, review) => sum + review.rating, 0) / approved.length : 0;
  const counts = Object.fromEntries(['pending','approved','rejected'].map(status => [status, reviews.filter(review => review.status === status).length]));
  const ratingCounts = [1,2,3,4,5].map(rating => reviews.filter(review => review.rating === rating).length);
  const byDesign = new Map();
  approved.forEach(review => { const key = review.design_id; const row = byDesign.get(key) || { title: review.design_catalog?.title || key, count: 0, total: 0 }; row.count++; row.total += review.rating; byDesign.set(key, row); });
  const popular = [...byDesign.values()].sort((a,b) => b.count-a.count).slice(0,5);
  const highest = [...byDesign.values()].filter(item => item.count).sort((a,b) => b.total/b.count-a.total/a.count || b.count-a.count).slice(0,5);
  const monthMap = new Map();
  reviews.forEach(review => { const key = review.created_at.slice(0,7); monthMap.set(key, (monthMap.get(key)||0)+1); });
  const months = [...monthMap.entries()].sort(([a],[b]) => a.localeCompare(b)).slice(-6);
  const maxRating = Math.max(1, ...ratingCounts), maxMonth = Math.max(1, ...months.map(([,n])=>n));
  const barList = entries => entries.length ? entries.map(item => `<li><span>${escapeHtml(item.title)}</span><strong>${item.count} · ${(item.total/item.count).toFixed(1)}★</strong></li>`).join('') : '<li>No approved review data yet.</li>';
  root.innerHTML = `<div class="analytics-stats"><article><small>Total reviews</small><strong>${reviews.length}</strong></article><article><small>Average approved rating</small><strong>${approved.length ? average.toFixed(2) : '—'}${approved.length ? ' ★' : ''}</strong></article><article><small>Pending</small><strong>${counts.pending}</strong></article><article><small>Approved</small><strong>${counts.approved}</strong></article><article><small>Rejected</small><strong>${counts.rejected}</strong></article><article><small>General feedback</small><strong>${feedback.length}</strong></article></div><div class="analytics-grid"><section class="analytics-card"><h3>Rating distribution</h3><div class="analytics-bars">${ratingCounts.map((n,i)=>`<div><span>${i+1}★</span><span class="bar-track"><i style="width:${n/maxRating*100}%"></i></span><b>${n}</b></div>`).join('')}</div></section><section class="analytics-card"><h3>Monthly review submissions</h3>${months.length ? `<div class="analytics-bars">${months.map(([month,n])=>`<div><span>${escapeHtml(month)}</span><span class="bar-track"><i style="width:${n/maxMonth*100}%"></i></span><b>${n}</b></div>`).join('')}</div>` : '<p>No review trend data yet.</p>'}</section><section class="analytics-card"><h3>Most reviewed designs</h3><ol>${barList(popular)}</ol></section><section class="analytics-card"><h3>Highest rated designs</h3><ol>${barList(highest)}</ol></section><section class="analytics-card analytics-wide"><h3>Recent customer feedback</h3>${feedback.slice(0,5).length ? feedback.slice(0,5).map(item=>`<article class="recent-feedback"><strong>${escapeHtml(item.customer_name || 'Anonymous customer')} · ${escapeHtml(item.feedback_type)}</strong><p>${escapeHtml(item.comment)}</p></article>`).join('') : '<p>No general feedback received yet.</p>'}</section></div>`;
}

async function handleCustomerAction(event) {
  const action = event.target.closest('[data-review-action]');
  const deletion = event.target.closest('[data-delete-record]');
  if (!action && !deletion) return;
  if (deletion && !window.confirm('Permanently delete this customer record? This cannot be undone.')) return;
  try {
    if (action) await api('/api/reviews', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: action.dataset.id, status: action.dataset.reviewAction }) });
    if (deletion) {
      const endpoint = deletion.dataset.deleteRecord === 'review' ? '/api/reviews' : '/api/feedback';
      await api(endpoint, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: deletion.dataset.id }) });
    }
    await loadCustomerData(); notify('success', 'Customer records updated', 'The change has been saved to Supabase.');
  } catch (error) { notify('error', 'Could not update customer record', error.message); }
}

function refreshCategoryOptions() {
  const current = editor.elements.category?.value;
  const categories = [...new Set([...state.data.categories, ...state.data.items.map(item => item.category).filter(Boolean)])];
  const options = categories.map(category => `<option value="${escapeAttr(category)}">${escapeHtml(category)}</option>`).join('');
  $('#category-select').innerHTML = options;
  $('#category-filter').innerHTML = '<option value="">All categories</option>' + options;
  if (current && categories.includes(current)) $('#category-select').value = current;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}
function escapeAttr(value) { return escapeHtml(value); }
function photoList(item) { return item.galleryImages?.length ? item.galleryImages : item.image ? [item.image] : []; }

function renderOverview() {
  const categoryCounts = new Map();
  for (const category of state.data.categories) categoryCounts.set(category, 0);
  for (const item of state.data.items) categoryCounts.set(item.category, (categoryCounts.get(item.category) || 0) + 1);
  const photos = state.data.items.reduce((total, item) => total + photoList(item).length, 0);
  const overview = $('#overview');
  overview.replaceChildren();
  const totals = [
    { label: 'Designs', value: state.data.items.length, ornament: '01' },
    { label: 'Photos', value: photos, ornament: '02' },
    { label: 'Categories', value: categoryCounts.size, ornament: '03' },
  ];
  for (const item of totals) {
    const card = document.createElement('article'); card.className = 'overview-total';
    const mark = document.createElement('span'); mark.className = 'overview-mark'; mark.textContent = item.ornament;
    const label = document.createElement('span'); label.className = 'overview-label'; label.textContent = item.label;
    const value = document.createElement('strong'); value.className = 'overview-value'; value.textContent = item.value;
    card.append(mark, label, value); overview.append(card);
  }
  const counts = document.createElement('div'); counts.className = 'category-counts';
  const label = document.createElement('span'); label.className = 'category-counts-label'; label.textContent = 'Designs by category'; counts.append(label);
  for (const [category, count] of categoryCounts) {
    const chip = document.createElement('span'); chip.className = 'category-count';
    const name = document.createElement('span'); name.textContent = category;
    const value = document.createElement('strong'); value.textContent = count;
    chip.append(name, value); counts.append(chip);
  }
  overview.append(counts);
}

function renderList() {
  if (!state.data) return;
  const query = $('#search').value.trim().toLowerCase();
  const category = $('#category-filter').value;
  const items = state.data.items.filter(item => (!category || item.category === category) && (!query || `${item.title} ${item.category}`.toLowerCase().includes(query)));
  $('#design-list').replaceChildren();
  for (const item of items) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `design-row${state.selectedId === item.id ? ' active' : ''}`;
    const image = document.createElement('img');
    image.src = photoList(item)[0] || '';
    image.alt = '';
    image.loading = 'lazy';
    const detail = document.createElement('span');
    const title = document.createElement('strong'); title.textContent = item.title;
    const subtitle = document.createElement('small'); subtitle.textContent = item.category;
    detail.append(title, subtitle); button.append(image, detail);
    button.addEventListener('click', () => selectDesign(item.id));
    $('#design-list').append(button);
  }
  if (!items.length) $('#design-list').textContent = 'No designs match this search.';
}

function selectDesign(id) {
  if (state.busy) return;
  if (state.selectedId !== id && state.dirty) {
    if (!window.confirm('Discard unsaved changes to this design?')) return;
    state.data = structuredClone(state.baseline);
    state.dirty = false;
    state.pendingDelete = [];
    renderOverview();
  }
  state.selectedId = id;
  state.isNew = false;
  state.pendingDelete = [];
  const item = state.data.items.find(design => design.id === id);
  if (!item) return;
  $('#empty').classList.add('hidden'); editor.classList.remove('hidden');
  $('#edit-kicker').textContent = 'EDIT DESIGN';
  $('#editor-title').textContent = item.title;
  editor.elements.title.value = item.title;
  refreshCategoryOptions(); editor.elements.category.value = item.category;
  editor.elements.style.value = item.style || '';
  editor.elements.occasion.value = item.occasion || '';
  editor.elements.caption.value = item.caption || '';
  editor.elements.description.value = item.description || '';
  editor.elements.workType.value = item.workType || 'inspiration';
  editor.elements.featured.checked = Boolean(item.featured);
  clearUploadPreviews();
  renderPhotos(item);
  renderList();
}

function renderPhotos(item) {
  const photos = photoList(item);
  $('#photos').replaceChildren();
  photos.forEach((photo, index) => {
    const card = document.createElement('div'); card.className = 'photo-card';
    const image = document.createElement('img'); image.src = photo; image.alt = `${item.title}, photo ${index + 1}`; image.loading = 'lazy';
    image.addEventListener('error', () => { image.classList.add('photo-unavailable'); image.alt = `${item.title}, photo unavailable`; });
    card.append(image);
    if (index === 0) { const label = document.createElement('span'); label.className = 'cover'; label.textContent = 'COVER'; card.append(label); }
    const controls = document.createElement('div'); controls.className = 'photo-actions';
    const order = document.createElement('button'); order.type = 'button'; order.textContent = index === 0 ? 'Cover' : '↑ Make cover'; order.disabled = index === 0;
    order.addEventListener('click', () => {
      if (state.busy) return;
      const gallery = photoList(item); gallery.splice(index, 1); gallery.unshift(photo); item.galleryImages = gallery; item.image = gallery[0]; state.dirty = true; renderPhotos(item);
      notify('success', 'Cover updated', 'Save changes to publish the new photo order.');
    });
    const replaceLabel = document.createElement('label'); replaceLabel.textContent = 'Replace'; replaceLabel.className = 'photo-action-label';
    const replace = document.createElement('input'); replace.type = 'file'; replace.accept = 'image/jpeg,image/png,image/webp'; replace.hidden = true;
    replace.addEventListener('change', async () => {
      const file = replace.files[0]; replace.value = '';
      if (file && !state.busy && window.confirm(`Replace photo ${index + 1}? The old photo will be removed after you save.`)) await replacePhoto(item, index, file);
    });
    replaceLabel.append(replace);
    const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Delete';
    remove.addEventListener('click', () => {
      if (state.busy || !window.confirm(`Remove photo ${index + 1} from this design?`)) return;
      state.pendingDelete.push(photo); const gallery = photoList(item); gallery.splice(index, 1); item.galleryImages = gallery; item.image = gallery[0] || ''; state.dirty = true; renderPhotos(item);
      notify('info', 'Photo marked for removal', 'Save changes to remove the image file.');
    });
    controls.append(order, replaceLabel, remove); card.append(controls); $('#photos').append(card);
  });
}

function showUploadPreviews(files) {
  clearUploadPreviews();
  for (const file of files) {
    const card = document.createElement('figure'); card.className = 'upload-preview';
    const image = document.createElement('img'); image.src = URL.createObjectURL(file); image.alt = `Preview of ${file.name}`;
    const caption = document.createElement('figcaption'); caption.textContent = file.name;
    card.append(image, caption); $('#upload-previews').append(card);
  }
}

function clearUploadPreviews() {
  $('#upload-previews').querySelectorAll('img').forEach(image => URL.revokeObjectURL(image.src));
  $('#upload-previews').replaceChildren();
}

async function upload(files, item, onProgress) {
  item.category = editor.elements.category.value || item.category;
  const folder = `${slug(item.category)}/${slug(item.id)}`;
  const descriptions = [...files].map(file => ({ name: file.name, type: file.type }));
  const { uploads } = await api('/api/images', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ folder, files: descriptions }),
  });
  let completedBytes = 0;
  const totalBytes = files.reduce((total, file) => total + file.size, 0) || 1;
  const images = [];
  for (const [index, file] of [...files].entries()) {
    const signed = uploads[index];
    if (file.size > signed.maxBytes) throw new Error(`${file.name} is larger than 12 MB.`);
    await new Promise((resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open('PUT', signed.uploadUrl);
      request.setRequestHeader('content-type', signed.contentType);
      request.setRequestHeader('x-upsert', 'true');
      request.upload.addEventListener('progress', event => {
        if (event.lengthComputable) onProgress(((completedBytes + event.loaded) / totalBytes) * 100);
      });
      request.addEventListener('error', () => reject(new Error(`Could not upload ${file.name} to Supabase Storage.`)));
      request.addEventListener('load', () => {
        if (request.status < 200 || request.status >= 300) { reject(new Error(`Upload failed for ${file.name} (${request.status}).`)); return; }
        completedBytes += file.size;
        images.push(signed.publicUrl);
        resolve();
      });
      request.send(file);
    });
  }
  onProgress(100);
  return images;
}

function slug(value) { return String(value).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'designs'; }

async function replacePhoto(item, index, file) {
  showUploadPreviews([file]);
  const completed = await runOperation('Replacing photo', 'Replacement uploaded. Save changes to finish.', async setProgress => {
    const [newImage] = await upload([file], item, setProgress);
    const gallery = photoList(item);
    state.pendingDelete.push(gallery[index]);
    gallery[index] = newImage;
    item.galleryImages = gallery; item.image = gallery[0]; state.dirty = true; renderPhotos(item);
  });
  clearUploadPreviews();
  if (!completed) return;
  notify('success', 'Replacement ready', 'Save changes to replace the old photo on the website.');
}

$('#dismiss-notice').addEventListener('click', dismissNotice);
document.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('[data-tab]').forEach(tab => tab.classList.toggle('active', tab === button));
  ['portfolio-admin','reviews-admin','analytics-admin'].forEach(id => $(`#${id}`).classList.toggle('hidden', id !== button.dataset.tab));
  if (button.dataset.tab !== 'portfolio-admin') loadCustomerData().catch(error => notify('error', 'Supabase data unavailable', error.message));
}));
document.querySelectorAll('[data-review-status]').forEach(button => button.addEventListener('click', () => {
  state.reviewStatus = button.dataset.reviewStatus;
  document.querySelectorAll('[data-review-status]').forEach(tab => tab.classList.toggle('active', tab === button));
  renderCustomerRecords();
}));
$('#customer-records')?.addEventListener('click', handleCustomerAction);
$('#refresh-customer-data')?.addEventListener('click', () => loadCustomerData().then(() => notify('success', 'Customer records refreshed', 'Latest records loaded from Supabase.')).catch(error => notify('error', 'Refresh failed', error.message)));
$('#refresh-analytics')?.addEventListener('click', () => loadCustomerData().then(() => notify('success', 'Analytics refreshed', 'Statistics are based on current Supabase records.')).catch(error => notify('error', 'Refresh failed', error.message)));

$('#login-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (state.busy) return;
  $('#login-error').textContent = '';
  const completed = await runOperation('Signing in', 'You are signed in.', async () => {
    await api('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: $('#password').value }) });
    $('#password').value = '';
    showDashboard(await api('/api/data'));
  });
  if (!completed && $('#notice-message').textContent) $('#login-error').textContent = $('#notice-message').textContent;
});

$('#logout').addEventListener('click', async () => {
  await runOperation('Signing out', 'You have signed out.', async () => { await api('/api/logout', { method: 'POST' }); showLogin(); });
});
$('#search').addEventListener('input', renderList);
$('#category-filter').addEventListener('change', renderList);

$('#new-design').addEventListener('click', () => {
  if (state.busy) return;
  if (state.dirty) {
    if (!window.confirm('Discard unsaved changes to this design?')) return;
    state.data = structuredClone(state.baseline);
    state.dirty = false;
  }
  const title = 'New design';
  let id = slug(title); let suffix = 2;
  while (state.data.items.some(item => item.id === id)) id = `${slug(title)}-${suffix++}`;
  const item = { id, image: '', galleryImages: [], title, caption: '', description: '', category: state.data.categories[0] || 'Minimal', style: '', occasion: '', featured: false, workType: 'inspiration' };
  state.data.items.unshift(item); state.isNew = true; selectDesign(id); state.dirty = true; renderOverview();
  $('#editor-title').textContent = 'New design'; $('#edit-kicker').textContent = 'NEW DESIGN';
  notify('success', 'Design started', 'Add photos and details, then save your changes.');
});

$('#add-photos').addEventListener('change', async event => {
  const files = [...event.target.files]; event.target.value = '';
  if (!files.length || state.busy) return;
  const item = state.data.items.find(design => design.id === state.selectedId);
  if (!item) return;
  showUploadPreviews(files);
  await runOperation('Uploading photos', 'Photos uploaded. Save changes to finish.', async setProgress => {
    item.galleryImages = [...photoList(item), ...await upload(files, item, setProgress)];
    item.image = item.galleryImages[0] || '';
    state.dirty = true; renderPhotos(item); renderOverview();
  });
  clearUploadPreviews();
});

editor.addEventListener('submit', async event => {
  event.preventDefault();
  if (state.busy) return;
  const item = state.data.items.find(design => design.id === state.selectedId);
  if (!item) return;
  item.title = editor.elements.title.value.trim(); item.category = editor.elements.category.value;
  item.style = editor.elements.style.value.trim(); item.occasion = editor.elements.occasion.value.trim();
  item.caption = editor.elements.caption.value.trim(); item.description = editor.elements.description.value.trim();
  item.workType = editor.elements.workType.value; item.featured = editor.elements.featured.checked;
  item.galleryImages = photoList(item); item.image = item.galleryImages[0] || '';
  const removedCount = state.pendingDelete.length;
  await runOperation('Saving changes', 'Design changes saved to Supabase.', async () => {
    await api('/api/data', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(state.data) });
    const results = await Promise.allSettled(state.pendingDelete
      .filter(image => !state.data.items.some(design => photoList(design).includes(image)))
      .map(image => api('/api/images', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ image }) })));
    state.pendingDelete = []; state.isNew = false; state.dirty = false; state.baseline = structuredClone(state.data);
    $('#save-message').textContent = removedCount ? `${removedCount} photo${removedCount === 1 ? '' : 's'} removed.` : 'Saved to Supabase.';
    $('#editor-title').textContent = item.title; refreshCategoryOptions(); renderList(); renderOverview();
    if (results.some(result => result.status === 'rejected')) return { warning: 'Your portfolio was saved, but an unused photo file could not be removed.' };
  }).then(completed => {
    if (!completed) { state.data = structuredClone(state.baseline); state.dirty = false; selectDesign(state.selectedId); }
  });
});

$('#preview').addEventListener('click', () => {
  if (state.busy || !state.selectedId) return;
  const websiteOrigin = location.port === '4174' ? 'http://localhost:5173' : location.origin;
  window.open(`${websiteOrigin}/portfolio/${encodeURIComponent(state.selectedId)}`, '_blank', 'noopener,noreferrer');
});

$('#delete-design').addEventListener('click', async () => {
  if (state.busy) return;
  const item = state.data.items.find(design => design.id === state.selectedId);
  if (!item || !window.confirm(`Delete “${item.title}” and remove its photos? This cannot be undone.`)) return;
  const removed = photoList(item);
  state.data.items = state.data.items.filter(design => design.id !== item.id);
  const completed = await runOperation('Deleting design', 'Design deleted from the portfolio.', async () => {
    await api('/api/data', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(state.data) });
    const results = await Promise.allSettled(removed
      .filter(image => !state.data.items.some(design => photoList(design).includes(image)))
      .map(image => api('/api/images', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ image }) })));
    state.baseline = structuredClone(state.data); state.dirty = false; state.selectedId = null;
    editor.classList.add('hidden'); $('#empty').classList.remove('hidden'); renderList(); renderOverview();
    if (results.some(result => result.status === 'rejected')) return { warning: 'The design was deleted, but an unused photo file could not be removed.' };
  });
  if (!completed) { state.data = structuredClone(state.baseline); state.dirty = false; state.selectedId = null; editor.classList.add('hidden'); $('#empty').classList.remove('hidden'); renderList(); renderOverview(); }
});

editor.addEventListener('input', () => { state.dirty = true; });
editor.addEventListener('change', () => { state.dirty = true; });
window.addEventListener('beforeunload', event => { if (state.dirty) { event.preventDefault(); event.returnValue = ''; } });

api('/api/data').then(showDashboard).catch(showLogin);
