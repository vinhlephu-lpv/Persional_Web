// ============================================
// LabDevGaMo - Firebase Auth Guard
// Protects Admin Portal
// ============================================

(function() {
    'use strict';

    // DOM Elements
    const loginSection = document.getElementById('loginSection');
    const adminSection = document.getElementById('adminSection');
    const loginForm = document.getElementById('loginForm');
    const loginError = document.getElementById('loginError');
    const logoutBtn = document.getElementById('logoutBtn');
    const userEmail = document.getElementById('userEmail');

    // Initialize
    document.addEventListener('DOMContentLoaded', init);

    function init() {
        // Check authentication state
        if (window.LabDevGaMo && window.LabDevGaMo.onAuthStateChanged) {
            window.LabDevGaMo.onAuthStateChanged(handleAuthStateChange);
        } else {
            // Firebase not initialized - show login
            showLogin();
        }

        // Setup event listeners
        setupEventListeners();
    }

    function setupEventListeners() {
        // Login form submission
        if (loginForm) {
            loginForm.addEventListener('submit', handleLogin);
        }

        // Logout button
        if (logoutBtn) {
            logoutBtn.addEventListener('click', handleLogout);
        }
    }

    // Handle authentication state changes
    function handleAuthStateChange(user) {
        if (user) {
            // Only admin users can access this portal.
            if (window.LabDevGaMo && window.LabDevGaMo.isAdminUser && window.LabDevGaMo.isAdminUser(user)) {
                showAdmin(user);
            } else {
                showError('This account does not have admin access.');
                handleLogout();
                showLogin();
            }
        } else {
            // User is signed out
            showLogin();
        }
    }

    // Handle login form submission
    async function handleLogin(e) {
        e.preventDefault();

        const email = document.getElementById('emailInput').value;
        const password = document.getElementById('passwordInput').value;

        // Clear previous errors
        if (loginError) {
            loginError.style.display = 'none';
            loginError.textContent = '';
        }

        // Disable form
        const submitBtn = loginForm.querySelector('button[type="submit"]');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Signing in...';
        }

        try {
            const result = await window.LabDevGaMo.signIn(email, password);

            if (!result.success) {
                showError(result.error);
                return;
            }

            if (!window.LabDevGaMo.isAdminUser(result.user)) {
                await window.LabDevGaMo.signOut();
                showError('This account does not have admin access.');
            }
        } catch (error) {
            showError(error.message || 'An error occurred during login');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = 'Sign In';
            }
        }
    }

    // Handle logout
    async function handleLogout() {
        try {
            await window.LabDevGaMo.signOut();
        } catch (error) {
            console.error('Logout error:', error);
        }
    }

    // Show login section
    function showLogin() {
        if (loginSection) loginSection.style.display = 'flex';
        if (adminSection) adminSection.style.display = 'none';
    }

    // Show admin section
    function showAdmin(user) {
        if (loginSection) loginSection.style.display = 'none';
        if (adminSection) adminSection.style.display = 'block';

        // Display user email
        if (userEmail && user) {
            userEmail.textContent = user.email;
        }

        // Load projects for admin
        if (typeof loadAdminProjects === 'function') {
            loadAdminProjects();
        }
    }

    // Show login error
    function showError(message) {
        if (loginError) {
            loginError.textContent = message;
            loginError.style.display = 'block';
        }
    }

    // Export for external use
    window.AuthGuard = {
        showLogin,
        showAdmin,
        handleLogout
    };

})();
