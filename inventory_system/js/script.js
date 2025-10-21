// js/script.js

// --- Configuration ---
// Set the base URL for your API.
const API_BASE_URL = '/inventory_system/api/';

// --- DOM Element References ---
const tabButtons = document.querySelectorAll('.tab-button');
const tabContents = document.querySelectorAll('.tab-content');

// Product elements
const addProductBtn = document.getElementById('addProductBtn');
const exportProductsBtn = document.getElementById('exportProductsBtn');
const printProductsBtn = document.getElementById('printProductsBtn');
const cancelProductBtn = document.getElementById('cancelProductBtn');
const productForm = document.getElementById('productForm');
const productFormTitle = document.getElementById('productFormTitle');
const productIdInput = document.getElementById('productId');
const existingImagePathInput = document.getElementById('existingImagePath');
const productImageInput = document.getElementById('productImage'); // New: Reference to the file input
const productsTableBody = document.querySelector('#productsTable tbody');

// Category elements
const addCategoryBtn = document.getElementById('addCategoryBtn');
const cancelCategoryBtn = document.getElementById('cancelCategoryBtn');
const categoryForm = document.getElementById('categoryForm');
const categoryFormTitle = document.getElementById('categoryFormTitle');
const categoryIdInput = document.getElementById('categoryId');
const categoriesTableBody = document.querySelector('#categoriesTable tbody');

// Logout button
const logoutBtn = document.getElementById('logoutBtn');

// Modal elements
const formModal = document.getElementById('formModal');
const productFormContainer = document.getElementById('productFormContainer');
const categoryFormContainer = document.getElementById('categoryFormContainer');
const productCategorySelect = document.getElementById('productCategory');
const imagePreviewContainer = document.getElementById('imagePreviewContainer');
const imagePreview = document.getElementById('imagePreview');
const removeImageCheckbox = document.getElementById('removeImageCheckbox'); // New: Reference to the remove image checkbox

// Filter elements
const searchInput = document.getElementById('searchInput');
const categoryFilter = document.getElementById('categoryFilter');

// Pagination elements
const paginationControls = document.getElementById('paginationControls');

// Confirmation Modal elements
const confirmModal = document.getElementById('confirmModal');
const confirmModalMessage = document.getElementById('confirmModalMessage');
const confirmModalConfirmBtn = document.getElementById('confirmModalConfirmBtn');
const confirmModalCancelBtn = document.getElementById('confirmModalCancelBtn');

// Sales elements
const saleForm = document.getElementById('saleForm');
const saleProductSelect = document.getElementById('saleProduct');
const salesTableBody = document.querySelector('#salesTable tbody');

// Activity Log elements
const activityLogTableBody = document.querySelector('#activityLogTable tbody');

// --- State Management ---
let currentSort = {
    column: 'name',
    order: 'asc'
};

let chartInstances = {
    productsByCategory: null,
    topProducts: null
};
let currentActionCallback = null; // For confirmation modal


// --- Helper Functions ---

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

/**
 * A generic fetch wrapper for making API calls.
 * @param {string} endpoint - The API endpoint (e.g., 'products.php').
 * @param {string} method - The HTTP method (GET, POST, PUT, DELETE).
 * @param {object} [body=null] - The request body for POST/PUT requests.
 * @returns {Promise<any>} - The JSON response from the API.
 */
async function apiCall(endpoint, method = 'GET', body = null) {
    const options = {
        method,
        headers: {}
    };
    if (body && !(body instanceof FormData)) {
        options.headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(body);
    } else if (body) {
        options.body = body;
    }

    try {
        const response = await fetch(API_BASE_URL + endpoint, options);
        if (!response.ok) {
            let errorMessage = `HTTP error! Status: ${response.status}`;
            // Attempt to parse JSON if possible, otherwise get text
            try {
                const contentType = response.headers.get('content-type');
                if (contentType && contentType.includes('application/json')) {
                    const errorData = await response.json();
                    errorMessage = errorData.message || errorMessage;
                } else {
                    const textError = await response.text();
                    errorMessage = textError || errorMessage;
                }
            } catch (parseError) {
                console.warn('Failed to parse error response:', parseError);
                // Fallback to generic message
            }
            // If unauthorized, redirect to login page
            if (response.status === 401) {
                showNotification('Session expired. Please log in again.', 'error');
                window.location.href = '/inventory_system/index.html';
            }
            throw new Error(errorMessage);
        }
        // For DELETE requests with no content, response.json() will fail.
        if (method === 'DELETE' || response.status === 204) {
            // Attempt to get JSON, but fallback to a success message.
            try {
                return await response.json();
            } catch (e) {
                return { message: 'Operation successful.' };
            }
        }
        return await response.json();
    } catch (error) {
        console.error('API Call Error:', error);
        showNotification(error.message, 'error');
        throw error; // Re-throw to allow caller to handle
    }
}

// --- Modal Management ---
function openFormModal() {
    formModal.classList.remove('hidden');
}

function closeFormModal() {
    formModal.classList.add('hidden');
    // Hide both form containers to reset state
    productFormContainer.classList.add('hidden');
    categoryFormContainer.classList.add('hidden');
}

// Close modal if clicking outside the content
formModal.addEventListener('click', (e) => {
    if (e.target === formModal) closeFormModal();
});

// Confirmation Modal Logic
confirmModalConfirmBtn.addEventListener('click', () => {
    if (currentActionCallback) {
        currentActionCallback();
    }
    confirmModal.classList.add('hidden');
    currentActionCallback = null; // Clear callback
});

confirmModalCancelBtn.addEventListener('click', () => {
    confirmModal.classList.add('hidden');
    currentActionCallback = null; // Clear callback
});
// --- Tab Management ---
function handleTabSwitching() {
    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            const tabName = button.dataset.tab;

            // Update button styles
            tabButtons.forEach(btn => {
                btn.classList.remove('border-blue-500', 'text-blue-600');
                btn.classList.add('border-transparent', 'text-gray-500', 'hover:text-gray-700', 'hover:border-gray-300');
            });
            button.classList.add('border-blue-500', 'text-blue-600');
            button.classList.remove('border-transparent', 'text-gray-500', 'hover:text-gray-700', 'hover:border-gray-300');

            // Show/hide tab content
            tabContents.forEach(content => content.classList.add('hidden'));
            document.getElementById(`${tabName}-tab`).classList.remove('hidden');

            // Refresh data when switching to a tab
            if (tabName === 'products') {
                // Reset filters when switching to the tab
                resetFilters();
                loadProducts();
            } else if (tabName === 'dashboard') {
                loadDashboardStats();
            } else if (tabName === 'sales') {
                loadSalesData();
            } else if (tabName === 'activity') {
                loadActivityLog();
            }else if (tabName === 'categories') {
                loadCategories();
            }
        });
    });

    // Set initial active tab
    const initialTab = document.querySelector('.tab-button');
    if (initialTab) {
        initialTab.click();
    }
}

// --- Dashboard Management ---
async function loadDashboardStats() {
    try {
        const stats = await apiCall('dashboard');
        document.getElementById('stat-total-products').textContent = stats.total_products;
        document.getElementById('stat-total-categories').textContent = stats.total_categories;
        document.getElementById('stat-total-stock').textContent = stats.total_stock;
        document.getElementById('stat-total-revenue').textContent = `₱${parseFloat(stats.total_revenue).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        document.getElementById('stat-total-sales').textContent = stats.total_sales;

        renderProductsByCategoryChart(stats.productsByCategory);
        renderTopProductsChart(stats.topProducts);

    } catch (error) {
        console.error("Failed to load dashboard stats.");
        // Optionally show an error state on the cards
        document.getElementById('stat-total-products').textContent = 'N/A';
        document.getElementById('stat-total-categories').textContent = 'N/A';
        document.getElementById('stat-total-stock').textContent = 'N/A';
        document.getElementById('stat-total-revenue').textContent = 'N/A';
        document.getElementById('stat-total-sales').textContent = 'N/A';
    }
}

function renderProductsByCategoryChart(data) {
    const ctx = document.getElementById('productsByCategoryChart').getContext('2d');
    if (chartInstances.productsByCategory) {
        chartInstances.productsByCategory.destroy();
    }

    const textColor = 'rgba(0, 0, 0, 0.7)';

    chartInstances.productsByCategory = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: data.map(item => item.category_name),
            datasets: [{
                label: 'Products',
                data: data.map(item => item.product_count),
                backgroundColor: [
                    'rgba(54, 162, 235, 0.8)',
                    'rgba(255, 99, 132, 0.8)',
                    'rgba(255, 206, 86, 0.8)',
                    'rgba(75, 192, 192, 0.8)',
                    'rgba(153, 102, 255, 0.8)',
                    'rgba(255, 159, 64, 0.8)'
                ],
                borderColor: '#fff',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: {
                    position: 'top',
                    labels: { color: textColor }
                }
            }
        }
    });
}

function renderTopProductsChart(data) {
    const ctx = document.getElementById('topProductsChart').getContext('2d');
    if (chartInstances.topProducts) {
        chartInstances.topProducts.destroy();
    }

    const textColor = 'rgba(0, 0, 0, 0.7)';
    const gridColor = 'rgba(0, 0, 0, 0.1)';

    chartInstances.topProducts = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.map(item => item.name),
            datasets: [{
                label: 'Stock Quantity',
                data: data.map(item => item.stock_quantity),
                backgroundColor: 'rgba(75, 192, 192, 0.7)',
                borderColor: 'rgba(75, 192, 192, 1)',
                borderWidth: 1
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: { ticks: { color: textColor }, grid: { color: gridColor } },
                y: { ticks: { color: textColor }, grid: { color: gridColor } }
            }
        }
    });
}

// --- Sales Management ---
async function loadSalesData() {
    await loadProductsForSaleForm();
    await loadSalesHistory();
}

async function loadProductsForSaleForm() {
    try {
        // We can reuse the products API to get a simple list
        const response = await apiCall('products?sortBy=name&sortOrder=asc&page=1&limit=1000'); // Get all products
        const products = response.data;
        saleProductSelect.innerHTML = '<option value="">-- Select a Product --</option>';
        products.forEach(product => {
            if (product.stock_quantity > 0) { // Only show products that are in stock
                const option = document.createElement('option');
                option.value = product.id;
                option.textContent = `${product.name} (In Stock: ${product.stock_quantity})`;
                saleProductSelect.appendChild(option);
            }
        });
    } catch (error) {
        console.error("Failed to load products for sale form.");
    }
}

async function loadSalesHistory() {
    try {
        const sales = await apiCall('sales');
        salesTableBody.innerHTML = '';
        if (sales.length === 0) {
            salesTableBody.innerHTML = `<tr><td colspan="4" class="px-6 py-4 text-center text-gray-500">No sales recorded yet.</td></tr>`;
            return;
        }
        sales.forEach(sale => {
            const row = salesTableBody.insertRow();
            row.innerHTML = `
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-700">${sale.product_name}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${sale.quantity_sold}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">₱${parseFloat(sale.total_price).toFixed(2)}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${new Date(sale.sale_date).toLocaleString()}</td>
            `;
        });
    } catch (error) {
        salesTableBody.innerHTML = `<tr><td colspan="4" class="px-6 py-4 text-center text-gray-500">Failed to load sales history.</td></tr>`;
    }
}

saleForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const saleData = {
        product_id: document.getElementById('saleProduct').value,
        quantity_sold: document.getElementById('saleQuantity').value,
    };
    await apiCall('sales', 'POST', saleData);
    showNotification('Sale recorded successfully!', 'success');
    saleForm.reset();
    loadSalesData(); // Refresh sales tab data
});

// --- Activity Log Management ---
async function loadActivityLog() {
    try {
        const logs = await apiCall('activity_log');
        activityLogTableBody.innerHTML = '';
        if (logs.length === 0) {
            activityLogTableBody.innerHTML = `<tr><td colspan="4" class="px-6 py-4 text-center text-gray-500">No activity recorded yet.</td></tr>`;
            return;
        }
        logs.forEach(log => {
            const row = activityLogTableBody.insertRow();
            row.innerHTML = `
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-700">${log.username}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">${log.action}</td>
                <td class="px-6 py-4 text-sm text-gray-500">${log.details || ''}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${new Date(log.timestamp).toLocaleString()}</td>
            `;
        });
    } catch (error) {
        activityLogTableBody.innerHTML = `<tr><td colspan="4" class="px-6 py-4 text-center text-gray-500">Failed to load activity log.</td></tr>`;
    }
}


// --- Sorting Management ---
function handleSorting() {
    const headers = document.querySelectorAll('.sortable-header');
    headers.forEach(header => {
        header.addEventListener('click', () => {
            const sortColumn = header.dataset.sort;

            if (currentSort.column === sortColumn) {
                // Toggle order if same column is clicked
                currentSort.order = currentSort.order === 'asc' ? 'desc' : 'asc';
            } else {
                // Reset to ascending on new column
                currentSort.column = sortColumn;
                currentSort.order = 'asc';
            }
            
            updateSortIndicators();
            loadProducts(currentSort.column, currentSort.order);
        });
    });
}

function updateSortIndicators() {
    document.querySelectorAll('.sortable-header').forEach(header => {
        // Clear existing indicators and color
        header.innerHTML = header.innerHTML.replace(/ (↑|↓)$/, '');
        header.classList.remove('text-blue-600');
        if (header.dataset.sort === currentSort.column) {
            // Add new indicator
            header.innerHTML += currentSort.order === 'asc' ? ' ↑' : ' ↓';
            header.classList.add('text-blue-600');
        }
    });
}


// --- Product Management ---

async function loadProducts(sortBy = currentSort.column, sortOrder = currentSort.order, page = 1) {
    let response; // Declare response here to be accessible in finally block
    try {
        // Update global sort state if called from a filter click
        currentSort = { column: sortBy, order: sortOrder };

        let endpoint = 'products';
        const params = new URLSearchParams({ 
            sortBy: currentSort.column, 
            sortOrder: currentSort.order,
            page: page
        });

        if (searchInput.value) params.append('search', searchInput.value);
        if (categoryFilter.value) params.append('category', categoryFilter.value);

        endpoint += `?${params.toString()}`;

        response = await apiCall(endpoint);
        const products = response.data;

        productsTableBody.innerHTML = ''; // Clear table
        if (!products || products.length === 0) {
            productsTableBody.innerHTML = `<tr><td colspan="8" class="px-6 py-4 text-center text-gray-500">No products found.</td></tr>`;
            return;
        }
        products.forEach(product => {
            // Use a reliable inline SVG for the placeholder to avoid network errors.
            const imageUrl = product.image_path ? `/inventory_system/${product.image_path}` : 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDgiIGhlaWdodD0iNDgiIHZpZXdCb3g9IjAgMCA0OCA0OCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iNDgiIGhlaWdodD0iNDgiIHJ4PSI2IiBmaWxsPSIjZTFmMmY1Ii8+PHBhdGggZD0iTTI4IDE4TDIwIDI2TDYgNDJNMjggNDJIMzZMNjAgaDI0IiBzdHJva2U9IiNjN2QxZGUiIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIi8+PHBhdGggZD0iTTM0IDI4QzM2LjIwOTEgMjggMzggMjYuMjA5MSAzOCAyNEMzOCAyMS43OTA5IDM2LjIwOTEgMjAgMzQgMjBDMzEuNzkwOSAyMCAzMCAyMS43OTA5IDMwIDI0QzMwIDI2LjIwOTEgMzEuNzkwOSAyOCAzNCAyOFoiIHN0cm9rZT0iI2M3ZDFlZSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48L3N2Zz4=';
            const row = productsTableBody.insertRow();
            row.innerHTML = `
                <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">${product.id}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    <img src="${imageUrl}" alt="${product.name}" class="h-12 w-12 rounded-md object-cover">
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-700">${product.name}</td>
                <td class="px-6 py-4 max-w-xs truncate text-sm text-gray-500" title="${product.description || ''}">${product.description || ''}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">₱${parseFloat(product.price).toFixed(2)}</td>
                <td class="quick-edit-cell px-6 py-4 whitespace-nowrap text-sm text-gray-500 cursor-pointer hover:bg-gray-100" 
                    data-product-id="${product.id}"><span>${product.stock_quantity}</span></td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${product.category_name || 'N/A'}</td>
                <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                    <button onclick="editProduct(${product.id})" class="text-indigo-600 hover:text-indigo-900">Edit</button>
                    <button onclick="deleteProduct(${product.id})" class="text-red-600 hover:text-red-900">Delete</button>
                </td>
            `;
        });
    } catch (error) {
        productsTableBody.innerHTML = `<tr><td colspan="8" class="px-6 py-4 text-center text-gray-500">Failed to load products.</td></tr>`;
    } finally {
        if (response) {
            renderPagination(response.total, response.page, response.limit);
        }
        updateSortIndicators();
    }
}

function renderPagination(totalItems, currentPage, limit) {
    paginationControls.innerHTML = '';
    const totalPages = Math.ceil(totalItems / limit);

    if (totalPages <= 1) return;

    let paginationHTML = `
        <div class="text-sm text-gray-700">
            Showing <span class="font-medium">${Math.min((currentPage - 1) * limit + 1, totalItems)}</span>
            to <span class="font-medium">${Math.min(currentPage * limit, totalItems)}</span>
            of <span class="font-medium">${totalItems}</span> results
        </div>
        <div class="flex space-x-1">
    `;

    // Previous Button
    paginationHTML += `
        <button onclick="loadProducts(currentSort.column, currentSort.order, ${currentPage - 1})" 
                class="px-3 py-1 text-sm font-medium rounded-md ${currentPage === 1 ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700 bg-white hover:bg-gray-50'}" 
                ${currentPage === 1 ? 'disabled' : ''}>
            Previous
        </button>
    `;

    // Next Button
    paginationHTML += `
        <button onclick="loadProducts(currentSort.column, currentSort.order, ${currentPage + 1})" 
                class="px-3 py-1 text-sm font-medium rounded-md ${currentPage === totalPages ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700 bg-white hover:bg-gray-50'}"
                ${currentPage === totalPages ? 'disabled' : ''}>
            Next
        </button>
    `;

    paginationHTML += `</div>`;
    paginationControls.innerHTML = paginationHTML;
}


async function loadCategoriesForProductForm() {
    try {
        const categories = await apiCall('categories'); // Changed to 'categories'
        productCategorySelect.innerHTML = '<option value="">-- Select a Category --</option>'; // This will be styled by the browser's default, which is fine.
        categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            productCategorySelect.appendChild(option);
        });
    } catch (error) {
        console.error("Failed to load categories for form.");
    }
}

async function loadCategoriesForFilter() {
    try {
        const categories = await apiCall('categories'); // Changed to 'categories'
        categoryFilter.innerHTML = '<option value="">-- Filter by Category --</option>';
        categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            categoryFilter.appendChild(option);
        });
    } catch (error) {
        console.error("Failed to load categories for filter.");
    }
}

productForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = productIdInput.value;
    const formData = new FormData();
    formData.append('name', document.getElementById('productName').value);
    formData.append('description', document.getElementById('productDescription').value);
    formData.append('price', document.getElementById('productPrice').value);
    formData.append('stock_quantity', document.getElementById('productStock').value);
    formData.append('category_id', document.getElementById('productCategory').value);
    
    const imageFile = productImageInput.files[0];
    if (imageFile) {
        formData.append('image', imageFile);
    } else if (id && removeImageCheckbox.checked) {
        // If editing and 'remove image' is checked, send a flag
        formData.append('remove_image', 'true');
    }
    // If editing, no new image, and not removing, the backend will preserve the existing image.

    try {
        if (id) {
            // Edit existing product (using POST with ID in URL for FormData)
            await apiCall(`products/${id}`, 'POST', formData);
            showNotification('Product updated successfully!', 'success');
        } else {
            // Add new product
            await apiCall('products', 'POST', formData);
            showNotification('Product added successfully!', 'success');
        }
        closeFormModal();
        loadProducts(currentSort.column, currentSort.order); // Refresh the table with current sort
    } catch (error) {
        // Error is already alerted by apiCall
    }
});

addProductBtn.addEventListener('click', () => {
    productForm.reset();
    productIdInput.value = '';
    productFormTitle.textContent = 'Add New Product';
    imagePreviewContainer.classList.add('hidden');
    imagePreview.src = ''; // Clear image preview
    existingImagePathInput.value = ''; // Clear existing path reference
    productImageInput.value = ''; // Clear file input
    removeImageCheckbox.checked = false; // Uncheck remove image
    categoryFormContainer.classList.add('hidden');
    productFormContainer.classList.remove('hidden');
    openFormModal();
    loadCategoriesForProductForm();
});

cancelProductBtn.addEventListener('click', () => {
    closeFormModal();
});

/**
 * Fetches product data and populates the form for editing.
 * @param {number} id The ID of the product to edit.
 */
async function editProduct(id) {
    try {
        const product = await apiCall(`products/${id}`);
        productForm.reset();
        productIdInput.value = product.id;
        document.getElementById('productName').value = product.name;
        document.getElementById('productDescription').value = product.description;
        document.getElementById('productPrice').value = product.price;
        document.getElementById('productStock').value = product.stock_quantity;
        document.getElementById('productCategory').value = product.category_id || '';
        existingImagePathInput.value = product.image_path || ''; // Store existing path

        productImageInput.value = ''; // Clear file input
        removeImageCheckbox.checked = false; // Uncheck remove image

        if (product.image_path) {
            imagePreview.src = `/inventory_system/${product.image_path}`;
            imagePreviewContainer.classList.remove('hidden');
        } else {
            imagePreview.src = '';
            imagePreviewContainer.classList.add('hidden');
        }

        productFormTitle.textContent = 'Edit Product';
        categoryFormContainer.classList.add('hidden');
        productFormContainer.classList.remove('hidden');
        openFormModal();
        await loadCategoriesForProductForm(); // Ensure categories are loaded
        document.getElementById('productCategory').value = product.category_id || ''; // Re-set after loading
    } catch (error) {
        console.error('Failed to load product for editing:', error);
        showNotification('Failed to load product details.', 'error');
    }
}

/**
 * Deletes a product after confirmation.
 * @param {number} id The ID of the product to delete.
 */
function deleteProduct(id) {
    showConfirmModal('Are you sure you want to delete this product? This action cannot be undone.', async () => {
        try {
            await apiCall(`products/${id}`, 'DELETE');
            showNotification('Product deleted successfully!', 'success');
            loadProducts(currentSort.column, currentSort.order);
        } catch (error) {
            showNotification('Failed to delete product.', 'error');
        }
    });
}

// Quick Edit Stock Quantity
productsTableBody.addEventListener('click', async (e) => {
    const target = e.target;
    const cell = target.closest('.quick-edit-cell');

    if (cell) {
        const productId = cell.dataset.productId;
        const span = cell.querySelector('span');
        const currentStock = parseInt(span.textContent);

        // If already editing, do nothing
        if (cell.querySelector('input')) return;

        const input = document.createElement('input');
        input.type = 'number';
        input.min = '0';
        input.value = currentStock;
        input.className = 'w-20 p-1 border rounded-md text-sm';

        span.classList.add('hidden');
        cell.appendChild(input);
        input.focus();

        const saveChanges = async () => {
            const newStock = parseInt(input.value);
            if (isNaN(newStock) || newStock < 0) {
                showNotification('Invalid stock quantity. Please enter a non-negative number.', 'error');
                input.focus();
                return;
            }
            if (newStock === currentStock) {
                // No change, just revert
                input.remove();
                span.classList.remove('hidden');
                return;
            }

            try {
                await apiCall(`products/${productId}`, 'PATCH', { stock_quantity: newStock });
                showNotification('Stock updated successfully!', 'success');
                span.textContent = newStock;
            } catch (error) {
                showNotification('Failed to update stock.', 'error');
            } finally {
                input.remove();
                span.classList.remove('hidden');
            }
        };

        input.addEventListener('blur', saveChanges);
        input.addEventListener('keypress', (event) => {
            if (event.key === 'Enter') {
                input.blur(); // Trigger blur to save changes
            }
        });
    }
});

// --- Category Management ---

async function loadCategories() {
    try {
        const categories = await apiCall('categories'); // Changed to 'categories'
        categoriesTableBody.innerHTML = ''; // Clear table
        if (categories.length === 0) {
            categoriesTableBody.innerHTML = `<tr><td colspan="4" class="px-6 py-4 text-center text-gray-500">No categories found.</td></tr>`;
            return;
        }
        categories.forEach(category => {
            const row = categoriesTableBody.insertRow();
            row.innerHTML = `
                <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">${category.id}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-700">${category.name}</td>
                <td class="px-6 py-4 max-w-sm truncate text-sm text-gray-500" title="${category.description || ''}">${category.description || ''}</td>
                <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                    <button onclick="editCategory(${category.id})" class="text-indigo-600 hover:text-indigo-900">Edit</button>
                    <button onclick="deleteCategory(${category.id})" class="text-red-600 hover:text-red-900">Delete</button>
                </td>
            `;
        });
    } catch (error) {
        categoriesTableBody.innerHTML = `<tr><td colspan="4" class="px-6 py-4 text-center text-gray-500">Failed to load categories.</td></tr>`;
    }
}

categoryForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = categoryIdInput.value;
    const categoryData = {
        name: document.getElementById('categoryName').value,
        description: document.getElementById('categoryDescription').value
    };

    try {
        if (id) {
            // Edit existing category
            await apiCall(`categories/${id}`, 'PUT', categoryData);
            showNotification('Category updated successfully!', 'success');
        } else {
            // Add new category
            await apiCall('categories', 'POST', categoryData);
            showNotification('Category added successfully!', 'success');
        }
        closeFormModal();
        loadCategories(); // Refresh the category table
        loadProducts(currentSort.column, currentSort.order);   // Refresh products in case category names changed
        loadCategoriesForProductForm(); // Refresh product form dropdown
        loadCategoriesForFilter(); // Refresh filter dropdown
    } catch (error) {
        // Error is already alerted by apiCall
    }
});

addCategoryBtn.addEventListener('click', () => {
    categoryForm.reset();
    categoryIdInput.value = '';
    categoryFormTitle.textContent = 'Add New Category';
    productFormContainer.classList.add('hidden');
    categoryFormContainer.classList.remove('hidden');
    openFormModal();
});

cancelCategoryBtn.addEventListener('click', () => {
    closeFormModal();
});

/**
 * Fetches category data and populates the form for editing.
 * @param {number} id The ID of the category to edit.
 */
async function editCategory(id) {
    try {
        const category = await apiCall(`categories/${id}`);
        categoryForm.reset();
        categoryIdInput.value = category.id;
        document.getElementById('categoryName').value = category.name;
        document.getElementById('categoryDescription').value = category.description;

        categoryFormTitle.textContent = 'Edit Category';
        productFormContainer.classList.add('hidden');
        categoryFormContainer.classList.remove('hidden');
        openFormModal();
    } catch (error) {
        console.error('Failed to load category for editing:', error);
        showNotification('Failed to load category details.', 'error');
    }
}

/**
 * Deletes a category after confirmation.
 * @param {number} id The ID of the category to delete.
 */
function deleteCategory(id) {
    showConfirmModal('Are you sure you want to delete this category? Products associated with this category will have their category set to NULL.', async () => {
        try {
            await apiCall(`categories/${id}`, 'DELETE');
            showNotification('Category deleted successfully!', 'success');
            loadCategories();
            loadProducts(currentSort.column, currentSort.order); // Refresh products as well
            loadCategoriesForProductForm(); // Refresh product form dropdown
            loadCategoriesForFilter(); // Refresh filter dropdown
        } catch (error) {
            showNotification('Failed to delete category.', 'error');
        }
    });
}

// --- Logout ---
logoutBtn.addEventListener('click', async () => {
    try {
        await apiCall('logout', 'POST');
        // No notification needed, just redirect
        window.location.href = '/inventory_system/index.html';
    } catch (error) {
        console.error('Logout failed:', error);
        // Force redirect even if server call fails, browser state will be cleared.
        window.location.href = '/inventory_system/index.html';
    }
});

function resetFilters() {
    searchInput.value = '';
    categoryFilter.value = '';
}

// --- Initial Load ---
document.addEventListener('DOMContentLoaded', () => {
    // Check if user is authenticated on page load.
    // The first apiCall will trigger the auth check.
    // If it fails, the user will be redirected by the apiCall helper.
    handleTabSwitching();
    handleSorting();
    loadCategoriesForFilter();
    

    searchInput.addEventListener('input', () => loadProducts(currentSort.column, currentSort.order, 1));
    categoryFilter.addEventListener('change', () => loadProducts(currentSort.column, currentSort.order, 1));
    // loadProducts() is now called by the tab switcher on init.
});

exportProductsBtn.addEventListener('click', () => {
    const params = new URLSearchParams({
        sortBy: currentSort.column,
        sortOrder: currentSort.order,
    });
    if (searchInput.value) params.append('search', searchInput.value);
    if (categoryFilter.value) params.append('category', categoryFilter.value);

    const exportUrl = `${API_BASE_URL}export?${params.toString()}`;
    window.open(exportUrl, '_blank');
});

printProductsBtn.addEventListener('click', () => {
    const tableToPrint = document.getElementById('productsTable').cloneNode(true);
    // Remove action buttons column for printing
    tableToPrint.querySelectorAll('tr').forEach(row => {
        // Find the index of the 'Actions' column header
        const headers = Array.from(row.querySelectorAll('th'));
        const actionHeaderIndex = headers.findIndex(th => th.textContent.trim() === 'Actions');

        if (actionHeaderIndex !== -1) {
            // If it's a header row, remove the 'Actions' header
            if (row.tagName === 'TR' && row.querySelector('th')) {
                row.deleteCell(actionHeaderIndex);
            } else {
                // If it's a data row, remove the corresponding cell
                row.deleteCell(actionHeaderIndex);
            }
        }
    });

    const printWindow = window.open('', '', 'height=600,width=800');
    printWindow.document.write('<html><head><title>Products List</title>');
    printWindow.document.write('<link rel="stylesheet" href="https://cdn.tailwindcss.com"></head><body>');
    printWindow.document.write('<h1>Products List</h1>');
    printWindow.document.write(tableToPrint.outerHTML);
    printWindow.document.write('</body></html>');
    printWindow.document.close();
    printWindow.print();
});
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    <img src="${imageUrl}" alt="${product.name}" class="h-12 w-12 rounded-md object-cover">
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-700">${product.name}</td>
                <td class="px-6 py-4 max-w-xs truncate text-sm text-gray-500" title="${product.description || ''}">${product.description || ''}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">₱${parseFloat(product.price).toFixed(2)}</td>
                <td class="quick-edit-cell px-6 py-4 whitespace-nowrap text-sm text-gray-500 cursor-pointer hover:bg-gray-100" 
                    data-product-id="${product.id}"><span>${product.stock_quantity}</span></td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${product.category_name || 'N/A'}</td>
                <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                </td>
            `;
        });
    } catch (error) {
        productsTableBody.innerHTML = `<tr><td colspan="8" class="px-6 py-4 text-center text-gray-500">Failed to load products.</td></tr>`;
    } finally {
        if (response) {
            renderPagination(response.total, response.page, response.limit);
        }
        updateSortIndicators();
    }
}

function renderPagination(totalItems, currentPage, limit) {
    paginationControls.innerHTML = '';
    const totalPages = Math.ceil(totalItems / limit);

    if (totalPages <= 1) return;

    let paginationHTML = `
        <div class="text-sm text-gray-700">
            Showing <span class="font-medium">${Math.min((currentPage - 1) * limit + 1, totalItems)}</span>
            to <span class="font-medium">${Math.min(currentPage * limit, totalItems)}</span>
            of <span class="font-medium">${totalItems}</span> results
        </div>
        <div class="flex space-x-1">
    `;

    // Previous Button
    paginationHTML += `
        <button onclick="loadProducts(currentSort.column, currentSort.order, ${currentPage - 1})" 
                class="px-3 py-1 text-sm font-medium rounded-md ${currentPage === 1 ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700 bg-white hover:bg-gray-50'}" 
                ${currentPage === 1 ? 'disabled' : ''}>
            Previous
        </button>
    `;

    // Next Button
    paginationHTML += `
        <button onclick="loadProducts(currentSort.column, currentSort.order, ${currentPage + 1})" 
                class="px-3 py-1 text-sm font-medium rounded-md ${currentPage === totalPages ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700 bg-white hover:bg-gray-50'}"
                ${currentPage === totalPages ? 'disabled' : ''}>
            Next
        </button>
    `;

    paginationHTML += `</div>`;
    paginationControls.innerHTML = paginationHTML;
}


async function loadCategoriesForProductForm() {
    try {
        const categories = await apiCall('categories.php');
        productCategorySelect.innerHTML = '<option value="">-- Select a Category --</option>'; // This will be styled by the browser's default, which is fine.
        categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            productCategorySelect.appendChild(option);
        });
    } catch (error) {
        console.error("Failed to load categories for form.");
    }
}

async function loadCategoriesForFilter() {
    try {
        const categories = await apiCall('categories.php');
        categoryFilter.innerHTML = '<option value="">-- Filter by Category --</option>';
        categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            categoryFilter.appendChild(option);
        });
    } catch (error) {
        console.error("Failed to load categories for filter.");
    }
}

productForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = productIdInput.value;
    const formData = new FormData();
    formData.append('name', document.getElementById('productName').value);
    formData.append('description', document.getElementById('productDescription').value);
    formData.append('price', document.getElementById('productPrice').value);
    formData.append('stock_quantity', document.getElementById('productStock').value);
    formData.append('category_id', document.getElementById('productCategory').value);
    
    const imageFile = document.getElementById('productImage').files[0];
    if (imageFile) {
        formData.append('image', imageFile);
    }

    try {
        await apiCall('products.php', 'POST', formData); // Always create new product
        closeFormModal();
        loadProducts(currentSort.column, currentSort.order); // Refresh the table with current sort
    } catch (error) {
        // Error is already alerted by apiCall
    }
});

addProductBtn.addEventListener('click', () => {
    productForm.reset();
    productIdInput.value = '';
    productFormTitle.textContent = 'Add New Product';
    imagePreviewContainer.classList.add('hidden');
    existingImagePathInput.value = '';
    categoryFormContainer.classList.add('hidden');
    productFormContainer.classList.remove('hidden');
    openFormModal();
    loadCategoriesForProductForm();
});

cancelProductBtn.addEventListener('click', () => {
    closeFormModal();
});

// --- Category Management ---

async function loadCategories() {
    try {
        const categories = await apiCall('categories.php');
        categoriesTableBody.innerHTML = ''; // Clear table
        if (categories.length === 0) {
            categoriesTableBody.innerHTML = `<tr><td colspan="4">No categories found.</td></tr>`;
            return;
        }
        categories.forEach(category => {
            const row = categoriesTableBody.insertRow();
            row.innerHTML = `
                <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">${category.id}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-700">${category.name}</td>
                <td class="px-6 py-4 max-w-sm truncate text-sm text-gray-500" title="${category.description || ''}">${category.description || ''}</td>
            `;
        });
    } catch (error) {
        categoriesTableBody.innerHTML = `<tr><td colspan="4">Failed to load categories.</td></tr>`;
    }
}

categoryForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = categoryIdInput.value;
    const categoryData = {
        name: document.getElementById('categoryName').value,
        description: document.getElementById('categoryDescription').value
    };

    try {
        await apiCall('categories.php', 'POST', categoryData); // Always create new category
        closeFormModal();
        loadCategories(); // Refresh the category table
        loadProducts(currentSort.column, currentSort.order);   // Refresh products in case category names changed
    } catch (error) {
        // Error is already alerted by apiCall
    }
});

addCategoryBtn.addEventListener('click', () => {
    categoryForm.reset();
    categoryIdInput.value = '';
    categoryFormTitle.textContent = 'Add New Category';
    productFormContainer.classList.add('hidden');
    categoryFormContainer.classList.remove('hidden');
    openFormModal();
});

cancelCategoryBtn.addEventListener('click', () => {
    closeFormModal();
});

// --- Logout ---
logoutBtn.addEventListener('click', async () => {
    try {
        await apiCall('logout', 'POST');
        // No notification needed, just redirect
        window.location.href = '/inventory_system/index.html';
    } catch (error) {
        console.error('Logout failed:', error);
        // Force redirect even if server call fails, browser state will be cleared.
        window.location.href = '/inventory_system/index.html';
    }
});

function resetFilters() {
    searchInput.value = '';
    categoryFilter.value = '';
}

// --- Initial Load ---
document.addEventListener('DOMContentLoaded', () => {
    // Check if user is authenticated on page load.
    // The first apiCall will trigger the auth check.
    // If it fails, the user will be redirected by the apiCall helper.
    handleTabSwitching();
    handleSorting();
    loadCategoriesForFilter();
    

    searchInput.addEventListener('input', () => loadProducts(currentSort.column, currentSort.order, 1));
    categoryFilter.addEventListener('change', () => loadProducts(currentSort.column, currentSort.order, 1));
    // loadProducts() is now called by the tab switcher on init.
});

exportProductsBtn.addEventListener('click', () => {
    const params = new URLSearchParams({
        sortBy: currentSort.column,
        sortOrder: currentSort.order,
    });
    if (searchInput.value) params.append('search', searchInput.value);
    if (categoryFilter.value) params.append('category', categoryFilter.value);

    const exportUrl = `${API_BASE_URL}export?${params.toString()}`;
    window.open(exportUrl, '_blank');
});

printProductsBtn.addEventListener('click', () => {
    const tableToPrint = document.getElementById('productsTable').cloneNode(true);
    // Remove action buttons column for printing
    tableToPrint.querySelectorAll('tr').forEach(row => {
        row.deleteCell(-1); // Delete the last cell (Actions)
    });

    const printWindow = window.open('', '', 'height=600,width=800');
    printWindow.document.write('<html><head><title>Products List</title>');
    printWindow.document.write('<link rel="stylesheet" href="https://cdn.tailwindcss.com"></head><body>');
    printWindow.document.write('<h1>Products List</h1>');
    printWindow.document.write(tableToPrint.outerHTML);
    printWindow.document.write('</body></html>');
    printWindow.document.close();
    printWindow.print();
});
