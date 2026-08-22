(function () {
	'use strict';

	const API_BASE_URL = 'http://localhost:5000/api';
	const SELECTED_TRIP_KEY = 'gt_selected_trip';
	const TRIPS_KEY = 'gt_trips';
	const SELECTED_ACTIVITIES_KEY = 'gt_selected_activities';
	const appShell = document.querySelector('#app-shell');
	const state = { trips: [], trip: null, stop: null, activities: [], selected: {}, filters: {}, groupBy: 'none', sortBy: 'name', query: '' };

	function readJson(key, fallback) { try { const value = JSON.parse(window.localStorage.getItem(key) || 'null'); return value ?? fallback; } catch (error) { return fallback; } }
	function saveSelected() { window.localStorage.setItem(SELECTED_ACTIVITIES_KEY, JSON.stringify(state.selected)); }
	function escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character])); }
	function stopId(stop, index) { return String(stop.id || stop.stop_id || stop.city_id || stop.name || stop.city || index); }
	function stopName(stop) { return stop.city || stop.name || stop.destination || stop.location || 'Unnamed stop'; }
	function activityId(activity, index) { return String(activity.id || activity.activity_id || activity.name || activity.activity_name || index); }
	function activityName(activity) { return activity.name || activity.activity_name || 'Unnamed activity'; }
	function getStops(trip) { return trip ? (trip.stops || trip.destinations || []) : []; }
	function getStopActivities(stop) { return stop ? (stop.activities || []) : []; }
	function valueFor(activity, keys) { return keys.map((key) => activity[key]).find((value) => value !== undefined && value !== null && value !== ''); }
	function availableFields(activities) { return { category: activities.some((item) => valueFor(item, ['category', 'type'])), price: activities.some((item) => valueFor(item, ['price', 'cost'])), rating: activities.some((item) => valueFor(item, ['rating', 'score'])), duration: activities.some((item) => valueFor(item, ['duration', 'length'])) }; }
	function formatPrice(value) { return typeof value === 'number' ? `₹${value.toLocaleString('en-IN')}` : value; }
	function getSelectedForStop() { return state.selected[state.stop ? stopId(state.stop, state.stop.index) : ''] || []; }

	function renderTripContext() {
		const noTrip = document.querySelector('#noTripState');
		const context = document.querySelector('#tripContextPanel');
		const workspace = document.querySelector('#activityWorkspace');
		if (!state.trip) { noTrip.hidden = false; context.hidden = true; workspace.hidden = true; document.querySelector('#trip-context').textContent = 'No trip selected'; return; }
		const stops = getStops(state.trip);
		document.querySelector('#trip-context').textContent = `Planning: ${state.trip.name || state.trip.trip_name || 'Selected trip'}`;
		document.querySelector('#tripName').textContent = state.trip.name || state.trip.trip_name || 'Selected trip';
		document.querySelector('#tripStops').innerHTML = stops.length ? stops.map((stop, index) => `<span class="stop-crumb">${escapeHtml(stopName(stop))}</span>`).join('') : '<span>No stops added yet.</span>';
		const select = document.querySelector('#currentStop');
		select.innerHTML = '<option value="">Select a stop</option>' + stops.map((stop, index) => `<option value="${escapeHtml(stopId(stop, index))}">${escapeHtml(stopName(stop))}</option>`).join('');
		noTrip.hidden = true; context.hidden = false; workspace.hidden = !stops.length;
		if (!stops.length) { document.querySelector('#emptyTitle').textContent = 'No stops added to this trip yet'; document.querySelector('#emptyCopy').textContent = 'Add a stop to your trip before searching for activities.'; noTrip.hidden = false; }
	}

	function configureControls() {
		const fields = availableFields(state.activities);
		const group = document.querySelector('#groupBy');
		group.innerHTML = '<option value="none">None</option>' + (fields.category ? '<option value="category">Category</option>' : '');
		const sort = document.querySelector('#sortBy');
		sort.innerHTML = '<option value="name">Name</option>' + (fields.price ? '<option value="price">Price</option>' : '') + (fields.rating ? '<option value="rating">Rating</option>' : '') + (fields.duration ? '<option value="duration">Duration</option>' : '');
		const panel = document.querySelector('#filterPanel');
		const filterMarkup = (fields.category ? '<label>Category<select data-filter="category"><option value="">All categories</option></select></label>' : '') + (fields.price ? '<label>Maximum price<input data-filter="maxPrice" type="number" min="0" inputmode="numeric" placeholder="No limit"></label>' : '') + (fields.rating ? '<label>Minimum rating<input data-filter="minRating" type="number" min="0" max="5" step="0.1" placeholder="Any rating"></label>' : '') + '<button class="filter-clear" type="button" id="clearFilters">Clear filters</button>';
		panel.innerHTML = filterMarkup;
		if (fields.category) { const categories = [...new Set(state.activities.map((item) => valueFor(item, ['category', 'type'])).filter(Boolean))].sort(); panel.querySelector('[data-filter="category"]').innerHTML += categories.map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join(''); }
		panel.querySelectorAll('[data-filter]').forEach((control) => control.addEventListener('input', () => { state.filters[control.dataset.filter] = control.value; renderResults(); }));
		panel.querySelector('#clearFilters').addEventListener('click', () => { state.filters = {}; panel.querySelectorAll('[data-filter]').forEach((control) => { control.value = ''; }); renderResults(); });
	}

	function filteredActivities() {
		let results = state.activities.filter((activity) => activityName(activity).toLowerCase().includes(state.query.toLowerCase()));
		if (state.filters.category) results = results.filter((item) => valueFor(item, ['category', 'type']) === state.filters.category);
		if (state.filters.maxPrice) results = results.filter((item) => Number(valueFor(item, ['price', 'cost'])) <= Number(state.filters.maxPrice));
		if (state.filters.minRating) results = results.filter((item) => Number(valueFor(item, ['rating', 'score'])) >= Number(state.filters.minRating));
		const sortValue = (item) => state.sortBy === 'name' ? activityName(item).toLowerCase() : (Number(valueFor(item, [state.sortBy])) || 0);
		return results.sort((first, second) => state.sortBy === 'name' ? sortValue(first).localeCompare(sortValue(second)) : sortValue(second) - sortValue(first));
	}

	function activityMarkup(activity, index) { const id = activityId(activity, index); const selected = getSelectedForStop().some((item) => item.id === id); const description = valueFor(activity, ['description', 'summary']); const location = valueFor(activity, ['location', 'address']); const category = valueFor(activity, ['category', 'type']); const rating = valueFor(activity, ['rating', 'score']); const duration = valueFor(activity, ['duration', 'length']); const price = valueFor(activity, ['price', 'cost']); return `<article class="activity-card"><h3>${escapeHtml(activityName(activity))}</h3>${description ? `<p class="activity-description">${escapeHtml(description)}</p>` : ''}<div class="activity-meta">${[location, category, rating ? `★ ${rating}` : '', duration, price !== undefined ? formatPrice(price) : ''].filter(Boolean).map((item) => `<span>${escapeHtml(item)}</span>`).join('')}</div><button class="activity-action${selected ? ' is-added' : ''}" type="button" data-activity-index="${index}">${selected ? 'Added ✓' : 'Add to Trip'}</button></article>`; }
	function renderResults() { const results = filteredActivities(); document.querySelector('#resultCount').textContent = `${results.length} result${results.length === 1 ? '' : 's'}`; const grouped = state.groupBy !== 'none' ? results.reduce((groups, item) => { const key = valueFor(item, [state.groupBy]) || 'Uncategorized'; (groups[key] ||= []).push(item); return groups; }, {}) : { '': results }; document.querySelector('#activityResults').innerHTML = Object.entries(grouped).map(([group, items]) => `${group ? `<h3 class="result-group-title">${escapeHtml(group)}</h3>` : ''}${items.length ? items.map((item) => activityMarkup(item, state.activities.indexOf(item))).join('') : ''}`).join('') || `<p class="result-empty">${state.query ? 'No activities match your search.' : 'No activities available for this stop.'}</p>`; document.querySelectorAll('[data-activity-index]').forEach((button) => button.addEventListener('click', () => toggleActivity(Number(button.dataset.activityIndex)))); renderSelected(); }
	function renderSelected() { const selected = getSelectedForStop(); document.querySelector('#selectedCount').textContent = `${selected.length} selected`; document.querySelector('#selectedResults').innerHTML = selected.length ? selected.map((item) => `<article class="selected-item"><div><h3>${escapeHtml(item.name)}</h3>${item.category ? `<p>${escapeHtml(item.category)}</p>` : ''}</div><button class="remove-button" type="button" data-remove-id="${escapeHtml(item.id)}">Remove</button></article>`).join('') : '<p class="selected-empty">No activities selected for this stop yet.</p>'; document.querySelectorAll('[data-remove-id]').forEach((button) => button.addEventListener('click', () => removeActivity(button.dataset.removeId))); }
	function toggleActivity(index) { const activity = state.activities[index]; if (!activity || !state.stop) return; const key = stopId(state.stop, state.stop.index); const selected = state.selected[key] || []; const id = activityId(activity, index); state.selected[key] = selected.some((item) => item.id === id) ? selected.filter((item) => item.id !== id) : [...selected, { id, name: activityName(activity), category: valueFor(activity, ['category', 'type']) }]; saveSelected(); renderResults(); }
	function removeActivity(id) { const key = stopId(state.stop, state.stop.index); state.selected[key] = (state.selected[key] || []).filter((item) => item.id !== id); saveSelected(); renderResults(); }
	function selectStop(value) { const stops = getStops(state.trip); state.stop = stops.map((stop, index) => Object.assign(stop, { index })).find((stop, index) => stopId(stop, index) === value) || null; state.activities = getStopActivities(state.stop); state.query = ''; state.filters = {}; state.groupBy = 'none'; state.sortBy = 'name'; document.querySelector('#activitySearch').value = ''; document.querySelector('#groupBy').value = 'none'; configureControls(); renderResults(); }

	function initialize() {
		state.trips = readJson(TRIPS_KEY, []); const selectedTripId = String(window.localStorage.getItem(SELECTED_TRIP_KEY) || ''); state.trip = state.trips.find((trip) => String(trip.id || trip.trip_id) === selectedTripId) || state.trips.find((trip) => trip.selected === true) || (state.trips.length === 1 ? state.trips[0] : null); state.selected = readJson(SELECTED_ACTIVITIES_KEY, {}); renderTripContext();
		if (state.trip && getStops(state.trip).length) { const first = getStops(state.trip)[0]; document.querySelector('#currentStop').value = stopId(first, 0); selectStop(stopId(first, 0)); }
		document.querySelector('#currentStop').addEventListener('change', (event) => selectStop(event.target.value)); document.querySelector('#activitySearch').addEventListener('input', (event) => { state.query = event.target.value.trim(); renderResults(); }); document.querySelector('#groupBy').addEventListener('change', (event) => { state.groupBy = event.target.value; renderResults(); }); document.querySelector('#sortBy').addEventListener('change', (event) => { state.sortBy = event.target.value; renderResults(); }); document.querySelector('#filterButton').addEventListener('click', () => { const panel = document.querySelector('#filterPanel'); panel.hidden = !panel.hidden; document.querySelector('#filterButton').setAttribute('aria-expanded', String(!panel.hidden)); }); document.addEventListener('click', (event) => { if (!event.target.closest('.filter-wrap')) { document.querySelector('#filterPanel').hidden = true; document.querySelector('#filterButton').setAttribute('aria-expanded', 'false'); } });
		document.querySelector('#sidebar-toggle').addEventListener('click', () => appShell.classList.toggle('is-collapsed')); document.querySelector('#topbar-toggle').addEventListener('click', () => { const open = appShell.classList.toggle('nav-open'); document.querySelector('#topbar-toggle').setAttribute('aria-expanded', String(open)); }); document.querySelector('#sidebar-scrim').addEventListener('click', () => { appShell.classList.remove('nav-open'); document.querySelector('#topbar-toggle').setAttribute('aria-expanded', 'false'); });
	}
	initialize();
})();