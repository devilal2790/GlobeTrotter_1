(function () {
	'use strict';

	const appShell = document.querySelector('#app-shell');
	const sidebarToggle = document.querySelector('#sidebar-toggle');
	const topbarToggle = document.querySelector('#topbar-toggle');
	const sidebarScrim = document.querySelector('#sidebar-scrim');
	const toast = document.querySelector('#toast');
	const userNameEl = document.querySelector('#user-name');
	const userAvatarEl = document.querySelector('#user-avatar');
	const destinationGrid = document.querySelector('#destination-grid');
	const API_BASE_URL = 'http://localhost:5000/api';
	let storedUser = null;
	try {
		storedUser = JSON.parse(window.localStorage.getItem('gt_user') || 'null');
	} catch (err) {
		storedUser = null;
	}

	if (!storedUser || !storedUser.id) {
		window.location.href = 'pages/login.html';
		return;
	}

	const COLLAPSE_KEY = 'gt_sidebar_collapsed';
	let toastTimer = null;

	/* ---------------- Sidebar collapse (desktop) ---------------- */
	function applyCollapsedState(isCollapsed) {
		appShell.classList.toggle('is-collapsed', isCollapsed);
		sidebarToggle.setAttribute('aria-expanded', String(!isCollapsed));
		sidebarToggle.setAttribute('aria-label', isCollapsed ? 'Expand navigation' : 'Collapse navigation');
	}

	function restoreCollapsedState() {
		let saved = null;
		try { saved = window.localStorage.getItem(COLLAPSE_KEY); } catch (err) { saved = null; }
		applyCollapsedState(saved === 'true');
	}

	sidebarToggle.addEventListener('click', () => {
		const isCollapsed = !appShell.classList.contains('is-collapsed');
		applyCollapsedState(isCollapsed);
		try { window.localStorage.setItem(COLLAPSE_KEY, String(isCollapsed)); } catch (err) { /* storage unavailable, ignore */ }
	});

	/* ---------------- Mobile off-canvas nav ---------------- */
	function openMobileNav() {
		appShell.classList.add('nav-open');
		topbarToggle.setAttribute('aria-expanded', 'true');
	}
	function closeMobileNav() {
		appShell.classList.remove('nav-open');
		topbarToggle.setAttribute('aria-expanded', 'false');
	}
	topbarToggle.addEventListener('click', () => {
		appShell.classList.contains('nav-open') ? closeMobileNav() : openMobileNav();
	});
	sidebarScrim.addEventListener('click', closeMobileNav);
	document.addEventListener('keydown', (event) => {
		if (event.key === 'Escape') closeMobileNav();
	});

	/* ---------------- Toast helper ---------------- */
	function showToast(message) {
		toast.textContent = message;
		toast.classList.add('is-visible');
		window.clearTimeout(toastTimer);
		toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 3200);
	}

	/* ---------------- Nav item placeholders ---------------- */
	const NAV_LABELS = {
		home: 'Home',
		'create-trip': 'Create Trip',
		'my-trips': 'My Trips',
		itinerary: 'Itinerary Builder',
		'activity-search': 'Activity Search',
		community: 'Community',
		calendar: 'Calendar View',
		profile: 'User Profile'
	};

	document.querySelectorAll('[data-nav]').forEach((el) => {
		el.addEventListener('click', () => {
			const key = el.dataset.nav;
			if (key === 'home') {
				closeMobileNav();
				return;
			}
			showToast(`${NAV_LABELS[key] || 'This section'} is on its way. Nothing to see yet.`);
			closeMobileNav();
		});
	});

	document.querySelectorAll('[data-toast]').forEach((el) => {
		el.addEventListener('click', () => showToast(el.dataset.toast));
	});

	/* ---------------- Greeting ---------------- */
	async function initGreeting() {
		try {
			const response = await fetch(`${API_BASE_URL}/users/${storedUser.id}`);
			const result = await response.json();
			if (!response.ok || !result.success) {
				throw new Error(result.message || 'Unable to fetch your profile.');
			}

			storedUser = result.user;
			window.localStorage.setItem('gt_user', JSON.stringify(storedUser));
			window.localStorage.setItem('gt_display_name', `${storedUser.firstName} ${storedUser.lastName}`);
		} catch (error) {
			if (error.message === 'User not found.') {
				window.localStorage.removeItem('gt_user');
				window.localStorage.removeItem('gt_display_name');
				window.location.href = 'pages/login.html';
				return;
			}
		}

		const storedName = `${storedUser.firstName} ${storedUser.lastName}`.trim();
		const heading = document.querySelector('#welcome-heading');
		if (storedName) {
			heading.textContent = `Hello, ${storedName}.`;
			userNameEl.textContent = storedName;
			userAvatarEl.textContent = storedName.trim().charAt(0).toUpperCase() || '?';
		}
	}

	/* ---------------- Popular destinations (static inspiration, not user data) ---------------- */
	const DESTINATIONS = [
		{ name: 'Kyoto', country: 'Japan', blurb: 'Temples, gardens, and quiet backstreets.', from: '#0b5960', to: '#1c8f7a' },
		{ name: 'Lisbon', country: 'Portugal', blurb: 'Hilltop viewpoints and coastal day trips.', from: '#0c5a63', to: '#2fa39a' },
		{ name: 'Cape Town', country: 'South Africa', blurb: 'Mountains meet the Atlantic coastline.', from: '#0b3a42', to: '#0e6b62' },
		{ name: 'Reykjavik', country: 'Iceland', blurb: 'Glaciers, geothermal spas, midnight sun.', from: '#0c283b', to: '#0b5960' }
	];

	function renderDestinations() {
		if (!destinationGrid) return;
		const markup = DESTINATIONS.map((dest) => `
			<article class="destination-card">
				<div class="destination-art" style="background: linear-gradient(135deg, ${dest.from}, ${dest.to});">
					<span class="destination-tag">Popular</span>
				</div>
				<div class="destination-body">
					<h3>${dest.name}</h3>
					<p>${dest.country} &middot; ${dest.blurb}</p>
					<button type="button" data-nav="create-trip">Start planning</button>
				</div>
			</article>
		`).join('');
		destinationGrid.innerHTML = markup;
		destinationGrid.querySelectorAll('[data-nav]').forEach((el) => {
			el.addEventListener('click', () => showToast('Create Trip is on its way. Nothing to see yet.'));
		});
	}

	restoreCollapsedState();
	initGreeting();
	renderDestinations();
})();
