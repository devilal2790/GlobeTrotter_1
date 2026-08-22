const form = document.querySelector('#createTripForm');
const destinationInput = document.querySelector('#destination_id');
const suggestions = document.querySelector('#destinationSuggestions');
const startDate = document.querySelector('#start_date');
const endDate = document.querySelector('#end_date');
const durationInput = document.querySelector('#duration');
const durationDisplay = document.querySelector('#durationDisplay');
const budgetInput = document.querySelector('#budget');
const budgetDisplay = document.querySelector('#budgetDisplay');
const budgetPerDay = document.querySelector('#budgetPerDay');
const formMessage = document.querySelector('#formMessage');
const destinations = ['Ahmedabad', 'Goa', 'Jaipur', 'Manali', 'Udaipur', 'Mumbai', 'Delhi', 'Kerala', 'Shimla', 'Rann of Kutch'];
const places = [
	{ name: 'Ahmedabad', category: 'Culture & craft', cost: '₹1,500', rating: '4.7', duration: '2–3 hrs', image: 'https://images.unsplash.com/photo-1595658658481-d53d3f999875?auto=format&fit=crop&w=600&q=80' },
	{ name: 'Goa', category: 'Coast & calm', cost: '₹2,800', rating: '4.9', duration: 'Full day', image: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=600&q=80' },
	{ name: 'Jaipur', category: 'Heritage', cost: '₹1,800', rating: '4.8', duration: '4–5 hrs', image: 'https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=600&q=80' },
	{ name: 'Manali', category: 'Mountains', cost: '₹2,200', rating: '4.8', duration: 'Half day', image: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=600&q=80' },
	{ name: 'Udaipur', category: 'Lakeside', cost: '₹1,650', rating: '4.7', duration: '3–4 hrs', image: 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=600&q=80' },
	{ name: 'Rann of Kutch', category: 'Wild & wide', cost: '₹2,400', rating: '4.9', duration: 'Full day', image: 'https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=600&q=80' }
];
const selectedPlaces = new Set();

const appShell = document.querySelector('#app-shell');
const sidebarToggle = document.querySelector('#sidebar-toggle');
const topbarToggle = document.querySelector('#topbar-toggle');
const sidebarScrim = document.querySelector('#sidebar-scrim');

function setSidebarCollapsed(isCollapsed) {
	appShell.classList.toggle('is-collapsed', isCollapsed);
	sidebarToggle.setAttribute('aria-expanded', String(!isCollapsed));
	sidebarToggle.setAttribute('aria-label', isCollapsed ? 'Expand navigation' : 'Collapse navigation');
}

function closeMobileNav() {
	appShell.classList.remove('nav-open');
	topbarToggle.setAttribute('aria-expanded', 'false');
}

sidebarToggle.addEventListener('click', () => setSidebarCollapsed(!appShell.classList.contains('is-collapsed')));
topbarToggle.addEventListener('click', () => {
	const isOpen = appShell.classList.toggle('nav-open');
	topbarToggle.setAttribute('aria-expanded', String(isOpen));
});
sidebarScrim.addEventListener('click', closeMobileNav);
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeMobileNav(); });

function formatMoney(value) { return `₹${Number(value).toLocaleString('en-IN')}`; }
function showError(id, message) { const input = document.querySelector(`#${id}`); const error = document.querySelector(`[data-error-for="${id}"]`); if (input) input.setAttribute('aria-invalid', 'true'); if (error) error.textContent = message; }
function clearErrors() { form.querySelectorAll('[aria-invalid="true"]').forEach((input) => input.removeAttribute('aria-invalid')); form.querySelectorAll('.field-error').forEach((error) => { error.textContent = ''; }); }
function getDateValues() { if (!startDate.value || !endDate.value) return null; const start = new Date(`${startDate.value}T00:00:00`); const end = new Date(`${endDate.value}T00:00:00`); const days = Math.round((end - start) / 86400000) + 1; return { start, end, days, nights: days - 1 }; }
function updateDuration() { const dateValues = getDateValues(); if (!dateValues || dateValues.days < 1) { durationInput.value = ''; durationDisplay.textContent = 'Select dates to calculate'; budgetPerDay.textContent = 'Add dates first'; document.querySelector('#summaryDates').textContent = 'Awaiting your dates'; document.querySelector('#summaryDuration').textContent = '—'; return; } const duration = `${dateValues.days} days / ${dateValues.nights} nights`; durationInput.value = duration; durationDisplay.textContent = duration; budgetPerDay.textContent = `${formatMoney(Math.round(budgetInput.value / dateValues.days))} / day`; document.querySelector('#summaryDates').textContent = `${dateValues.start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${dateValues.end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`; document.querySelector('#summaryDuration').textContent = duration; updateSummaryBudget(); }
function updateSummaryBudget() { const daily = getDateValues() ? `${formatMoney(Math.round(budgetInput.value / getDateValues().days))} / day` : '— / day'; document.querySelector('#summaryBudget').innerHTML = `${formatMoney(budgetInput.value)} <small id="summaryDaily">${daily}</small>`; }
function updateBudget() { budgetDisplay.value = formatMoney(budgetInput.value); budgetDisplay.textContent = formatMoney(budgetInput.value); updateDuration(); }
function updateSummaryDestination() { document.querySelector('#summaryDestination').textContent = destinationInput.value.trim() || 'Not chosen yet'; }
function renderSuggestions(query = '') { const matches = destinations.filter((destination) => destination.toLowerCase().includes(query.toLowerCase())); suggestions.innerHTML = matches.map((destination) => `<button type="button" class="suggestion" role="option">${destination}</button>`).join(''); suggestions.hidden = matches.length === 0; suggestions.querySelectorAll('.suggestion').forEach((button) => button.addEventListener('click', () => { destinationInput.value = button.textContent; suggestions.hidden = true; destinationInput.removeAttribute('aria-invalid'); updateSummaryDestination(); })); }
function renderPlaces() { document.querySelector('#placeGrid').innerHTML = places.map((place, index) => `<article class="place-card"><img class="place-image" src="${place.image}" alt="${place.name}" loading="lazy"><div class="place-content"><h3>${place.name}</h3><p class="place-meta">${place.category}</p><div class="place-bottom"><span><strong>★ ${place.rating}</strong> · ${place.duration}</span><button class="add-place" type="button" data-place-index="${index}">Add to trip</button></div></div></article>`).join(''); document.querySelectorAll('.add-place').forEach((button) => button.addEventListener('click', () => { const index = Number(button.dataset.placeIndex); if (selectedPlaces.has(index)) { selectedPlaces.delete(index); button.classList.remove('added'); button.textContent = 'Add to trip'; } else { selectedPlaces.add(index); button.classList.add('added'); button.textContent = 'Added'; } })); }
function validateForm() { clearErrors(); let valid = true; if (!document.querySelector('#trip_name').value.trim()) { showError('trip_name', 'Give your trip a name.'); valid = false; } if (!destinationInput.value.trim() || !destinations.some((item) => item.toLowerCase() === destinationInput.value.trim().toLowerCase())) { showError('destination_id', 'Choose a destination from the suggestions.'); valid = false; } if (!startDate.value) { showError('start_date', 'Choose a start date.'); valid = false; } if (!endDate.value) { showError('end_date', 'Choose an end date.'); valid = false; } else if (startDate.value && endDate.value < startDate.value) { showError('end_date', 'End date must be after the start date.'); valid = false; } if (!document.querySelector('#travel_style').value) { document.querySelector('[data-error-for="travel_style"]').textContent = 'Choose one travel style.'; valid = false; } return valid; }

const today = new Date().toISOString().split('T')[0];
startDate.min = today;
endDate.min = today;
destinationInput.addEventListener('input', () => { renderSuggestions(destinationInput.value); updateSummaryDestination(); });
destinationInput.addEventListener('focus', () => renderSuggestions(destinationInput.value));
document.addEventListener('click', (event) => { if (!event.target.closest('.destination-field')) suggestions.hidden = true; });
startDate.addEventListener('change', () => { endDate.min = startDate.value || today; if (endDate.value && endDate.value < startDate.value) endDate.value = ''; updateDuration(); });
endDate.addEventListener('change', updateDuration);
budgetInput.addEventListener('input', updateBudget);
document.querySelectorAll('.single-choice .choice-chip').forEach((chip) => chip.addEventListener('click', () => { document.querySelectorAll('.single-choice .choice-chip').forEach((item) => { item.classList.remove('selected'); item.setAttribute('aria-checked', 'false'); }); chip.classList.add('selected'); chip.setAttribute('aria-checked', 'true'); document.querySelector('#travel_style').value = chip.dataset.value; document.querySelector('[data-error-for="travel_style"]').textContent = ''; document.querySelector('#summaryStyle').textContent = chip.dataset.value; }));
document.querySelectorAll('.interest-list .choice-chip').forEach((chip) => chip.addEventListener('click', () => { chip.classList.toggle('selected'); const selectedInterests = [...document.querySelectorAll('.interest-list .selected')].map((item) => item.dataset.value); document.querySelector('#interestInputs').innerHTML = selectedInterests.map((interest) => `<input type="hidden" name="interests[]" value="${interest}">`).join(''); document.querySelector('#summaryInterests').textContent = `${selectedInterests.length} selected`; }));
const uploadZone = document.querySelector('#uploadZone');
const coverInput = document.querySelector('#cover_image');
coverInput.addEventListener('change', () => { const [file] = coverInput.files; if (file) showCover(file); });
['dragenter', 'dragover'].forEach((eventName) => uploadZone.addEventListener(eventName, (event) => { event.preventDefault(); uploadZone.classList.add('is-dragging'); }));
['dragleave', 'drop'].forEach((eventName) => uploadZone.addEventListener(eventName, (event) => { event.preventDefault(); uploadZone.classList.remove('is-dragging'); }));
uploadZone.addEventListener('drop', (event) => { const [file] = event.dataTransfer.files; if (file && file.type.startsWith('image/')) { const transfer = new DataTransfer(); transfer.items.add(file); coverInput.files = transfer.files; showCover(file); } });
function showCover(file) { const preview = document.querySelector('#coverPreview'); preview.src = URL.createObjectURL(file); preview.hidden = false; }
form.addEventListener('submit', async (event) => {
	event.preventDefault();
	if (!validateForm()) {
		formMessage.textContent = 'Complete the highlighted fields before creating your trip.';
		formMessage.className = 'form-message error';
		formMessage.hidden = false;
		document.querySelector('[aria-invalid="true"]')?.focus();
		return;
	}
	
	const userRaw = window.localStorage.getItem('gt_user');
	if (!userRaw) {
		formMessage.textContent = 'You must be logged in to create a trip.';
		formMessage.className = 'form-message error';
		formMessage.hidden = false;
		return;
	}
	const user = JSON.parse(userRaw);

	const tripData = {
		userId: user.id,
		userName: `${user.firstName} ${user.lastName}`.trim(),
		tripName: document.querySelector('#trip_name').value.trim(),
		destination: destinationInput.value.trim(),
		members: 1, // Defaulting to 1 as there's no member field in this form yet
		startDate: startDate.value,
		endDate: endDate.value,
		cost: Number(budgetInput.value)
	};

	try {
		formMessage.textContent = 'Saving your trip...';
		formMessage.className = 'form-message info';
		formMessage.hidden = false;

		const hostname = window.location.hostname || 'localhost';
		const response = await fetch(`http://${hostname}:5000/api/trips`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(tripData)
		});

		const result = await response.json();

		if (!response.ok || !result.success) {
			throw new Error(result.message || 'Unable to save trip.');
		}

		formMessage.textContent = 'Trip created successfully! Redirecting...';
		formMessage.className = 'form-message success';
		
		setTimeout(() => {
			window.location.href = '../index.html';
		}, 1500);

	} catch (error) {
		console.error('Error saving trip:', error);
		formMessage.textContent = error.message || 'An error occurred while connecting to the server.';
		formMessage.className = 'form-message error';
	}
});
renderPlaces(); updateBudget();