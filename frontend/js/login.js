const loginView = document.querySelector('#login-view');
const registerView = document.querySelector('#register-view');
const successView = document.querySelector('#success-view');
const formMessage = document.querySelector('#form-message');
const loginForm = document.querySelector('#login-form');
const registrationForm = document.querySelector('#registration-form');

const LOGIN_REDIRECT = '../index.html';
const API_BASE_URL = 'http://localhost:5000/api';

function showView(viewName) {
	loginView.hidden = viewName !== 'login';
	registerView.hidden = viewName !== 'register';
	successView.hidden = viewName !== 'success';
	clearMessage();
	window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showMessage(message, type = 'info') {
	formMessage.textContent = message;
	formMessage.className = `form-message ${type}`;
	formMessage.hidden = false;
}

function clearMessage() {
	formMessage.textContent = '';
	formMessage.hidden = true;
	formMessage.className = 'form-message';
}

function showError(inputId, message) {
	const input = document.querySelector(`#${inputId}`);
	const error = document.querySelector(`[data-error-for="${inputId}"]`);
	input.setAttribute('aria-invalid', 'true');
	error.textContent = message;
}

function clearErrors(form) {
	form.querySelectorAll('[aria-invalid="true"]').forEach((input) => input.removeAttribute('aria-invalid'));
	form.querySelectorAll('.field-error').forEach((error) => { error.textContent = ''; });
}

function validateLoginForm() {
	clearErrors(loginForm);
	let isValid = true;
	const identity = document.querySelector('#login-identity');
	const password = document.querySelector('#login-password');

	if (!identity.value.trim()) {
		showError(identity.id, 'Enter your email address.');
		isValid = false;
	}
	if (!password.value) {
		showError(password.id, 'Enter your password.');
		isValid = false;
	}
	return isValid;
}

function validateRegistrationForm() {
	clearErrors(registrationForm);
	const formData = new FormData(registrationForm);
	const values = Object.fromEntries(formData.entries());
	const fields = [
		['first-name', 'firstName', 'Enter your first name.'],
		['last-name', 'lastName', 'Enter your last name.'],
		['city', 'city', 'Enter your city.'],
		['country', 'country', 'Enter your country.']
	];
	let isValid = true;

	fields.forEach(([id, key, message]) => {
		if (!values[key].trim()) {
			showError(id, message);
			isValid = false;
		}
	});
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
		showError('email', 'Enter a valid email address.');
		isValid = false;
	}
	if ((values.phone.match(/\d/g) || []).length < 7) {
		showError('phone', 'Enter a phone number with at least 7 digits.');
		isValid = false;
	}
	if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(values.password)) {
		showError('registration-password', 'Use 8+ characters with uppercase, lowercase, and a number.');
		isValid = false;
	}
	if (values.password !== values.confirmPassword) {
		showError('confirm-password', 'Passwords do not match.');
		isValid = false;
	}
	return isValid;
}

async function handleLogin() {
	if (!validateLoginForm()) return;
	const formData = new FormData(loginForm);
	const identity = formData.get('identity').trim();

	try {
		showMessage('Signing you in...', 'info');
		const response = await fetch(`${API_BASE_URL}/login`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				email: identity,
				password: formData.get('password')
			})
		});
		const result = await response.json();

		if (!response.ok || !result.success) {
			throw new Error(result.message || 'Unable to sign in.');
		}

		window.localStorage.setItem('gt_user', JSON.stringify(result.user));
		window.localStorage.setItem('gt_display_name', `${result.user.firstName} ${result.user.lastName}`);
		window.location.href = LOGIN_REDIRECT;
	} catch (error) {
		showMessage(error.message || 'Unable to connect to the server.', 'error');
	}
}

async function handleRegistration() {
	if (!validateRegistrationForm()) return;
	const formData = new FormData(registrationForm);
	const payload = Object.fromEntries(formData.entries());
	delete payload.confirmPassword;

	try {
		showMessage('Creating your profile...', 'info');
		const response = await fetch(`${API_BASE_URL}/signup`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(payload)
		});
		const result = await response.json();

		if (!response.ok || !result.success) {
			const detailedMsg = result.error ? `${result.message} (${result.error})` : result.message;
			throw new Error(detailedMsg || 'Unable to create your account.');
		}

		showView('success');
	} catch (error) {
		showMessage(error.message || 'Unable to connect to the server.', 'error');
	}
}

function togglePasswordVisibility(event) {
	const button = event.currentTarget;
	const input = document.querySelector(`#${button.dataset.passwordTarget}`);
	const isPassword = input.type === 'password';
	input.type = isPassword ? 'text' : 'password';
	button.textContent = isPassword ? 'Hide' : 'Show';
	button.setAttribute('aria-label', `${isPassword ? 'Hide' : 'Show'} password`);
}

document.querySelectorAll('[data-show-view]').forEach((button) => {
	button.addEventListener('click', () => showView(button.dataset.showView));
});
document.querySelectorAll('.password-toggle').forEach((button) => button.addEventListener('click', togglePasswordVisibility));
loginForm.addEventListener('submit', (event) => { event.preventDefault(); handleLogin(); });
registrationForm.addEventListener('submit', (event) => { event.preventDefault(); handleRegistration(); });
