/**
 * Order Management System - Enhanced Production Version
 * Features: Data persistence, input sanitization, edit/delete, error handling
 */

// ===================================
// CONFIGURATION & CONSTANTS
// ===================================
const CONFIG = {
    STORAGE_KEY: 'orderManagementData',
    MAX_NAME_LENGTH: 100,
    MAX_QUANTITY: 999999,
    MIN_QUANTITY: 1,
    TOAST_DURATION: 3000,
    AUTO_SAVE: true
};

// ===================================
// UTILITY FUNCTIONS
// ===================================
const Utils = {
    /**
     * Sanitize user input to prevent XSS attacks
     */
    sanitizeInput(input) {
        const div = document.createElement('div');
        div.textContent = input;
        return div.innerHTML.trim();
    },

    /**
     * Validate customer name
     */
    validateCustomerName(name) {
        if (!name || name.length === 0) {
            return 'Customer name is required';
        }
        if (name.length > CONFIG.MAX_NAME_LENGTH) {
            return `Customer name must be less than ${CONFIG.MAX_NAME_LENGTH} characters`;
        }
        if (!/^[a-zA-Z0-9\s\-_.]+$/.test(name)) {
            return 'Customer name contains invalid characters';
        }
        return null;
    },

    /**
     * Validate order name
     */
    validateOrderName(name) {
        if (!name || name.length === 0) {
            return 'Order name is required';
        }
        if (name.length > CONFIG.MAX_NAME_LENGTH) {
            return `Order name must be less than ${CONFIG.MAX_NAME_LENGTH} characters`;
        }
        return null;
    },

    /**
     * Validate quantity
     */
    validateQuantity(quantity) {
        const num = parseInt(quantity);
        if (isNaN(num)) {
            return 'Please enter a valid number';
        }
        if (num < CONFIG.MIN_QUANTITY) {
            return `Quantity must be at least ${CONFIG.MIN_QUANTITY}`;
        }
        if (num > CONFIG.MAX_QUANTITY) {
            return `Quantity cannot exceed ${CONFIG.MAX_QUANTITY}`;
        }
        return null;
    },

    /**
     * Format date for display
     */
    formatDate(date) {
        return new Date(date).toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    },

    /**
     * Generate unique ID
     */
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }
};

// ===================================
// TOAST NOTIFICATION SYSTEM
// ===================================
const Toast = {
    show(message, type = 'success') {
        const toast = document.getElementById('toast');
        toast.textContent = message;
        toast.className = `toast show ${type}`;

        setTimeout(() => {
            toast.className = 'toast';
        }, CONFIG.TOAST_DURATION);
    },

    success(message) {
        this.show(message, 'success');
    },

    error(message) {
        this.show(message, 'error');
    },

    warning(message) {
        this.show(message, 'warning');
    }
};

// ===================================
// MODAL SYSTEM
// ===================================
const Modal = {
    show(title, message, onConfirm) {
        const modal = document.getElementById('confirmModal');
        const modalTitle = document.getElementById('modalTitle');
        const modalMessage = document.getElementById('modalMessage');
        const confirmBtn = document.getElementById('modalConfirm');
        const cancelBtn = document.getElementById('modalCancel');

        modalTitle.textContent = title;
        modalMessage.textContent = message;
        modal.classList.add('show');

        // Remove old listeners
        const newConfirmBtn = confirmBtn.cloneNode(true);
        confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);
        const newCancelBtn = cancelBtn.cloneNode(true);
        cancelBtn.parentNode.replaceChild(newCancelBtn, cancelBtn);

        // Add new listeners
        newConfirmBtn.addEventListener('click', () => {
            onConfirm();
            this.hide();
        });

        newCancelBtn.addEventListener('click', () => {
            this.hide();
        });

        // Close on Escape key
        const escapeHandler = (e) => {
            if (e.key === 'Escape') {
                this.hide();
                document.removeEventListener('keydown', escapeHandler);
            }
        };
        document.addEventListener('keydown', escapeHandler);
    },

    hide() {
        const modal = document.getElementById('confirmModal');
        modal.classList.remove('show');
    }
};

// ===================================
// DATA MANAGEMENT
// ===================================
const DataManager = {
    /**
     * Save data to localStorage
     */
    save(customers) {
        try {
            const data = {
                customers,
                lastUpdated: new Date().toISOString(),
                version: '2.0'
            };
            localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(data));
            this.updateFooter();
            return true;
        } catch (error) {
            console.error('Save error:', error);
            Toast.error('Failed to save data. Storage may be full.');
            return false;
        }
    },

    /**
     * Load data from localStorage
     */
    load() {
        try {
            const data = localStorage.getItem(CONFIG.STORAGE_KEY);
            if (!data) return { customers: [], lastUpdated: null };

            const parsed = JSON.parse(data);
            this.updateFooter(parsed.lastUpdated);
            return { customers: parsed.customers || [], lastUpdated: parsed.lastUpdated };
        } catch (error) {
            console.error('Load error:', error);
            Toast.error('Failed to load saved data');
            return { customers: [], lastUpdated: null };
        }
    },

    /**
     * Clear all data
     */
    clearAll() {
        Modal.show(
            'Clear All Data',
            'Are you sure you want to delete all customer orders? This action cannot be undone.',
            () => {
                try {
                    localStorage.removeItem(CONFIG.STORAGE_KEY);
                    location.reload();
                    Toast.success('All data cleared successfully');
                } catch (error) {
                    Toast.error('Failed to clear data');
                }
            }
        );
    },

    /**
     * Update footer statistics
     */
    updateFooter(lastUpdated = null) {
        const lastUpdatedEl = document.getElementById('lastUpdated');
        const totalCustomersEl = document.getElementById('totalCustomers');
        const totalItemsEl = document.getElementById('totalItems');

        if (lastUpdated) {
            lastUpdatedEl.textContent = Utils.formatDate(lastUpdated);
        }

        const data = this.load();
        totalCustomersEl.textContent = data.customers.length;

        let totalItems = 0;
        data.customers.forEach(customer => {
            customer.orders.forEach(order => {
                totalItems += order.orderQuantity;
            });
        });
        totalItemsEl.textContent = totalItems;
    }
};

// ===================================
// MAIN APPLICATION
// ===================================
class OrderManagementApp {
    constructor() {
        this.customers = [];
        this.pendingOrders = [];
        this.totalOrders = {};

        this.initializeElements();
        this.loadData();
        this.attachEventListeners();
        this.initializeTheme();
    }

    /**
     * Initialize DOM elements
     */
    initializeElements() {
        this.form = document.getElementById('orderForm');
        this.addOrderBtn = document.getElementById('addOrderBtn');
        this.clearFormBtn = document.getElementById('clearFormBtn');
        this.clearAllDataBtn = document.getElementById('clearAllDataBtn');
        this.customerList = document.getElementById('customerList');
        this.totalOrdersList = document.getElementById('totalOrdersList');
        this.customerOrdersSection = document.getElementById('customerOrdersSection');
        this.totalOrdersSection = document.getElementById('totalOrdersSection');
        this.pendingOrdersList = document.getElementById('pendingOrdersList');
        this.currentOrdersPreview = document.getElementById('currentOrdersPreview');

        // Input fields
        this.customerNameInput = document.getElementById('customerName');
        this.orderNameInput = document.getElementById('orderName');
        this.orderQuantityInput = document.getElementById('orderQuantity');

        // Error message elements
        this.customerNameError = document.getElementById('customerNameError');
        this.orderNameError = document.getElementById('orderNameError');
        this.orderQuantityError = document.getElementById('orderQuantityError');
    }

    /**
     * Load saved data
     */
    loadData() {
        const { customers } = DataManager.load();
        this.customers = customers;

        if (this.customers.length > 0) {
            this.calculateTotalOrders();
            this.displayCustomers();
            this.displayTotalOrders();
            this.customerOrdersSection.style.display = 'block';
            this.totalOrdersSection.style.display = 'block';
        }

        DataManager.updateFooter();
    }

    /**
     * Attach event listeners
     */
    attachEventListeners() {
        // Add order button
        this.addOrderBtn.addEventListener('click', () => this.addOrder());

        // Form submission
        this.form.addEventListener('submit', (e) => this.handleSubmit(e));

        // Clear form button
        this.clearFormBtn.addEventListener('click', () => this.clearForm());

        // Clear all data button
        this.clearAllDataBtn.addEventListener('click', () => DataManager.clearAll());

        // Real-time validation
        this.customerNameInput.addEventListener('blur', () => this.validateField('customerName'));
        this.orderNameInput.addEventListener('blur', () => this.validateField('orderName'));
        this.orderQuantityInput.addEventListener('blur', () => this.validateField('orderQuantity'));

        // Enter key to add order (except on submit button)
        this.form.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && e.target.type !== 'submit') {
                e.preventDefault();
                this.addOrder();
            }
        });
    }

    /**
     * Validate a specific field
     */
    validateField(fieldName) {
        let error = null;
        let value = '';
        let errorElement = null;

        switch (fieldName) {
            case 'customerName':
                value = this.customerNameInput.value.trim();
                error = Utils.validateCustomerName(value);
                errorElement = this.customerNameError;
                break;
            case 'orderName':
                value = this.orderNameInput.value.trim();
                error = Utils.validateOrderName(value);
                errorElement = this.orderNameError;
                break;
            case 'orderQuantity':
                value = this.orderQuantityInput.value.trim();
                error = Utils.validateQuantity(value);
                errorElement = this.orderQuantityError;
                break;
        }

        if (errorElement) {
            errorElement.textContent = error || '';
        }

        return error === null;
    }

    /**
     * Validate all fields
     */
    validateAllFields() {
        const customerNameValid = this.validateField('customerName');
        const orderNameValid = this.validateField('orderName');
        const orderQuantityValid = this.validateField('orderQuantity');

        return customerNameValid && orderNameValid && orderQuantityValid;
    }

    /**
     * Add order to pending list
     */
    addOrder() {
        if (!this.validateAllFields()) {
            Toast.error('Please correct the errors before adding order');
            return;
        }

        const customerName = Utils.sanitizeInput(this.customerNameInput.value);
        const orderName = Utils.sanitizeInput(this.orderNameInput.value);
        const orderQuantity = parseInt(this.orderQuantityInput.value);

        // Add to pending orders
        this.pendingOrders.push({
            id: Utils.generateId(),
            customerName,
            orderName,
            orderQuantity
        });

        // Clear order fields (keep customer name)
        this.orderNameInput.value = '';
        this.orderQuantityInput.value = '';
        this.orderNameError.textContent = '';
        this.orderQuantityError.textContent = '';

        // Focus back to order name
        this.orderNameInput.focus();

        // Update preview
        this.displayPendingOrders();

        Toast.success('Order added to list');
    }

    /**
     * Display pending orders preview
     */
    displayPendingOrders() {
        if (this.pendingOrders.length === 0) {
            this.currentOrdersPreview.style.display = 'none';
            return;
        }

        this.currentOrdersPreview.style.display = 'block';
        this.pendingOrdersList.innerHTML = '';

        this.pendingOrders.forEach((order, index) => {
            const orderDiv = document.createElement('div');
            orderDiv.classList.add('order');

            const orderInfo = document.createElement('span');
            orderInfo.textContent = `${order.orderName} - Qty: ${order.orderQuantity}`;
            orderDiv.appendChild(orderInfo);

            const removeBtn = document.createElement('button');
            removeBtn.textContent = '✕ Remove';
            removeBtn.className = 'btn btn-danger btn-sm';
            removeBtn.onclick = () => this.removePendingOrder(index);
            orderDiv.appendChild(removeBtn);

            this.pendingOrdersList.appendChild(orderDiv);
        });
    }

    /**
     * Remove order from pending list
     */
    removePendingOrder(index) {
        this.pendingOrders.splice(index, 1);
        this.displayPendingOrders();
        Toast.success('Order removed from list');
    }

    /**
     * Handle form submission
     */
    handleSubmit(e) {
        e.preventDefault();

        const customerName = Utils.sanitizeInput(this.customerNameInput.value);

        if (!customerName) {
            Toast.error('Please enter a customer name');
            this.customerNameInput.focus();
            return;
        }

        if (this.pendingOrders.length === 0) {
            Toast.error('Please add at least one order');
            return;
        }

        try {
            // Find or create customer
            const customerIndex = this.customers.findIndex(
                customer => customer.name.toLowerCase() === customerName.toLowerCase()
            );

            if (customerIndex > -1) {
                // Add to existing customer
                this.customers[customerIndex].orders.push(...this.pendingOrders);
                Toast.success(`Orders added to existing customer: ${customerName}`);
            } else {
                // Create new customer
                this.customers.push({
                    name: customerName,
                    orders: [...this.pendingOrders],
                    createdAt: new Date().toISOString()
                });
                Toast.success(`New customer created: ${customerName}`);
            }

            // Sort customers alphabetically
            this.customers.sort((a, b) => a.name.localeCompare(b.name));

            // Save and update display
            if (CONFIG.AUTO_SAVE) {
                DataManager.save(this.customers);
            }

            this.calculateTotalOrders();
            this.displayCustomers();
            this.displayTotalOrders();

            // Show sections
            this.customerOrdersSection.style.display = 'block';
            this.totalOrdersSection.style.display = 'block';

            // Reset form
            this.pendingOrders = [];
            this.form.reset();
            this.displayPendingOrders();
            this.customerNameInput.focus();

        } catch (error) {
            console.error('Submit error:', error);
            Toast.error('Failed to submit orders');
        }
    }

    /**
     * Clear form and pending orders
     */
    clearForm() {
        if (this.pendingOrders.length > 0) {
            Modal.show(
                'Clear Form',
                'Are you sure you want to clear all pending orders?',
                () => {
                    this.pendingOrders = [];
                    this.form.reset();
                    this.displayPendingOrders();
                    this.customerNameError.textContent = '';
                    this.orderNameError.textContent = '';
                    this.orderQuantityError.textContent = '';
                    Toast.success('Form cleared');
                }
            );
        } else {
            this.form.reset();
            this.displayPendingOrders();
        }
    }

    /**
     * Calculate total orders across all customers
     */
    calculateTotalOrders() {
        this.totalOrders = {};

        this.customers.forEach(customer => {
            customer.orders.forEach(order => {
                if (this.totalOrders[order.orderName]) {
                    this.totalOrders[order.orderName].quantity += order.orderQuantity;
                } else {
                    this.totalOrders[order.orderName] = {
                        quantity: order.orderQuantity
                    };
                }
            });
        });
    }

    /**
     * Display customers and their orders
     */
    displayCustomers() {
        this.customerList.innerHTML = '';

        if (this.customers.length === 0) {
            this.customerList.innerHTML = '<p style="text-align: center; opacity: 0.7;">No customers yet</p>';
            return;
        }

        this.customers.forEach((customer, customerIndex) => {
            const customerDiv = document.createElement('div');
            customerDiv.classList.add('customer');

            const customerTitle = document.createElement('h3');
            customerTitle.textContent = customer.name;
            customerDiv.appendChild(customerTitle);

            let totalQuantity = 0;

            customer.orders.forEach((order, orderIndex) => {
                const orderDiv = document.createElement('div');
                orderDiv.classList.add('order');

                const orderInfo = document.createElement('div');
                const orderName = document.createElement('span');
                orderName.textContent = order.orderName;
                orderInfo.appendChild(orderName);

                const orderQuantity = document.createElement('span');
                orderQuantity.textContent = `Quantity: ${order.orderQuantity}`;
                orderInfo.appendChild(orderQuantity);

                orderDiv.appendChild(orderInfo);

                // Action buttons
                const orderActions = document.createElement('div');
                orderActions.classList.add('order-actions');

                const editBtn = document.createElement('button');
                editBtn.textContent = '✏️ Edit';
                editBtn.className = 'btn btn-secondary btn-sm';
                editBtn.onclick = () => this.editOrder(customerIndex, orderIndex);
                orderActions.appendChild(editBtn);

                const deleteBtn = document.createElement('button');
                deleteBtn.textContent = '🗑️ Delete';
                deleteBtn.className = 'btn btn-danger btn-sm';
                deleteBtn.onclick = () => this.deleteOrder(customerIndex, orderIndex);
                orderActions.appendChild(deleteBtn);

                orderDiv.appendChild(orderActions);
                customerDiv.appendChild(orderDiv);

                totalQuantity += order.orderQuantity;
            });

            // Total quantity for customer
            const totalDiv = document.createElement('div');
            totalDiv.classList.add('order');
            totalDiv.style.fontWeight = 'bold';
            totalDiv.style.borderLeftColor = 'var(--secondary-color)';

            const totalLabel = document.createElement('span');
            totalLabel.textContent = 'Total Quantity:';
            totalDiv.appendChild(totalLabel);

            const totalQuantitySpan = document.createElement('span');
            totalQuantitySpan.textContent = totalQuantity;
            totalDiv.appendChild(totalQuantitySpan);

            customerDiv.appendChild(totalDiv);
            this.customerList.appendChild(customerDiv);
        });
    }

    /**
     * Edit an order
     */
    editOrder(customerIndex, orderIndex) {
        const customer = this.customers[customerIndex];
        const order = customer.orders[orderIndex];

        const newQuantity = prompt(`Edit quantity for "${order.orderName}":`, order.orderQuantity);

        if (newQuantity === null) return; // User cancelled

        const error = Utils.validateQuantity(newQuantity);
        if (error) {
            Toast.error(error);
            return;
        }

        order.orderQuantity = parseInt(newQuantity);

        if (CONFIG.AUTO_SAVE) {
            DataManager.save(this.customers);
        }

        this.calculateTotalOrders();
        this.displayCustomers();
        this.displayTotalOrders();

        Toast.success('Order updated successfully');
    }

    /**
     * Delete an order
     */
    deleteOrder(customerIndex, orderIndex) {
        const customer = this.customers[customerIndex];
        const order = customer.orders[orderIndex];

        Modal.show(
            'Delete Order',
            `Are you sure you want to delete "${order.orderName}" (Qty: ${order.orderQuantity}) from ${customer.name}?`,
            () => {
                customer.orders.splice(orderIndex, 1);

                // Remove customer if no orders left
                if (customer.orders.length === 0) {
                    this.customers.splice(customerIndex, 1);
                    Toast.success(`Customer "${customer.name}" removed (no orders left)`);
                } else {
                    Toast.success('Order deleted successfully');
                }

                if (CONFIG.AUTO_SAVE) {
                    DataManager.save(this.customers);
                }

                this.calculateTotalOrders();
                this.displayCustomers();
                this.displayTotalOrders();

                // Hide sections if no customers
                if (this.customers.length === 0) {
                    this.customerOrdersSection.style.display = 'none';
                    this.totalOrdersSection.style.display = 'none';
                }
            }
        );
    }

    /**
     * Display total orders summary
     */
    displayTotalOrders() {
        this.totalOrdersList.innerHTML = '';

        const orderNames = Object.keys(this.totalOrders);
        if (orderNames.length === 0) {
            this.totalOrdersList.innerHTML = '<p style="text-align: center; opacity: 0.7;">No orders yet</p>';
            return;
        }

        // Sort by order name
        orderNames.sort();

        orderNames.forEach(orderName => {
            const orderDiv = document.createElement('div');
            orderDiv.classList.add('order');

            const orderNameSpan = document.createElement('span');
            orderNameSpan.textContent = orderName;
            orderNameSpan.style.fontWeight = '600';
            orderDiv.appendChild(orderNameSpan);

            const orderQuantitySpan = document.createElement('span');
            orderQuantitySpan.textContent = `Total Quantity: ${this.totalOrders[orderName].quantity}`;
            orderDiv.appendChild(orderQuantitySpan);

            this.totalOrdersList.appendChild(orderDiv);
        });
    }

    /**
     * Initialize theme
     */
    initializeTheme() {
        const themeToggleBtn = document.getElementById('themeToggle');
        const body = document.body;

        // Load saved theme
        const currentTheme = localStorage.getItem('theme');
        if (currentTheme) {
            body.classList.add(currentTheme);
            themeToggleBtn.textContent = currentTheme === 'light-mode' ? '🌙' : '☀️';
        }

        // Theme toggle
        themeToggleBtn.addEventListener('click', () => {
            body.classList.toggle('light-mode');
            const theme = body.classList.contains('light-mode') ? 'light-mode' : 'dark-mode';
            themeToggleBtn.textContent = theme === 'light-mode' ? '🌙' : '☀️';
            localStorage.setItem('theme', theme);
        });
    }
}

// ===================================
// EXPORT FUNCTIONS (Global scope for HTML onclick)
// ===================================
window.exportCustomerOrdersToExcel = function () {
    try {
        const { customers } = DataManager.load();

        if (customers.length === 0) {
            Toast.warning('No data to export');
            return;
        }

        const workbook = XLSX.utils.book_new();
        const wsData = [['Customer Name', 'Order Name', 'Order Quantity']];

        customers.forEach(customer => {
            customer.orders.forEach(order => {
                wsData.push([customer.name, order.orderName, order.orderQuantity]);
            });
        });

        const ws = XLSX.utils.aoa_to_sheet(wsData);

        // Set column widths
        ws['!cols'] = [
            { wch: 20 }, // Customer Name
            { wch: 30 }, // Order Name
            { wch: 15 }  // Quantity
        ];

        XLSX.utils.book_append_sheet(workbook, ws, 'Customer Orders');
        XLSX.writeFile(workbook, `customer_orders_${new Date().toISOString().split('T')[0]}.xlsx`);

        Toast.success('Excel file exported successfully');
    } catch (error) {
        console.error('Export error:', error);
        Toast.error('Failed to export Excel file');
    }
};

window.exportCustomerOrdersToPDF = function () {
    try {
        const { customers } = DataManager.load();

        if (customers.length === 0) {
            Toast.warning('No data to export');
            return;
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        const data = [];

        customers.forEach(customer => {
            customer.orders.forEach(order => {
                data.push([customer.name, order.orderName, order.orderQuantity]);
            });
        });

        doc.setFontSize(16);
        doc.text('Customer Orders Report', 14, 15);
        doc.setFontSize(10);
        doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 22);

        doc.autoTable({
            head: [['Customer Name', 'Order Name', 'Order Quantity']],
            body: data,
            startY: 28,
            theme: 'grid',
            styles: { fontSize: 10 },
            headStyles: { fillColor: [3, 218, 198], textColor: [18, 18, 18] }
        });

        doc.save(`customer_orders_${new Date().toISOString().split('T')[0]}.pdf`);

        Toast.success('PDF file exported successfully');
    } catch (error) {
        console.error('Export error:', error);
        Toast.error('Failed to export PDF file');
    }
};

window.exportTotalOrdersToExcel = function () {
    try {
        const { customers } = DataManager.load();

        if (customers.length === 0) {
            Toast.warning('No data to export');
            return;
        }

        // Calculate totals
        const totalOrders = {};
        customers.forEach(customer => {
            customer.orders.forEach(order => {
                if (totalOrders[order.orderName]) {
                    totalOrders[order.orderName] += order.orderQuantity;
                } else {
                    totalOrders[order.orderName] = order.orderQuantity;
                }
            });
        });

        const workbook = XLSX.utils.book_new();
        const wsData = [['Order Name', 'Total Quantity']];

        Object.keys(totalOrders).sort().forEach(orderName => {
            wsData.push([orderName, totalOrders[orderName]]);
        });

        const ws = XLSX.utils.aoa_to_sheet(wsData);

        // Set column widths
        ws['!cols'] = [
            { wch: 30 }, // Order Name
            { wch: 15 }  // Total Quantity
        ];

        XLSX.utils.book_append_sheet(workbook, ws, 'Total Orders');
        XLSX.writeFile(workbook, `total_orders_${new Date().toISOString().split('T')[0]}.xlsx`);

        Toast.success('Excel file exported successfully');
    } catch (error) {
        console.error('Export error:', error);
        Toast.error('Failed to export Excel file');
    }
};

window.exportTotalOrdersToPDF = function () {
    try {
        const { customers } = DataManager.load();

        if (customers.length === 0) {
            Toast.warning('No data to export');
            return;
        }

        // Calculate totals
        const totalOrders = {};
        customers.forEach(customer => {
            customer.orders.forEach(order => {
                if (totalOrders[order.orderName]) {
                    totalOrders[order.orderName] += order.orderQuantity;
                } else {
                    totalOrders[order.orderName] = order.orderQuantity;
                }
            });
        });

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        const data = [];

        Object.keys(totalOrders).sort().forEach(orderName => {
            data.push([orderName, totalOrders[orderName]]);
        });

        doc.setFontSize(16);
        doc.text('Total Orders Summary', 14, 15);
        doc.setFontSize(10);
        doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 22);

        doc.autoTable({
            head: [['Order Name', 'Total Quantity']],
            body: data,
            startY: 28,
            theme: 'grid',
            styles: { fontSize: 10 },
            headStyles: { fillColor: [187, 134, 252], textColor: [255, 255, 255] }
        });

        doc.save(`total_orders_${new Date().toISOString().split('T')[0]}.pdf`);

        Toast.success('PDF file exported successfully');
    } catch (error) {
        console.error('Export error:', error);
        Toast.error('Failed to export PDF file');
    }
};

// ===================================
// INITIALIZE APPLICATION
// ===================================
document.addEventListener('DOMContentLoaded', () => {
    try {
        window.app = new OrderManagementApp();
        console.log('✅ Order Management System initialized successfully');
    } catch (error) {
        console.error('❌ Initialization error:', error);
        Toast.error('Failed to initialize application');
    }
});

// ===================================
// SERVICE WORKER REGISTRATION (for PWA support)
// ===================================
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        // Uncomment when you create service-worker.js
        // navigator.serviceWorker.register('/service-worker.js')
        //     .then(reg => console.log('Service Worker registered'))
        //     .catch(err => console.log('Service Worker registration failed'));
    });
}
