(function () {
	'use strict';

	// BACKEND INTEGRATION PLACEHOLDER: replace this array with Odoo/API trip data.
	const existingTrips = [];
	const appShell = document.querySelector('#app-shell');
	const tripCount = document.querySelector('#trip-count');
	const noTripsState = document.querySelector('#no-trips-state');
	const toast = document.querySelector('#toast');
	let toastTimer = null;

	function escapeHtml(value) {
		return String(value ?? '').replace(/[&<>\'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character]));
	}

	function formatDate(value) {
		if (!value) return '—';
		return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${value}T00:00:00`));
	}

	function formatBudget(value) {
		return `₹${Number(value || 0).toLocaleString('en-IN')}`;
	}

	function getTripStatus(trip) {
		return String(trip.status || 'upcoming').toLowerCase();
	}

	function timeLabel(trip, status) {
		const start = new Date(`${trip.start || trip.start_date}T00:00:00`);
		const end = new Date(`${trip.end || trip.end_date}T00:00:00`);
		const today = new Date();
		today.setHours(0, 0, 0, 0);
		const days = Math.round(((status === 'completed' ? today : start) - (status === 'completed' ? end : today)) / 86400000);
		if (status === 'ongoing') return 'In progress';
		if (status === 'completed') return `${Math.max(days, 0)} day${days === 1 ? '' : 's'} ago`;
		if (days >= 30) return `${Math.floor(days / 30)} month${Math.floor(days / 30) === 1 ? '' : 's'} to go`;
		if (days >= 7) return `${Math.floor(days / 7)} week${Math.floor(days / 7) === 1 ? '' : 's'} to go`;
		return `${Math.max(days, 0)} day${days === 1 ? '' : 's'} to go`;
	}

	function renderActivities(activities) {
		if (!activities.length) return '<p class="nested-empty">No activities added yet.</p><button class="placeholder-button" type="button" data-placeholder-action="Add Activity">＋ Add Activity</button>';
		return `<ul class="activity-list">${activities.map((activity) => `<li><strong>${escapeHtml(activity.name || activity.activity_name || 'Activity')}</strong><span>${formatDate(activity.date || activity.activity_date)}${activity.time || activity.activity_time ? ` · ${escapeHtml(activity.time || activity.activity_time)}` : ''}</span></li>`).join('')}</ul><button class="placeholder-button" type="button" data-placeholder-action="Add Activity">＋ Add Activity</button>`;
	}

	function renderStops(trip) {
		const stops = trip.stops || trip.destinations || [];
		if (!stops.length) return '<p class="nested-empty">No stops added yet.</p><button class="placeholder-button" type="button" data-placeholder-action="Add Stop">＋ Add Stop</button>';
		return `<div class="stop-list">${stops.map((stop) => `<article class="stop-item"><div><h4>${escapeHtml(stop.city || stop.name || stop.destination || 'Destination')}</h4><p>${formatDate(stop.start_date || stop.start)} → ${formatDate(stop.end_date || stop.end)}</p></div><div class="activities-block"><h5>Activities</h5>${renderActivities(stop.activities || [])}</div></article>`).join('')}</div><button class="placeholder-button" type="button" data-placeholder-action="Add Stop">＋ Add Stop</button>`;
	}

	function showToast(message) {
		toast.textContent = message;
		toast.classList.add('is-visible');
		window.clearTimeout(toastTimer);
		toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 3200);
	}

	function renderTripCard(trip, status) {
		const stops = trip.stops || trip.destinations || [];
		const activities = trip.activities || [];
		const image = trip.image || trip.cover_image || '';
		const location = trip.location || trip.city || trip.destination || '';
		const imageMarkup = image ? `<img class="trip-image" src="${escapeHtml(image)}" alt="${escapeHtml(location || trip.name || trip.trip_name || 'Trip')} destination">` : '<div class="trip-image-placeholder" aria-hidden="true">⌁</div>';
		return `<article class="trip-card"><div class="trip-card-visual">${imageMarkup}<span class="trip-status status-${escapeHtml(status)}">${escapeHtml(status.toUpperCase())}</span></div><div class="trip-card-body"><div class="trip-time">${timeLabel(trip, status)}</div><h4>${escapeHtml(trip.name || trip.trip_name)}</h4>${location ? `<p class="trip-location">${escapeHtml(location)}</p>` : ''}<div class="trip-dates">${formatDate(trip.start || trip.start_date)} → ${formatDate(trip.end || trip.end_date)}</div><p class="trip-description">${escapeHtml(trip.description || 'No description available.')}</p><div class="trip-footer"><strong>${formatBudget(trip.budget)}</strong><button class="trip-view" type="button" data-trip-id="${escapeHtml(trip.id || '')}">View Itinerary</button></div><section class="trip-stops" aria-label="Destinations and stops"><h5>Destinations / Stops</h5>${stops.length ? `<p>${stops.length} stop${stops.length === 1 ? '' : 's'} added</p>` : '<p class="nested-empty">No stops added yet.</p>'}<button class="placeholder-button" type="button" data-placeholder-action="Add Stop">＋ Add Stop</button></section><section class="trip-activities" aria-label="Activities"><h5>Activities</h5>${activities.length ? `<p>${activities.length} activit${activities.length === 1 ? 'y' : 'ies'} added</p>` : '<p class="nested-empty">No activities added yet.</p>'}<button class="placeholder-button" type="button" data-placeholder-action="Add Activity">＋ Add Activity</button></section></div></article>`;
	}

	function renderSection(status, trips) {
		const container = document.querySelector(`#${status}-trips`);
		const count = document.querySelector(`#${status}-count`);
		count.textContent = `${trips.length} Trip${trips.length === 1 ? '' : 's'}`;
		container.innerHTML = trips.length ? trips.map((trip) => renderTripCard(trip, status)).join('') : `<div class="status-empty">No ${status} trips yet.</div>`;
	}

	function renderTrips() {
		tripCount.textContent = `${existingTrips.length} Trip${existingTrips.length === 1 ? '' : 's'}`;
		noTripsState.hidden = existingTrips.length > 0;
		renderSection('ongoing', existingTrips.filter((trip) => getTripStatus(trip) === 'ongoing'));
		renderSection('upcoming', existingTrips.filter((trip) => getTripStatus(trip) === 'upcoming'));
		renderSection('completed', existingTrips.filter((trip) => getTripStatus(trip) === 'completed'));
	}

	function closeMobileNav() {
		appShell.classList.remove('nav-open');
		document.querySelector('#topbar-toggle').setAttribute('aria-expanded', 'false');
	}

	async function fetchAndRenderTrips() {
		try {
			const userRaw = window.localStorage.getItem('gt_user');
			if (!userRaw) {
				window.location.href = '../pages/login.html';
				return;
			}
			const user = JSON.parse(userRaw);
			
			// Display user details in sidebar
			document.querySelector('#user-name').textContent = `${user.firstName} ${user.lastName}`.trim();
			document.querySelector('#user-avatar').textContent = user.firstName.charAt(0).toUpperCase();

			const hostname = window.location.hostname || 'localhost';
			const response = await fetch(`http://${hostname}:5000/api/trips/user/${user.id}`);
			const result = await response.json();
			
			if (!response.ok || !result.success) {
				throw new Error(result.message || 'Failed to fetch trips');
			}

			// Clear existing trips array (if any) and push fetched ones
			existingTrips.length = 0;
			
			// Map database fields to the fields expected by the UI renderer
			result.trips.forEach(t => {
				existingTrips.push({
					id: t._id,
					trip_name: t.tripName,
					destination: t.destination,
					start_date: t.startDate.split('T')[0],
					end_date: t.endDate.split('T')[0],
					budget: t.cost,
					// Basic logic for ongoing vs upcoming based on start date
					status: new Date(t.startDate) <= new Date() && new Date(t.endDate) >= new Date() ? 'ongoing' : 
							new Date(t.endDate) < new Date() ? 'completed' : 'upcoming'
				});
			});

			renderTrips();
		} catch (error) {
			console.error('Error loading trips:', error);
			showToast('Unable to load your trips from the server.');
			renderTrips(); // Render empty state
		}
	}

	document.querySelector('#sidebar-toggle').addEventListener('click', () => appShell.classList.toggle('is-collapsed'));
	document.querySelector('#topbar-toggle').addEventListener('click', () => {
		appShell.classList.toggle('nav-open');
		document.querySelector('#topbar-toggle').setAttribute('aria-expanded', String(appShell.classList.contains('nav-open')));
	});
	document.querySelector('#sidebar-scrim').addEventListener('click', closeMobileNav);
	document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeMobileNav(); });
	document.querySelector('.trips-view').addEventListener('click', (event) => { const tripButton = event.target.closest('[data-trip-id]'); const placeholder = event.target.closest('[data-placeholder-action]'); if (tripButton) showToast('Trip itinerary viewing will connect to the API.'); if (placeholder) showToast(`${placeholder.dataset.placeholderAction} feature coming soon.`); });
	
	// Start fetching trips
	fetchAndRenderTrips();
})();
