(function () {
	'use strict';

	// BACKEND INTEGRATION PLACEHOLDER:
	// Later load community posts from Odoo/API.
	// Later submit new experiences to the Odoo backend.
	const communityPosts = [];
	const appShell = document.querySelector('#app-shell');
	const feedList = document.querySelector('#community-feed-list');
	const resultCount = document.querySelector('#result-count');
	const toast = document.querySelector('#toast');
	let toastTimer = null;

	function escapeHtml(value) { return String(value ?? '').replace(/[&<>\'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character])); }
	function formatDate(value) { if (!value) return 'Date not available'; const date = new Date(value); return Number.isNaN(date.getTime()) ? escapeHtml(value) : new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(date); }
	function showToast(message) { toast.textContent = message; toast.classList.add('is-visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3000); }
	function fieldValue(post, field) { return String(post[field] || '').trim(); }
	function populateFilterOptions() {
		[['#filter-field', 'destination', 'All destinations'], ['#activity-filter', 'activity', 'All activities'], ['#style-filter', 'travel_style', 'All styles']].forEach(([selector, field, label]) => {
			const select = document.querySelector(selector); const values = [...new Set(communityPosts.map((post) => fieldValue(post, field)).filter(Boolean))].sort(); select.innerHTML = `<option value="">${label}</option>${values.map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join('')}`;
		});
	}
	function getFilteredPosts() {
		const query = document.querySelector('#post-search').value.trim().toLowerCase(); const destination = document.querySelector('#filter-field').value; const activity = document.querySelector('#activity-filter').value; const style = document.querySelector('#style-filter').value; const sort = document.querySelector('#sort-by').value;
		const searchable = (post) => [post.destination, post.trip, post.activity, post.title, post.description].some((value) => String(value || '').toLowerCase().includes(query));
		const posts = communityPosts.filter((post) => (!query || searchable(post)) && (!destination || post.destination === destination) && (!activity || post.activity === activity) && (!style || post.travel_style === style));
		return posts.sort((a, b) => { if (sort === 'liked') return Number(b.likes || 0) - Number(a.likes || 0); if (sort === 'commented') return Number(b.comments || 0) - Number(a.comments || 0); if (sort === 'rated') return Number(b.rating || 0) - Number(a.rating || 0); return new Date(b.created_at || 0) - new Date(a.created_at || 0); });
	}
	function renderPost(post) { const name = post.user_name || 'Traveler'; const initial = escapeHtml(name.trim().charAt(0).toUpperCase() || '?'); const photo = post.photo ? `<img class="post-photo" src="${escapeHtml(post.photo)}" alt="${escapeHtml(post.title || 'Community experience')}" loading="lazy">` : ''; const liked = post.likedByUser === true; return `<article class="post-card" data-post-id="${escapeHtml(post.id || '')}">${photo}<div class="post-card-body"><div class="post-author"><span class="post-avatar" aria-hidden="true">${initial}</span><div><strong>${escapeHtml(name)}</strong><span class="post-meta">${formatDate(post.created_at)}</span></div></div><div class="post-tags">${escapeHtml(post.destination || 'Destination not specified')}${post.activity ? ` · ${escapeHtml(post.activity)}` : ''}${post.trip ? ` · ${escapeHtml(post.trip)}` : ''}</div><h3>${escapeHtml(post.title || 'Untitled experience')}</h3><p class="post-description">${escapeHtml(post.description || '')}</p><div class="post-stats"><button class="like-button${liked ? ' is-liked' : ''}" type="button" data-like-id="${escapeHtml(post.id || '')}" aria-pressed="${liked}" aria-label="${liked ? 'Unlike' : 'Like'} this experience">${liked ? '♥' : '♡'} ${Number(post.likes || 0)} Likes</button><span>💬 ${Number(post.comments || 0)} Comments</span><span>⭐ ${post.rating ? `${escapeHtml(post.rating)} / 5` : 'Not rated'}</span><button class="share-button" type="button" data-share-id="${escapeHtml(post.id || '')}">Share</button></div></div></article>`; }
	function renderPosts() {
		const posts = getFilteredPosts(); resultCount.textContent = `${posts.length} experience${posts.length === 1 ? '' : 's'}`;
		if (!communityPosts.length) { feedList.innerHTML = '<div class="empty-community"><h3>No experiences shared yet.</h3><p>Be the first to share your travel experience with the community.</p><button class="primary-button" type="button" data-open-share="true">＋ Share Experience</button></div>'; return; }
		if (!posts.length) { feedList.innerHTML = '<div class="no-results"><h3>No experiences found.</h3><p>Try another search or adjust your filters.</p></div>'; return; }
		const groupBy = document.querySelector('#group-by').value; if (!groupBy) { feedList.innerHTML = posts.map(renderPost).join(''); return; }
		const groups = posts.reduce((collection, post) => { const key = fieldValue(post, groupBy) || 'Unspecified'; (collection[key] ||= []).push(post); return collection; }, {}); feedList.innerHTML = Object.entries(groups).map(([key, group]) => `<section class="post-group"><h3 class="post-group-heading">${escapeHtml(key)} <span>${group.length}</span></h3>${group.map(renderPost).join('')}</section>`).join('');
	}
	function openModal() { document.querySelector('#share-modal').hidden = false; document.querySelector('#post-destination').focus(); }
	function closeModal() { document.querySelector('#share-modal').hidden = true; }
	function readPhoto(event) { const file = event.target.files[0]; if (!file) return; const reader = new FileReader(); reader.addEventListener('load', () => { document.querySelector('#photo-preview').src = reader.result; document.querySelector('#photo-preview').hidden = false; }); reader.readAsDataURL(file); }
	function closeMobileNav() { appShell.classList.remove('nav-open'); document.querySelector('#topbar-toggle').setAttribute('aria-expanded', 'false'); }

	document.querySelector('#open-share').addEventListener('click', openModal); document.querySelector('#close-share').addEventListener('click', closeModal); document.querySelector('#post-photo').addEventListener('change', readPhoto);
	document.querySelector('#share-form').addEventListener('submit', (event) => { event.preventDefault(); const destination = document.querySelector('#post-destination').value.trim(); const title = document.querySelector('#post-title').value.trim(); const description = document.querySelector('#post-description').value.trim(); if (!destination || !title || !description) { showToast('Destination, title and description are required.'); return; } const photoPreview = document.querySelector('#photo-preview'); const photo = photoPreview.hidden ? '' : photoPreview.src; communityPosts.unshift({ id: `post-${Date.now()}`, user_id: null, user_name: 'Traveler', destination, trip: document.querySelector('#post-trip').value.trim(), activity: document.querySelector('#post-activity').value.trim(), travel_style: document.querySelector('#post-style').value.trim(), title, description, photo, rating: document.querySelector('#post-rating').value ? Number(document.querySelector('#post-rating').value) : null, likes: 0, comments: 0, created_at: new Date().toISOString() }); event.target.reset(); photoPreview.removeAttribute('src'); photoPreview.hidden = true; closeModal(); populateFilterOptions(); renderPosts(); showToast('Your experience has been added for this session.'); });
	document.querySelector('.community-feed').addEventListener('click', (event) => { const openShareButton = event.target.closest('[data-open-share]'); const likeButton = event.target.closest('[data-like-id]'); const shareButton = event.target.closest('[data-share-id]'); if (openShareButton) openModal(); if (likeButton) { const post = communityPosts.find((item) => item.id === likeButton.dataset.likeId); if (post) { post.likedByUser = post.likedByUser !== true; post.likes = Math.max(0, Number(post.likes || 0) + (post.likedByUser ? 1 : -1)); renderPosts(); } } if (shareButton) showToast('Share link support will connect to the backend later.'); });
	['#post-search', '#filter-field', '#activity-filter', '#style-filter', '#sort-by', '#group-by'].forEach((selector) => document.querySelector(selector).addEventListener('input', renderPosts));
	document.querySelector('#sidebar-toggle').addEventListener('click', () => appShell.classList.toggle('is-collapsed')); document.querySelector('#topbar-toggle').addEventListener('click', () => { const open = appShell.classList.toggle('nav-open'); document.querySelector('#topbar-toggle').setAttribute('aria-expanded', String(open)); }); document.querySelector('#sidebar-scrim').addEventListener('click', closeMobileNav); document.addEventListener('keydown', (event) => { if (event.key === 'Escape') { closeModal(); closeMobileNav(); } });
	populateFilterOptions(); renderPosts();
})();
