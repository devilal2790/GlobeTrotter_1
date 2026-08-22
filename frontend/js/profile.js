(function () {
	'use strict';

	/* This file mirrors the shared shell logic in index.js (sidebar collapse,
	   mobile drawer, toast, auth guard) so this page works standalone.
	   If you pull that shell logic into a common.js later, this file only
	   needs to keep the profile-specific parts below. */

	const appShell = document.querySelector('#app-shell');
	const sidebarToggle = document.querySelector('#sidebar-toggle');
	const topbarToggle = document.querySelector('#topbar-toggle');
	const sidebarScrim = document.querySelector('#sidebar-scrim');
	const toast = document.querySelector('#toast');
	const userNameEl = document.querySelector('#user-name');
	const userAvatarEl = document.querySelector('#user-avatar');

	const API_BASE_URL = 'http://localhost:5000/api';
	const COLLAPSE_KEY = 'gt_sidebar_collapsed';
	const TRIPS_KEY = 'gt_trips';
	let toastTimer = null;

	let storedUser = null;
	try {
		storedUser = JSON.parse(window.localStorage.getItem('gt_user') || 'null');
	} catch (err) {
		storedUser = null;
	}

	if (!storedUser || !storedUser.id) {
		window.location.href = 'login.html';
		return;
	}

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
		try { window.localStorage.setItem(COLLAPSE_KEY, String(isCollapsed)); } catch (err) { /* ignore */ }
	});

	/* ---------------- Mobile off-canvas nav ---------------- */
	function openMobileNav() { appShell.classList.add('nav-open'); topbarToggle.setAttribute('aria-expanded', 'true'); }
	function closeMobileNav() { appShell.classList.remove('nav-open'); topbarToggle.setAttribute('aria-expanded', 'false'); }
	topbarToggle.addEventListener('click', () => {
		appShell.classList.contains('nav-open') ? closeMobileNav() : openMobileNav();
	});
	sidebarScrim.addEventListener('click', closeMobileNav);
	document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeMobileNav(); });
	document.querySelectorAll('.nav-item').forEach((el) => el.addEventListener('click', closeMobileNav));

	/* ---------------- Toast helper ---------------- */
	function showToast(message) {
		toast.textContent = message;
		toast.classList.add('is-visible');
		window.clearTimeout(toastTimer);
		toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 3200);
	}
	document.querySelectorAll('[data-toast]').forEach((el) => {
		el.addEventListener('click', () => showToast(el.dataset.toast));
	});

	/* ---------------- Sidebar identity ---------------- */
	function renderSidebarIdentity() {
		const fullName = `${storedUser.firstName || ''} ${storedUser.lastName || ''}`.trim();
		if (fullName) {
			userNameEl.textContent = fullName;
			userAvatarEl.textContent = fullName.charAt(0).toUpperCase();
		}
	}

	/* ---------------- Account details: view / edit ---------------- */
	const detailsForm = document.querySelector('#details-form');
	const profileAvatar = document.querySelector('#profile-avatar');
	const profileName = document.querySelector('#profile-name');
	const profileUsername = document.querySelector('#profile-username');

	const FIELDS = ['firstName', 'lastName', 'username', 'email', 'phone', 'city', 'country'];
	const REQUIRED_FIELDS = ['firstName', 'lastName', 'username', 'city', 'country'];
	const FIELD_INPUT_ID = {
		firstName: 'field-first-name', lastName: 'field-last-name', username: 'field-username',
		email: 'field-email', phone: 'field-phone', city: 'field-city', country: 'field-country'
	};

	function renderHero() {
		const fullName = `${storedUser.firstName || ''} ${storedUser.lastName || ''}`.trim() || 'Traveler';
		profileName.textContent = fullName;
		profileUsername.textContent = storedUser.username ? `@${storedUser.username}` : 'Username not set';
		profileAvatar.textContent = fullName.charAt(0).toUpperCase();
	}

	function renderDetailsView() {
		FIELDS.forEach((key) => {
			const valueEl = detailsForm.querySelector(`[data-value-for="${key}"]`);
			const value = storedUser[key];
			if (value) {
				valueEl.textContent = value;
				valueEl.classList.remove('is-empty');
			} else {
				valueEl.textContent = 'Not set';
				valueEl.classList.add('is-empty');
			}
			const input = document.querySelector(`#${FIELD_INPUT_ID[key]}`);
			input.value = value || '';
		});
	}

	function clearDetailErrors() {
		detailsForm.querySelectorAll('[aria-invalid="true"]').forEach((input) => input.removeAttribute('aria-invalid'));
		detailsForm.querySelectorAll('.detail-error').forEach((error) => { error.textContent = ''; });
	}

	function showDetailError(key, message) {
		const input = document.querySelector(`#${FIELD_INPUT_ID[key]}`);
		const error = detailsForm.querySelector(`[data-error-for="${key}"]`);
		input.setAttribute('aria-invalid', 'true');
		error.textContent = message;
	}

	function setMode(mode) {
		detailsForm.dataset.mode = mode;
		if (mode === 'edit') {
			clearDetailErrors();
			document.querySelector(`#${FIELD_INPUT_ID.firstName}`).focus();
		}
	}

	document.querySelectorAll('[data-action="edit"]').forEach((btn) => btn.addEventListener('click', () => setMode('edit')));

	detailsForm.querySelector('[data-role="cancel"]').addEventListener('click', () => {
		renderDetailsView();
		clearDetailErrors();
		setMode('view');
	});

	function validateDetails() {
		clearDetailErrors();
		let isValid = true;
		const values = {};
		FIELDS.forEach((key) => { values[key] = document.querySelector(`#${FIELD_INPUT_ID[key]}`).value.trim(); });

		REQUIRED_FIELDS.forEach((key) => {
			if (!values[key]) {
				showDetailError(key, 'This field is required.');
				isValid = false;
			}
		});
		if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
			showDetailError('email', 'Enter a valid email address.');
			isValid = false;
		}
		if (values.phone && (values.phone.match(/\d/g) || []).length < 7) {
			showDetailError('phone', 'Enter a phone number with at least 7 digits.');
			isValid = false;
		}
		return isValid ? values : null;
	}

	async function persistDetails(values) {
		storedUser = Object.assign({}, storedUser, values);
		try {
			window.localStorage.setItem('gt_user', JSON.stringify(storedUser));
			window.localStorage.setItem('gt_display_name', `${storedUser.firstName} ${storedUser.lastName}`.trim());
		} catch (err) { /* storage unavailable, ignore */ }

		try {
			await fetch(`${API_BASE_URL}/users/${storedUser.id}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(values)
			});
		} catch (err) {
			/* offline or no backend yet — local copy is already saved */
		}
	}

	detailsForm.addEventListener('submit', async (event) => {
		event.preventDefault();
		const values = validateDetails();
		if (!values) return;
		await persistDetails(values);
		renderHero();
		renderDetailsView();
		renderSidebarIdentity();
		setMode('view');
		showToast('Your details have been updated.');
	});

	/* ---------------- Trip tabs ---------------- */
	const tabButtons = document.querySelectorAll('.trip-tab');
	const panels = { upcoming: document.querySelector('#panel-upcoming'), past: document.querySelector('#panel-past') };

	function activateTab(name) {
		tabButtons.forEach((btn) => {
			const isActive = btn.dataset.tab === name;
			btn.classList.toggle('is-active', isActive);
			btn.setAttribute('aria-selected', String(isActive));
		});
		Object.keys(panels).forEach((key) => { panels[key].hidden = key !== name; });
	}
	tabButtons.forEach((btn) => btn.addEventListener('click', () => activateTab(btn.dataset.tab)));

	/* ---------------- Trip lists (empty until the user has real trips) ---------------- */
	function locationDateCardMarkup(trip, isPast) {
		const icon = isPast
			? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9a1 1 0 0 0 1 1H9a1 1 0 0 0 1-1v-4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v4a1 1 0 0 0 1 1h2.5a1 1 0 0 0 1-1v-9"/></svg>'
			: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="2"/><line x1="3.5" y1="9.5" x2="20.5" y2="9.5"/><line x1="8" y1="3" x2="8" y2="7"/><line x1="16" y1="3" x2="16" y2="7"/></svg>';
		const statusLabel = isPast ? 'Completed' : 'Upcoming';
		return `
			<article class="trip-card ${isPast ? 'is-past' : 'is-upcoming'}">
				<span class="trip-card-icon" aria-hidden="true">${icon}</span>
				<div class="trip-card-body">
					<h3>${trip.location}</h3>
					<p>${trip.date}</p>
				</div>
				<span class="trip-card-status">${statusLabel}</span>
			</article>
		`;
	}

	async function renderTrips() {
		let trips = [];
		try {
			if (storedUser && storedUser.id && storedUser.id !== 'guest') {
				const hostname = window.location.hostname || 'localhost';
				const response = await fetch(`http://${hostname}:5000/api/trips/user/${storedUser.id}`);
				const result = await response.json();
				if (response.ok && result.success) {
					trips = result.trips;
				}
			}
		} catch (err) {
			console.error('Failed to fetch trips:', err);
		}

		const today = new Date();
		today.setHours(0,0,0,0);

		// Transform and categorize trips
		const formattedTrips = trips.map(t => {
			const start = new Date(t.startDate);
			const end = new Date(t.endDate);
			const isPast = end < today;
			
			// Format date: Dec 15 - Dec 20, 2026
			const startFmt = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
			const endFmt = end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
			
			return {
				location: t.tripName || t.destination,
				date: `${startFmt} – ${endFmt}`,
				status: isPast ? 'past' : 'upcoming'
			};
		});

		const upcoming = formattedTrips.filter((t) => t.status === 'upcoming');
		const past = formattedTrips.filter((t) => t.status === 'past');

		const upcomingEmpty = document.querySelector('#upcoming-empty');
		const upcomingGrid = document.querySelector('#upcoming-grid');
		const pastEmpty = document.querySelector('#past-empty');
		const pastGrid = document.querySelector('#past-grid');

		if (upcoming.length) {
			upcomingEmpty.hidden = true;
			upcomingGrid.hidden = false;
			upcomingGrid.innerHTML = upcoming.map((t) => locationDateCardMarkup(t, false)).join('');
		} else {
			upcomingEmpty.hidden = false;
			upcomingGrid.hidden = true;
			upcomingGrid.innerHTML = '';
		}

		if (past.length) {
			pastEmpty.hidden = true;
			pastGrid.hidden = false;
			pastGrid.innerHTML = past.map((t) => locationDateCardMarkup(t, true)).join('');
		} else {
			pastEmpty.hidden = false;
			pastGrid.hidden = true;
			pastGrid.innerHTML = '';
		}
	}

	const logoutButton = document.querySelector('#logout-btn');

	logoutButton.addEventListener('click', () => {
		window.localStorage.removeItem('gt_user');
		window.location.href = 'login.html';
	});

	restoreCollapsedState();
	renderSidebarIdentity();
	renderHero();
	renderDetailsView();
	renderTrips();
})();
