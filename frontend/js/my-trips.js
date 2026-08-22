(function () {
	'use strict';

	/* =========================================================
	   Shared shell behavior (mirrors js/index.js for this page)
	   ========================================================= */
	const appShell = document.querySelector('#app-shell');
	const sidebarToggle = document.querySelector('#sidebar-toggle');
	const topbarToggle = document.querySelector('#topbar-toggle');
	const sidebarScrim = document.querySelector('#sidebar-scrim');
	const toast = document.querySelector('#toast');
	const userNameEl = document.querySelector('#user-name');
	const userAvatarEl = document.querySelector('#user-avatar');

	let storedUser = null;
	try {
		storedUser = JSON.parse(window.localStorage.getItem('gt_user') || 'null');
	} catch (err) {
		storedUser = null;
	}
	if (!storedUser || !storedUser.id) {
		storedUser = { id: 'guest' };
	}

	const COLLAPSE_KEY = 'gt_sidebar_collapsed';
	let toastTimer = null;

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

	function openMobileNav() { appShell.classList.add('nav-open'); topbarToggle.setAttribute('aria-expanded', 'true'); }
	function closeMobileNav() { appShell.classList.remove('nav-open'); topbarToggle.setAttribute('aria-expanded', 'false'); }
	topbarToggle.addEventListener('click', () => { appShell.classList.contains('nav-open') ? closeMobileNav() : openMobileNav(); });
	sidebarScrim.addEventListener('click', closeMobileNav);
	document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeMobileNav(); });

	function showToast(message) {
		toast.textContent = message;
		toast.classList.add('is-visible');
		window.clearTimeout(toastTimer);
		toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 3200);
	}

	const NAV_LABELS = { home: 'Home', 'create-trip': 'Create Trip', 'my-trips': 'My Trips', itinerary: 'Itinerary Builder', 'activity-search': 'Activity Search', community: 'Community', calendar: 'Calendar View', profile: 'User Profile' };
	document.querySelectorAll('[data-nav]').forEach((el) => {
		el.addEventListener('click', () => {
			const key = el.dataset.nav;
			showToast(`${NAV_LABELS[key] || 'This section'} is on its way. Nothing to see yet.`);
			closeMobileNav();
		});
	});
	document.querySelectorAll('[data-toast]').forEach((el) => {
		el.addEventListener('click', () => showToast(el.dataset.toast));
	});

	(function initSidebarIdentity() {
		let displayName = '';
		try { displayName = window.localStorage.getItem('gt_display_name') || ''; } catch (err) { displayName = ''; }
		if (!displayName && (storedUser.firstName || storedUser.lastName)) {
			displayName = `${storedUser.firstName || ''} ${storedUser.lastName || ''}`.trim();
		}
		if (displayName) {
			userNameEl.textContent = displayName;
			userAvatarEl.textContent = displayName.trim().charAt(0).toUpperCase() || '?';
		}
	})();

	restoreCollapsedState();

	/* =========================================================
	   Itinerary + Budget app
	   ========================================================= */
	const STORAGE_KEY = `gt_itinerary_${storedUser.id}`;

	const CATEGORIES = {
		transport: { label: 'Transport', varName: '--cat-transport' },
		stay: { label: 'Stay', varName: '--cat-stay' },
		activity: { label: 'Activities', varName: '--cat-activity' },
		meal: { label: 'Meals', varName: '--cat-meal' },
		other: { label: 'Other', varName: '--cat-other' }
	};
	const CATEGORY_ORDER = ['transport', 'stay', 'activity', 'meal', 'other'];
	const SUGGESTED_SPLIT = { transport: 25, stay: 40, activity: 20, meal: 15 };
	const rootStyles = getComputedStyle(document.documentElement);
	function catColor(cat) { return rootStyles.getPropertyValue(CATEGORIES[cat].varName).trim() || '#8a97a0'; }

	function uid() { return `id_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`; }
	function addDaysISO(iso, n) {
		const d = new Date(iso);
		if (isNaN(d.getTime())) return iso;
		d.setDate(d.getDate() + n);
		return d.toISOString().slice(0, 10);
	}
	function formatDateShort(iso) {
		const d = new Date(iso);
		if (isNaN(d.getTime())) return iso;
		return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
	}
	function formatDateLong(iso) {
		const d = new Date(iso);
		if (isNaN(d.getTime())) return iso;
		return d.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
	}
	function fmtMoney(n) {
		const rounded = Math.round((n + Number.EPSILON) * 100) / 100;
		return `${state.meta.currency}${rounded.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
	}
	function escapeHtml(str) {
		return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
	}

	function seedDemoState() {
		return {
			meta: { destination: '', startDate: '', endDate: '', budget: 0, currency: '₹' },
			days: []
		};
	}

	let state = { meta: seedDemoState().meta, days: [] };
	let isDemo = false;
	let activeDayId = null;
	let activeFilter = 'all';
	let editingStopId = null;
	let dragStopId = null;

	async function loadStateAndFetch() {
		let localState = seedDemoState();
		try {
			const raw = window.localStorage.getItem(STORAGE_KEY);
			if (raw) {
				localState = JSON.parse(raw);
				localState.meta.currency = '₹';
			}
		} catch (err) {}

		// Override meta with database data if available
		try {
			if (storedUser && storedUser.id && storedUser.id !== 'guest') {
				const hostname = window.location.hostname || 'localhost';
				const response = await fetch(`http://${hostname}:5000/api/trips/user/${storedUser.id}`);
				const result = await response.json();
				if (response.ok && result.success && result.trips.length > 0) {
					// Grab the most recent trip
					const trip = result.trips[result.trips.length - 1];
					localState.meta.destination = trip.tripName || trip.destination;
					localState.meta.startDate = trip.startDate ? trip.startDate.split('T')[0] : '';
					localState.meta.endDate = trip.endDate ? trip.endDate.split('T')[0] : '';
					localState.meta.budget = trip.cost || 0;
					localState.meta.currency = '₹';
				}
			}
		} catch (err) {
			console.error('Failed to fetch DB trips:', err);
		}
		
		state = localState;
		activeDayId = state.days[0] ? state.days[0].id : null;
		renderAll();
	}

	function saveState() {
		try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (err) { /* storage unavailable */ }
	}

	/* ---------------- Stats ---------------- */
	function computeStats() {
		const byCategory = { transport: 0, stay: 0, activity: 0, meal: 0, other: 0 };
		const byDay = [];
		let totalCost = 0;
		state.days.forEach((day) => {
			let dayTotal = 0;
			day.stops.forEach((stop) => {
				const cost = Number(stop.cost) || 0;
				byCategory[stop.category] = (byCategory[stop.category] || 0) + cost;
				dayTotal += cost;
			});
			byDay.push({ dayId: day.id, date: day.date, total: dayTotal });
			totalCost += dayTotal;
		});
		const numDays = state.days.length || 1;
		const avgPerDay = totalCost / numDays;
		const budget = Number(state.meta.budget) || 0;
		const dailyTarget = budget > 0 ? budget / numDays : null;
		const remaining = budget - totalCost;
		const percentUsed = budget > 0 ? (totalCost / budget) * 100 : null;
		const overDays = dailyTarget ? byDay.filter((d) => d.total > dailyTarget * 1.15) : [];
		return { byCategory, byDay, totalCost, avgPerDay, budget, dailyTarget, remaining, percentUsed, overDays, numDays };
	}

	/* ---------------- Header ---------------- */
	const headerTitle = document.querySelector('#trip-title');
	const headerSub = document.querySelector('#trip-subtitle');
	const statDaysEl = document.querySelector('#stat-days');
	const statStopsEl = document.querySelector('#stat-stops');
	const statSpentEl = document.querySelector('#stat-spent');
	const statRemainingEl = document.querySelector('#stat-remaining');
	const remainingChip = document.querySelector('#stat-remaining-chip');
	const demoBanner = document.querySelector('#demo-banner');

	function renderHeader(stats) {
		headerTitle.textContent = state.meta.destination || 'Untitled trip';
		const range = state.meta.startDate && state.meta.endDate
			? `${formatDateLong(state.meta.startDate)} – ${formatDateLong(state.meta.endDate)}`
			: 'Dates not set';
		headerSub.textContent = `${range} · ${state.days.length} day${state.days.length === 1 ? '' : 's'} planned`;
		statDaysEl.textContent = String(state.days.length);
		statStopsEl.textContent = String(state.days.reduce((sum, d) => sum + d.stops.length, 0));
		statSpentEl.textContent = fmtMoney(stats.totalCost);
		statRemainingEl.textContent = stats.budget > 0 ? fmtMoney(stats.remaining) : '—';
		remainingChip.classList.toggle('is-alert', stats.budget > 0 && stats.remaining < 0);
		demoBanner.hidden = !isDemo;
	}

	/* ---------------- Trip meta edit ---------------- */
	const editTripBtn = document.querySelector('#edit-trip-btn');
	const tripEditForm = document.querySelector('#trip-edit-form');
	const fieldDestination = document.querySelector('#field-destination');
	const fieldStart = document.querySelector('#field-start');
	const fieldEnd = document.querySelector('#field-end');
	const fieldBudget = document.querySelector('#field-budget');
	const fieldCurrency = document.querySelector('#field-currency');

	editTripBtn.addEventListener('click', () => {
		const opening = tripEditForm.hidden;
		if (opening) {
			fieldDestination.value = state.meta.destination || '';
			fieldStart.value = state.meta.startDate || '';
			fieldEnd.value = state.meta.endDate || '';
			fieldBudget.value = state.meta.budget || '';
			fieldCurrency.value = state.meta.currency || '₹';
		}
		tripEditForm.hidden = !opening;
	});

	tripEditForm.addEventListener('submit', (event) => {
		event.preventDefault();
		state.meta.destination = fieldDestination.value.trim() || 'Untitled trip';
		state.meta.startDate = fieldStart.value;
		state.meta.endDate = fieldEnd.value;
		state.meta.budget = Number(fieldBudget.value) || 0;
		state.meta.currency = fieldCurrency.value;
		tripEditForm.hidden = true;
		saveState();
		renderAll();
		showToast('Trip details updated.');
	});
	document.querySelector('#trip-edit-cancel').addEventListener('click', () => { tripEditForm.hidden = true; });

	/* ---------------- Day rail ---------------- */
	const dayRailEl = document.querySelector('#day-rail');
	const addDayBtn = document.querySelector('#add-day-btn');

	function renderDayRail(stats) {
		if (!state.days.find((d) => d.id === activeDayId)) {
			activeDayId = state.days[0] ? state.days[0].id : null;
		}
		dayRailEl.innerHTML = state.days.map((day, idx) => {
			const dayStat = stats.byDay.find((d) => d.dayId === day.id);
			const isOver = stats.dailyTarget && dayStat && dayStat.total > stats.dailyTarget * 1.15;
			const isActive = day.id === activeDayId;
			return `
				<button type="button" class="day-tab${isActive ? ' is-active' : ''}${isOver ? ' is-over' : ''}" data-day-id="${day.id}" role="tab" aria-selected="${isActive}">
					<button type="button" class="day-tab-remove" data-remove-day="${day.id}" aria-label="Remove day ${idx + 1}" title="Remove day">&times;</button>
					<span class="day-tab-label">Day ${idx + 1}</span>
					<span class="day-tab-date">${day.date ? formatDateShort(day.date) : `Day ${idx + 1}`}</span>
					<span class="day-tab-cost"><span class="day-tab-flag" aria-hidden="true"></span>${fmtMoney(dayStat ? dayStat.total : 0)}</span>
				</button>`;
		}).join('') || '<p style="color:var(--muted);font-size:.82rem;">No days yet — add one to start planning.</p>';

		dayRailEl.querySelectorAll('.day-tab').forEach((btn) => {
			btn.addEventListener('click', (e) => {
				if (e.target.closest('[data-remove-day]')) return;
				activeDayId = btn.dataset.dayId;
				renderAll();
			});
		});
		dayRailEl.querySelectorAll('[data-remove-day]').forEach((btn) => {
			btn.addEventListener('click', (e) => {
				e.stopPropagation();
				const dayId = btn.dataset.removeDay;
				const day = state.days.find((d) => d.id === dayId);
				if (day && day.stops.length && !window.confirm(`Remove this day and its ${day.stops.length} stop(s)?`)) return;
				state.days = state.days.filter((d) => d.id !== dayId);
				if (activeDayId === dayId) activeDayId = state.days[0] ? state.days[0].id : null;
				saveState();
				renderAll();
				showToast('Day removed.');
			});
		});
	}

	addDayBtn.addEventListener('click', () => {
		const lastDay = state.days[state.days.length - 1];
		const nextDate = lastDay && lastDay.date ? addDaysISO(lastDay.date, 1) : '';
		const newDay = { id: uid(), date: nextDate, stops: [] };
		state.days.push(newDay);
		activeDayId = newDay.id;
		if (nextDate) state.meta.endDate = nextDate;
		saveState();
		renderAll();
		showToast('Day added.');
	});

	/* ---------------- Stop list ---------------- */
	const stopListEl = document.querySelector('#stop-list');
	const filterChipsEl = document.querySelector('#filter-chips');
	const addStopBtn = document.querySelector('#add-stop-btn');
	const stopForm = document.querySelector('#stop-form');
	const stopFormTitle = document.querySelector('#stop-form-title');
	const fieldStopTime = document.querySelector('#field-stop-time');
	const fieldStopTitle = document.querySelector('#field-stop-title');
	const fieldStopCategory = document.querySelector('#field-stop-category');
	const fieldStopCost = document.querySelector('#field-stop-cost');
	const fieldStopNotes = document.querySelector('#field-stop-notes');

	function currentDay() { return state.days.find((d) => d.id === activeDayId) || null; }

	function renderFilterChips() {
		const chips = [{ key: 'all', label: 'All' }].concat(CATEGORY_ORDER.map((c) => ({ key: c, label: CATEGORIES[c].label })));
		filterChipsEl.innerHTML = chips.map((c) => `<button type="button" class="filter-chip${activeFilter === c.key ? ' is-active' : ''}" data-filter="${c.key}">${c.label}</button>`).join('');
		filterChipsEl.querySelectorAll('.filter-chip').forEach((btn) => {
			btn.addEventListener('click', () => { activeFilter = btn.dataset.filter; renderStopList(); });
		});
	}

	function stopCardHtml(stop) {
		const cat = CATEGORIES[stop.category] || CATEGORIES.other;
		return `
			<div class="stop-card" draggable="true" data-stop-id="${stop.id}">
				<span class="stop-drag-handle" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span></span>
				<span class="stop-time">${stop.time ? escapeHtml(stop.time) : '—'}</span>
				<span class="stop-main">
					<span class="stop-title-row">
						<span class="stop-title">${escapeHtml(stop.title)}</span>
						<span class="cat-chip"><span class="cat-dot" style="background:${catColor(stop.category)}"></span>${cat.label}</span>
					</span>
					${stop.notes ? `<p class="stop-notes">${escapeHtml(stop.notes)}</p>` : ''}
				</span>
				<span class="stop-side">
					<span class="stop-cost">${fmtMoney(Number(stop.cost) || 0)}</span>
					<span class="stop-actions">
						<button type="button" class="icon-button" data-edit-stop="${stop.id}" aria-label="Edit stop" title="Edit">
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
						</button>
						<button type="button" class="icon-button danger" data-delete-stop="${stop.id}" aria-label="Delete stop" title="Delete">
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16"/><path d="M9 6V4h6v2"/><path d="M6 6l1 14h10l1-14"/></svg>
						</button>
					</span>
				</span>
			</div>`;
	}

	function renderStopList() {
		const day = currentDay();
		if (!day) {
			stopListEl.innerHTML = `<div class="stop-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg><span>Add a day to start building your itinerary.</span></div>`;
			addStopBtn.disabled = true;
			return;
		}
		addStopBtn.disabled = false;
		const stops = day.stops.filter((s) => activeFilter === 'all' || s.category === activeFilter);
		if (!stops.length) {
			stopListEl.innerHTML = `<div class="stop-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20 9 17l6 3 5-3V4l-5 3-6-3-5 3z"/><line x1="9" y1="17" x2="9" y2="7"/><line x1="15" y1="20" x2="15" y2="10"/></svg><span>${activeFilter === 'all' ? 'No stops on this day yet. Add the first one.' : 'Nothing in this category for this day.'}</span></div>`;
			return;
		}
		stopListEl.innerHTML = stops.map(stopCardHtml).join('');
		attachStopCardEvents();
	}

	function attachStopCardEvents() {
		stopListEl.querySelectorAll('[data-edit-stop]').forEach((btn) => {
			btn.addEventListener('click', () => openStopForm(btn.dataset.editStop));
		});
		stopListEl.querySelectorAll('[data-delete-stop]').forEach((btn) => {
			btn.addEventListener('click', () => {
				const day = currentDay();
				if (!day) return;
				const stop = day.stops.find((s) => s.id === btn.dataset.deleteStop);
				if (stop && !window.confirm(`Delete "${stop.title}"?`)) return;
				day.stops = day.stops.filter((s) => s.id !== btn.dataset.deleteStop);
				saveState();
				renderAll();
				showToast('Stop deleted.');
			});
		});
		stopListEl.querySelectorAll('.stop-card').forEach((card) => {
			card.addEventListener('dragstart', () => { dragStopId = card.dataset.stopId; card.classList.add('is-dragging'); });
			card.addEventListener('dragend', () => { card.classList.remove('is-dragging'); dragStopId = null; clearDragOverStyles(); });
			card.addEventListener('dragover', (e) => {
				e.preventDefault();
				clearDragOverStyles();
				const rect = card.getBoundingClientRect();
				const before = e.clientY - rect.top < rect.height / 2;
				card.classList.add(before ? 'drag-over-top' : 'drag-over-bottom');
			});
			card.addEventListener('drop', (e) => {
				e.preventDefault();
				const day = currentDay();
				if (!day || !dragStopId || dragStopId === card.dataset.stopId) return;
				const rect = card.getBoundingClientRect();
				const before = e.clientY - rect.top < rect.height / 2;
				const fromIdx = day.stops.findIndex((s) => s.id === dragStopId);
				if (fromIdx === -1) return;
				const [moved] = day.stops.splice(fromIdx, 1);
				let toIdx = day.stops.findIndex((s) => s.id === card.dataset.stopId);
				if (toIdx === -1) toIdx = day.stops.length;
				day.stops.splice(before ? toIdx : toIdx + 1, 0, moved);
				saveState();
				renderAll();
			});
		});
	}
	function clearDragOverStyles() {
		stopListEl.querySelectorAll('.drag-over-top, .drag-over-bottom').forEach((el) => el.classList.remove('drag-over-top', 'drag-over-bottom'));
	}

	function openStopForm(stopId) {
		const day = currentDay();
		if (!day) return;
		editingStopId = stopId || null;
		if (stopId) {
			const stop = day.stops.find((s) => s.id === stopId);
			if (!stop) return;
			stopFormTitle.textContent = 'Edit stop';
			fieldStopTime.value = stop.time || '';
			fieldStopTitle.value = stop.title || '';
			fieldStopCategory.value = stop.category || 'activity';
			fieldStopCost.value = stop.cost || 0;
			fieldStopNotes.value = stop.notes || '';
		} else {
			stopFormTitle.textContent = 'Add a stop';
			stopForm.reset();
			fieldStopCategory.value = 'activity';
		}
		stopForm.hidden = false;
		fieldStopTitle.focus();
		stopForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
	}

	addStopBtn.addEventListener('click', () => openStopForm(null));
	document.querySelector('#stop-form-cancel').addEventListener('click', () => { stopForm.hidden = true; editingStopId = null; });

	stopForm.addEventListener('submit', (event) => {
		event.preventDefault();
		const day = currentDay();
		if (!day) return;
		const title = fieldStopTitle.value.trim();
		if (!title) { fieldStopTitle.focus(); return; }
		const payload = {
			time: fieldStopTime.value,
			title,
			category: fieldStopCategory.value,
			cost: Number(fieldStopCost.value) || 0,
			notes: fieldStopNotes.value.trim()
		};
		if (editingStopId) {
			const stop = day.stops.find((s) => s.id === editingStopId);
			if (stop) Object.assign(stop, payload);
		} else {
			day.stops.push({ id: uid(), ...payload });
		}
		day.stops.sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
		stopForm.hidden = true;
		editingStopId = null;
		saveState();
		renderAll();
		showToast(editingStopId ? 'Stop updated.' : 'Stop added.');
	});

	/* ---------------- Budget: total edit ---------------- */
	const budgetInput = document.querySelector('#budget-input');
	const budgetCurrencySelect = document.querySelector('#budget-currency');
	budgetInput.addEventListener('change', () => {
		state.meta.budget = Number(budgetInput.value) || 0;
		saveState();
		renderAll();
	});
	budgetCurrencySelect.addEventListener('change', () => {
		state.meta.currency = budgetCurrencySelect.value;
		saveState();
		renderAll();
	});

	/* ---------------- Budget: donut (pie) chart ---------------- */
	const donutSvg = document.querySelector('#donut-svg');
	const donutCenter = document.querySelector('#donut-center');

	function renderDonut(stats) {
		const r = 60, cx = 80, cy = 80, sw = 22;
		const circumference = 2 * Math.PI * r;
		let offset = 0;
		let circles = '';
		if (stats.totalCost > 0) {
			CATEGORY_ORDER.forEach((cat) => {
				const amount = stats.byCategory[cat] || 0;
				if (amount <= 0) return;
				const frac = amount / stats.totalCost;
				const len = frac * circumference;
				circles += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${catColor(cat)}" stroke-width="${sw}" stroke-dasharray="${len} ${circumference - len}" stroke-dashoffset="${-offset}"></circle>`;
				offset += len;
			});
		} else {
			circles = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#e4e9e7" stroke-width="${sw}"></circle>`;
		}
		donutSvg.setAttribute('viewBox', '0 0 160 160');
		donutSvg.innerHTML = circles;

		let stateClass = 'state-ok', stateLabel = 'On track';
		if (stats.percentUsed !== null) {
			if (stats.percentUsed > 100) { stateClass = 'state-over'; stateLabel = 'Over budget'; }
			else if (stats.percentUsed >= 85) { stateClass = 'state-warn'; stateLabel = 'Near limit'; }
		} else {
			stateLabel = 'No budget set';
		}
		donutCenter.innerHTML = `
			<span class="donut-value">${fmtMoney(stats.totalCost)}</span>
			<span class="donut-label">Total planned</span>
			<span class="donut-state ${stateClass}">${stats.percentUsed !== null ? Math.round(stats.percentUsed) + '% of budget · ' : ''}${stateLabel}</span>`;
	}

	/* ---------------- Budget: legend ---------------- */
	const legendEl = document.querySelector('#budget-legend');
	function renderLegend(stats) {
		legendEl.innerHTML = CATEGORY_ORDER.map((cat) => {
			const amount = stats.byCategory[cat] || 0;
			const pct = stats.totalCost > 0 ? (amount / stats.totalCost) * 100 : 0;
			return `
				<li>
					<span class="cat-dot" style="background:${catColor(cat)}"></span>
					<span class="legend-name">${CATEGORIES[cat].label}</span>
					<span class="legend-amount">${fmtMoney(amount)} · ${Math.round(pct)}%</span>
					<span class="legend-track"><span class="legend-fill" style="width:${pct}%;background:${catColor(cat)}"></span></span>
				</li>`;
		}).join('');
	}

	/* ---------------- Budget: mini stats ---------------- */
	const budgetStatsEl = document.querySelector('#budget-stats');
	function renderBudgetStats(stats) {
		budgetStatsEl.innerHTML = `
			<div class="mini-stat"><div class="mini-stat-label">Avg / day</div><div class="mini-stat-value">${fmtMoney(stats.avgPerDay)}</div></div>
			<div class="mini-stat"><div class="mini-stat-label">Daily target</div><div class="mini-stat-value">${stats.dailyTarget !== null ? fmtMoney(stats.dailyTarget) : '—'}</div></div>
			<div class="mini-stat"><div class="mini-stat-label">Total spent</div><div class="mini-stat-value">${fmtMoney(stats.totalCost)}</div></div>
			<div class="mini-stat"><div class="mini-stat-label">Remaining</div><div class="mini-stat-value${stats.budget > 0 && stats.remaining < 0 ? ' is-negative' : ''}">${stats.budget > 0 ? fmtMoney(stats.remaining) : '—'}</div></div>`;
	}

	/* ---------------- Budget: bar chart ---------------- */
	const barChartEl = document.querySelector('#budget-bar-chart');
	function renderBarChart(stats) {
		if (!stats.byDay.length) { barChartEl.innerHTML = '<p style="color:var(--muted);font-size:.78rem;">Add days to see daily spend.</p>'; return; }
		const maxVal = Math.max(...stats.byDay.map((d) => d.total), stats.dailyTarget || 0, 1);
		let targetLine = '';
		if (stats.dailyTarget) {
			const fromBottomPct = (stats.dailyTarget / maxVal) * 100;
			targetLine = `<div class="budget-bar-target-line" style="bottom:${fromBottomPct}%;"><span>Target</span></div>`;
		}
		const bars = stats.byDay.map((d, idx) => {
			const isOver = stats.dailyTarget && d.total > stats.dailyTarget * 1.15;
			const heightPct = Math.max((d.total / maxVal) * 100, d.total > 0 ? 3 : 0);
			return `
				<div class="bar-col${isOver ? ' is-over' : ''}" title="${fmtMoney(d.total)}">
					<div class="bar" style="height:${heightPct}%"></div>
					<span class="bar-label">D${idx + 1}</span>
				</div>`;
		}).join('');
		barChartEl.innerHTML = targetLine + bars;
	}

	/* ---------------- Budget: alerts ---------------- */
	const alertsEl = document.querySelector('#budget-alerts');
	function renderAlerts(stats) {
		const items = [];
		if (stats.budget > 0 && stats.totalCost > stats.budget) {
			items.push({ type: 'danger', text: `Your trip total is <strong>${fmtMoney(stats.totalCost - stats.budget)}</strong> over your ${fmtMoney(stats.budget)} budget.` });
		}
		stats.overDays.forEach((d) => {
			const idx = stats.byDay.findIndex((x) => x.dayId === d.dayId);
			const over = d.total - stats.dailyTarget;
			items.push({ type: 'warning', text: `<strong>Day ${idx + 1}</strong>${d.date ? ` (${formatDateShort(d.date)})` : ''} is ${fmtMoney(over)} over your ${fmtMoney(stats.dailyTarget)} daily target.` });
		});
		if (!items.length) {
			alertsEl.innerHTML = `<li class="alert-item is-ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.4 2.4L16 10"/></svg><span>${stats.budget > 0 ? 'Every day is within your daily target.' : 'Set a total budget to unlock day-by-day alerts.'}</span></li>`;
			return;
		}
		alertsEl.innerHTML = items.map((it) => `
			<li class="alert-item is-${it.type}">
				<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.3 3.9 2.9 17a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg>
				<span>${it.text}</span>
			</li>`).join('');
	}

	/* ---------------- Suggested split ---------------- */
	const suggestionRowsEl = document.querySelector('#suggestion-rows');
	function renderSuggestions(stats) {
		const base = Object.keys(SUGGESTED_SPLIT).reduce((sum, c) => sum + (stats.byCategory[c] || 0), 0) + (stats.byCategory.other || 0);
		suggestionRowsEl.innerHTML = CATEGORY_ORDER.map((cat) => {
			const amount = stats.byCategory[cat] || 0;
			const actualPct = base > 0 ? (amount / base) * 100 : 0;
			const targetPct = SUGGESTED_SPLIT[cat];
			let diffHtml = '<span class="sugg-diff">—</span>';
			if (targetPct !== undefined && stats.totalCost > 0) {
				const diff = Math.round(actualPct - targetPct);
				const cls = diff > 5 ? 'is-over' : diff < -5 ? 'is-under' : '';
				diffHtml = `<span class="sugg-diff ${cls}">${diff > 0 ? '+' : ''}${diff}%</span>`;
			}
			return `
				<div class="suggestion-row">
					<span class="sugg-name"><span class="cat-dot" style="background:${catColor(cat)}"></span>${CATEGORIES[cat].label}</span>
					<span class="suggestion-track">
						<span class="suggestion-fill" style="width:${Math.min(actualPct, 100)}%;background:${catColor(cat)}"></span>
						${targetPct !== undefined ? `<span class="suggestion-target" style="left:${targetPct}%" title="Suggested ${targetPct}%"></span>` : ''}
					</span>
					${diffHtml}
				</div>`;
		}).join('');
	}

	/* ---------------- Demo banner actions ---------------- */
	document.querySelector('#demo-clear-btn').addEventListener('click', () => {
		if (!window.confirm('Clear the example itinerary and start a blank trip?')) return;
		state = { meta: { destination: '', startDate: '', endDate: '', budget: 0, currency: '₹' }, days: [] };
		isDemo = false;
		activeDayId = state.days[0].id;
		saveState();
		renderAll();
		showToast('Starting fresh.');
	});

	/* ---------------- Print ---------------- */
	const printBtn = document.querySelector('#print-btn');
	if (printBtn) printBtn.addEventListener('click', () => window.print());

	/* ---------------- Render orchestration ---------------- */
	function renderAll() {
		const stats = computeStats();
		budgetInput.value = state.meta.budget || '';
		budgetCurrencySelect.value = state.meta.currency || '₹';
		renderHeader(stats);
		renderDayRail(stats);
		renderFilterChips();
		renderStopList();
		renderDonut(stats);
		renderLegend(stats);
		renderBudgetStats(stats);
		renderBarChart(stats);
		renderAlerts(stats);
		renderSuggestions(stats);
	}

	loadStateAndFetch();
})();
