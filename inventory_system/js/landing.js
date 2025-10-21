// js/landing.js

document.addEventListener('DOMContentLoaded', () => {
    const modal = document.getElementById('authModal');
    const loginBtn = document.getElementById('loginBtn');
    const registerBtn = document.getElementById('registerBtn');
    const getStartedBtn = document.getElementById('getStartedBtn');
    const closeModalBtn = document.querySelector('.close-modal-btn');

    const loginFormContainer = document.getElementById('loginFormContainer');
    const registerFormContainer = document.getElementById('registerFormContainer');
    const showRegisterLink = document.getElementById('showRegister');
    const showLoginLink = document.getElementById('showLogin');

    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');

    const API_BASE_URL = '/inventory_system/api/';

    /**
     * Displays a toast notification.
     * @param {string} message The message to display.
     * @param {string} [type='info'] The type of notification ('success', 'error', 'info').
     */
    function showNotification(message, type = 'info') {
        const container = document.getElementById('notification-container');
        if (!container) return;

        const notification = document.createElement('div');
        
        const typeClasses = {
            success: 'bg-green-500 text-white',
            error: 'bg-red-500 text-white',
            info: 'bg-blue-500 text-white',
        };

        const icon = {
            success: '✓',
            error: '✗',
            info: 'ℹ'
        };

        notification.className = `p-4 rounded-lg shadow-lg flex items-center space-x-2 transform transition-all duration-300 translate-x-full ${typeClasses[type] || typeClasses['info']}`;
        notification.innerHTML = `<span>${icon[type] || icon['info']}</span><span>${message}</span>`;
        
        container.appendChild(notification);

        // Animate in
        setTimeout(() => notification.classList.remove('translate-x-full'), 10);

        // Animate out and remove after a delay
        setTimeout(() => {
            notification.classList.add('translate-x-full');
            notification.addEventListener('transitionend', () => notification.remove());
        }, 4000);
    }

    const openModal = () => modal.classList.remove('hidden');
    const closeModal = () => modal.classList.add('hidden');

    const showLoginForm = () => {
        registerFormContainer.classList.add('hidden');
        loginFormContainer.classList.remove('hidden');
        openModal();
    };

    const showRegisterForm = () => {
        loginFormContainer.classList.add('hidden');
        registerFormContainer.classList.remove('hidden');
        openModal();
    };

    // Event Listeners
    loginBtn.addEventListener('click', showLoginForm);
    registerBtn.addEventListener('click', showRegisterForm);
    getStartedBtn.addEventListener('click', showRegisterForm);
    closeModalBtn.addEventListener('click', closeModal);
    showRegisterLink.addEventListener('click', (e) => { e.preventDefault(); showRegisterForm(); });
    showLoginLink.addEventListener('click', (e) => { e.preventDefault(); showLoginForm(); });

    // Close modal if clicking outside the content
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeModal();
        }
    });

    // Form Submissions
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = {
            username: document.getElementById('loginUsername').value,
            password: document.getElementById('loginPassword').value,
        };

        try {
            const response = await fetch(API_BASE_URL + 'login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            });

            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.message || 'Login failed');
            }

            // On successful login, redirect to the inventory page
            window.location.href = 'inventory.html';

        } catch (error) {
            showNotification(error.message, 'error');
        }
    });

    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('registerName').value;
        const username = document.getElementById('registerUsername').value;
        const password = document.getElementById('registerPassword').value;
        const confirmPassword = document.getElementById('registerConfirmPassword').value;

        if (password !== confirmPassword) {
            showNotification('Passwords do not match. Please try again.', 'error');
            return;
        }

        const formData = {
            name: name,
            username: username,
            password: password,
        };

        try {
            const response = await fetch(API_BASE_URL + 'register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            });

            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.message || 'Registration failed');
            }

            showNotification('Registration successful! Please log in.', 'success');
            showLoginForm(); // Switch to login form after successful registration

        } catch (error) {
            showNotification(error.message, 'error');
        }
    });
});