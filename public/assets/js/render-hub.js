// ============================================
// LabDevGaMo - Product Rendering & Discovery
// ============================================

(function() {
    'use strict';

    // State
    let currentFilter = 'All';
    let currentSearch = '';
    let debounceTimer = null;

    // DOM Elements
    const productGrid = document.getElementById('productGrid');
    const searchInput = document.getElementById('searchInput');
    const filterTabs = document.getElementById('filterTabs');
    const emptyState = document.getElementById('emptyState');

    // Initialize
    document.addEventListener('DOMContentLoaded', init);

    async function init() {
        setupEventListeners();
        await loadProducts();
    }

    // Event Listeners
    function setupEventListeners() {
        // Search input with debounce
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(() => {
                    currentSearch = e.target.value.trim();
                    loadProducts();
                }, 300);
            });
        }

        // Filter tabs
        if (filterTabs) {
            filterTabs.addEventListener('click', (e) => {
                if (e.target.classList.contains('filter-tab')) {
                    // Update active state
                    document.querySelectorAll('.filter-tab').forEach(tab => {
                        tab.classList.remove('active');
                    });
                    e.target.classList.add('active');

                    // Update filter and reload
                    currentFilter = e.target.dataset.filter;
                    loadProducts();
                }
            });
        }
    }

    // Load and render products
    async function loadProducts() {
        showLoading();

        try {
            const products = await window.LabDevGaMo.getProjects(currentFilter, currentSearch);
            renderProducts(products);
        } catch (error) {
            console.error('Error loading products:', error);
            renderProducts([]);
        }
    }

    // Show loading skeletons
    function showLoading() {
        if (!productGrid) return;

        productGrid.innerHTML = Array(6).fill(`
            <div class="glass-card skeleton skeleton-card"></div>
        `).join('');

        if (emptyState) emptyState.style.display = 'none';
    }

    // Render products to grid
    function renderProducts(products) {
        if (!productGrid) return;

        if (!products || products.length === 0) {
            productGrid.innerHTML = '';
            if (emptyState) emptyState.style.display = 'block';
            return;
        }

        if (emptyState) emptyState.style.display = 'none';

        productGrid.innerHTML = products.map(product => createProductCard(product)).join('');

        // Reinitialize icons
        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }
    }

    // Create product card HTML
    function createProductCard(product) {
        const {
            id,
            title,
            category,
            thumbnail,
            thumbnail_url,
            image_url,
            tech_stack = []
        } = product;

        const techTags = Array.isArray(tech_stack)
            ? tech_stack.slice(0, 4).map(tech =>
                `<span class="tech-tag">${escapeHtml(tech)}</span>`
            ).join('')
            : '';

        const thumbnailUrl = thumbnail || thumbnail_url || image_url || 'https://via.placeholder.com/400x200/0a0a0a/00f2ff?text=No+Image';

        // Map legacy database categories to canonical labels.
        const categoryLabels = {
            'Game': 'Games',
            'Web-Tools': 'Web',
            'OpenSource': 'Open-Source'
        };
        const categoryLabel = categoryLabels[category] || category || 'Uncategorized';

        return `
            <article class="glass-card product-card" onclick="navigateToProduct('${id}')">
                <img
                    src="${escapeHtml(thumbnailUrl)}"
                    alt="${escapeHtml(title)}"
                    class="thumbnail"
                    loading="lazy"
                    onerror="this.src='https://via.placeholder.com/400x200/0a0a0a/00f2ff?text=No+Image'"
                >
                <div class="card-content">
                    <span class="category">${escapeHtml(categoryLabel)}</span>
                    <h3 class="title">${escapeHtml(title)}</h3>
                    <div class="tech-tags">${techTags}</div>
                    <span class="price free">Free</span>
                </div>
            </article>
        `;
    }

    // Navigate to product detail page
    window.navigateToProduct = function(id) {
        window.location.href = `product-viewer.html?id=${id}`;
    };

// Escape HTML to prevent XSS
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // Toast notification
    window.showToast = function(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        document.body.appendChild(toast);

        setTimeout(() => {
            toast.remove();
        }, 3000);
    };

})();
