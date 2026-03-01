/**
 * NAAP MIS - CORE SYSTEM SCRIPT
 * Organized into: Initialization, Auth, Navigation, Inventory Management, and Utilities
 */

// ==========================================
// 1. INITIALIZATION & SESSION MANAGEMENT
// ==========================================
window.onload = function() {
  const isLoggedIn = localStorage.getItem('isLoggedIn');
  const file = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();

  const protectedPages = ['dashboard.html','property.html','reports.html','users.html','user-log.html','scanner.html'];

  if (protectedPages.includes(file) && isLoggedIn !== 'true') {
    window.location.href = "index.html";
    return;
  }

  if ((file === "index.html" || file === "") && isLoggedIn === 'true') {
    window.location.href = "dashboard.html";
    return;
  }

  if (localStorage.getItem('showGreeting') === 'true') {
    alert(`Welcome back, ${localStorage.getItem('userName')}!`);
    localStorage.removeItem('showGreeting');
  }

  refreshDashboardData?.();
};


// ==========================================
// 2. AUTHENTICATION
// ==========================================
function handleLogin(event) {
    event.preventDefault();
    const idEl = document.getElementById('login-id');
    const nameEl = document.getElementById('login-lastname');

    if (idEl && nameEl && idEl.value.trim() !== "" && nameEl.value.trim() !== "") {
        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('userRole', 'Authorized Personnel'); 
        localStorage.setItem('userName', nameEl.value);
        localStorage.setItem('showGreeting', 'true');
        window.location.href = "dashboard.html";
    } else {
        alert("Please enter your Staff ID and Last Name.");
    }
}

function logout() {
    if (confirm("Are you sure you want to logout?")) {
        localStorage.clear();
        window.location.href = "index.html";
    }
}

// ==========================================
// 3. NAVIGATION & UI TOGGLES
// ==========================================
function showPage(pageId, tabId) {
    document.querySelectorAll('.page-content').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item, .nav-group li').forEach(t => t.classList.remove('active'));
    
    const targetPage = document.getElementById(pageId);
    const targetTab = document.getElementById(tabId);
    
    if (targetPage && targetTab) {
        targetPage.classList.add('active');
        targetTab.classList.add('active');
        if (tabId.includes('user-')) document.getElementById('tab-user').classList.add('active');
        
        localStorage.setItem('lastPage', pageId);
        localStorage.setItem('lastTab', tabId);
    }
}

function toggleUserTree() {
    const parent = document.getElementById('tab-user');
    if (parent) {
        parent.classList.toggle('active');
        if (parent.classList.contains('active')) {
            showPage('users-list-page', 'tab-user-list');
        }
    }
}

function toggleRegForm(type) {
    document.querySelectorAll('.reg-section').forEach(form => form.style.display = 'none');
    const selectedForm = document.getElementById(`form-${type}`);
    if (selectedForm) selectedForm.style.display = 'grid';
    if (document.getElementById('qrResult')) document.getElementById('qrResult').style.display = 'none';
}

function toggleSearchFilters(type) {
    document.querySelectorAll('.search-filter-panel').forEach(p => p.style.display = 'none');
    const panel = document.getElementById(`search-filters-${type}`);
    if(panel) panel.style.display = 'flex';
    
    const head = document.getElementById('search-results-head');
    if (type === 'consumables') {
        head.innerHTML = `<tr><th>Item Name</th><th>Category</th><th>Quantity</th><th>Stock Status</th><th>Action</th></tr>`;
    } else if (type === 'software') {
        head.innerHTML = `<tr><th>Software Name</th><th>Version</th><th>License Key</th><th>Status</th><th>Action</th></tr>`;
    } else {
        head.innerHTML = `<tr><th>Prop No.</th><th>Description</th><th>Serial No.</th><th>Condition</th><th>Action</th></tr>`;
    }
    document.getElementById('search-results-body').innerHTML = '';
}

// ==========================================
// 4. INVENTORY DATA & SEARCH
// ==========================================
const mockDB = {
    hardware: [
        { id: 'NAAP-2026-001', desc: 'Laptop - Dell Latitude', sn: 'SN-990', stat: 'Serviceable', cost: '₱45,000', date: '2026-01-10', campus: 'VAB', room: 'LAB 1', cond: 'Good' },
        { id: 'NAAP-2026-015', desc: 'Monitor - Samsung', sn: 'SN-MON-11', stat: 'Under Maintenance', cost: '₱8,500', date: '2025-12-05', campus: 'BAB', room: 'INET', cond: 'Fair' },
        { id: 'NAAP-2026-042', desc: 'Monitor - Dell Ultrasharp', sn: 'SN-DEL-77', stat: 'Missing', cost: '₱12,500', date: '2025-11-15', campus: 'FAB', room: 'Accounting', cond: 'Fair' }
    ],
    software: [
        { id: 'Adobe CC', desc: 'Creative Suite', sn: 'v2026.1', stat: 'Active', cost: '₱25,000', date: '2026-01-01', expiry: '2027-01-01', campus: 'Main Campus', key: 'XXXX-1234-YYYY' },
        { id: 'MS Office', desc: 'Productivity Suite', sn: 'v21', stat: 'Expired', cost: '₱15,000', date: '2024-05-10', expiry: '2025-05-10', campus: 'VAB', key: 'OFFICE-KEY-99' }
    ],
    consumables: [
        { id: 'Thermal Paste', desc: 'Cooling Compound', sn: 'Arctic Silver', stat: 'In Stock', cost: '₱450', date: '2026-02-01', qty: '25', unit: 'tubes', campus: 'VAB' }
    ]
};

const movementHistory = [
    { time: 'Feb 04, 2026 | 02:45 PM', staff: 'MIS-2026-001', loc: 'Accounting Office', action: 'Returned', status: 'Under Maintenance' },
    { time: 'Jan 15, 2026 | 09:15 AM', staff: 'MIS-2026-005', loc: 'Registrar', action: 'Deployed', status: 'Serviceable' }
];

function performSearch() {
    const activeType = document.querySelector('input[name="searchType"]:checked').value;
    const searchText = document.getElementById('manualSearchInput').value.toLowerCase().trim();
    const resultsBody = document.getElementById('search-results-body');
    const noMsg = document.getElementById('no-search-msg');

    const filtered = mockDB[activeType].filter(item => 
        searchText === "" || Object.values(item).some(val => String(val).toLowerCase().includes(searchText))
    );

    resultsBody.innerHTML = '';
    if(noMsg) noMsg.style.display = filtered.length > 0 ? 'none' : 'block';

    filtered.forEach(item => {
        const pillClass = item.stat.toLowerCase().replace(/\s+/g, '-');
        
        // Use a generic ID field for display across Hardware, Software, and Consumables
        const displayId = item.id;
        const displayDesc = item.desc;
        const displaySerial = item.sn || item.key || "N/A";

        resultsBody.innerHTML += `
            <tr>
                <td><b>${displayId}</b></td>
                <td>${displayDesc}</td>
                <td>${displaySerial}</td>
                <td><span class="status-pill status-${pillClass}">${item.stat}</span></td>
                <td>
                    <button class="btn-gold" style="padding: 5px 12px; font-size: 0.75rem;" 
                        onclick="viewAssetHistory('${item.id}', '${activeType}')">
                        View
                    </button>
                </td>
            </tr>`;
    });
}

function getStatusClass(status) {
    const s = status.toLowerCase();
    // Map both states to the same CSS class
    if (s === 'under maintenance' || s === 'for maintenance') {
        return 'status-under-maintenance';
    }
    return 'status-' + s.replace(/\s+/g, '-');
}

function generateHistoryTableHTML() {
    let rows = "";
    movementHistory.forEach(log => {
        // Apply the new mapping
        const pillClass = getStatusClass(log.status);
        
        // Logical check: If it's a history log and status is 'Under Maintenance', 
        // display it as 'For Maintenance' in the table row.
        const displayStatus = (log.status === 'Under Maintenance') ? 'For Maintenance' : log.status;

        rows += `
            <tr>
                <td><small>${log.time}</small></td>
                <td>${log.staff}</td>
                <td>${log.loc}</td>
                <td><b>${log.action}</b></td>
                <td><span class="status-pill ${pillClass}">${displayStatus}</span></td>
            </tr>`;
    });
    return rows;
}

function getConditionClass(condition) {
    switch(condition) {
        case 'Serviceable': return 'status-serviceable';
        case 'Unserviceable': return 'status-unserviceable';
        case 'Under Maintenance': return 'status-under-maintenance'; // Matches CSS YELLOW
        case 'Missing': return 'status-missing'; // Matches CSS ORANGE
        default: return '';
    }
}

function viewAssetHistory(id, type) {
    const item = mockDB[type].find(i => i.id === id);
    if (!item) return;

    let detailsHtml = `
        <div class="report-header">
            <div style="display:flex; justify-content: space-between; align-items: center;">
                <div style="text-align: left;">
                    <h3 style="margin:0;">Asset Profile: ${item.id}</h3>
                    <p style="margin:5px 0;">Type: <b style="text-transform: uppercase; color: var(--naap-gold);">${type}</b></p>
                </div>
                <div style="text-align: right;">
                    <label style="font-size: 0.6rem; display:block;">CURRENT CONDITION</label>
                    <span class="status-pill ${getConditionClass(item.stat)}">${item.stat}</span>
                </div>
            </div>
        </div>
        <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; margin-bottom: 20px; background: #f9f9f9; padding: 15px; border-radius: 8px; font-size: 0.8rem; text-align: left;">
            <div><strong>Description:</strong><br>${item.desc}</div>
            <div><strong>Serial/Key:</strong><br>${item.sn || item.key}</div>
            <div><strong>Campus:</strong><br>${item.campus}</div>
            <div><strong>Location:</strong><br>${item.room || 'N/A'}</div>
            <div><strong>Cost:</strong><br>${item.cost}</div>
            ${item.expiry ? `<div><strong>Expiry:</strong><br>${item.expiry}</div>` : ''}
            ${item.qty ? `<div><strong>Stock:</strong><br>${item.qty} ${item.unit || ''}</div>` : ''}
        </div>
        <h4 style="border-bottom: 2px solid var(--naap-blue); padding-bottom: 5px; text-align: left;">Movement History</h4>
        <table>
            <thead>
                <tr><th>Timestamp</th><th>Processed By</th><th>Custodian/Location</th><th>Action</th><th>Condition at Transaction</th></tr>
            </thead>
            <tbody>${generateHistoryTableHTML()}</tbody>
        </table>
    `;

    const modalContent = document.querySelector('#exportModal .report-page');
    if(modalContent) {
        modalContent.innerHTML = detailsHtml;
        showExportModal();
    }
}

// ==========================================
// 5. QR CODE & MODALS
// ==========================================
function generateQR() {
    const activeForm = document.querySelector('.reg-section[style*="display: grid"]') || document.getElementById('form-hardware');
    const idInput = activeForm.querySelector('input[type="text"]');
    const idValue = idInput ? (idInput.value || "NAAP-2026-TEMP") : "NAAP-2026-TEMP";

    document.getElementById('modalQrTitle').innerText = idValue;
    document.getElementById('qrModal').style.display = 'flex';
    document.body.classList.add('no-scroll');
}

function closeQRModal() {
    document.getElementById('qrModal').style.display = 'none';
    document.body.classList.remove('no-scroll');
}

function downloadQR() {
    const propertyId = document.getElementById('modalQrTitle').innerText;
    alert(`Downloading QR Code for ${propertyId}...`);
}

function showExportModal() { 
    document.getElementById('exportModal').style.display = 'flex'; 
    document.body.classList.add('no-scroll');
}

function closeExportModal() { 
    document.getElementById('exportModal').style.display = 'none'; 
    document.body.classList.remove('no-scroll');
}

// ==========================================
// 6. ANALYTICS & SCANNER SIMULATION
// ==========================================
function refreshDashboardData() {
    const now = new Date();
    const ts = document.getElementById('current-timestamp');
    if(ts) ts.innerText = now.toLocaleString();
}

function updateChartsSimulation() {
    alert("Analytics updated based on filters!");
    showPage('dashboard', 'tab-dash');
}

function simulateScan() {
    document.getElementById('scanInfo').style.display = 'block';
    if(document.getElementById('historyPlaceholder')) document.getElementById('historyPlaceholder').style.display = 'none';
    const historyTable = document.getElementById('historyTable');
    if(historyTable) {
        historyTable.style.display = 'block';
        document.getElementById('scanner-history-body').innerHTML = generateHistoryTableHTML();
    }
}

function openActionModal(action) {
    const title = document.getElementById('modalActionTitle');
    const statusGroup = document.getElementById('returnStatusGroup');
    if(title) title.innerText = `${action} Unit - NAAP-2026-001`;
    if(statusGroup) statusGroup.style.display = (action === 'Return') ? 'flex' : 'none';
    document.getElementById('scanActionModal').style.display = 'flex';
}

function closeActionModal() { 
    document.getElementById('scanActionModal').style.display = 'none'; 
}

function confirmAction() {
    const conditionValue = document.getElementById('returnCondition').value;
    
    // If the user selects 'Poor', we label it 'For Maintenance' for the transaction log
    let finalStatus = conditionValue;
    if(conditionValue === 'Poor') {
        finalStatus = 'For Maintenance';
    }

    alert(`Action confirmed! Unit condition recorded as: ${finalStatus}`);
    closeActionModal();
}

function addNewStaffMember() {
    const fname = document.getElementById('staff-fname').value;
    if (fname) {
        alert(`Successfully added user to the system.`);
        document.getElementById('staffForm').reset();
    } else {
        alert("Please enter full name.");
    }
}

// ==========================================
// 7. EVENT LISTENERS
// ==========================================
document.getElementById('track-search')?.addEventListener('keyup', function() {
    let filter = this.value.toUpperCase();
    let rows = document.querySelectorAll('#tracking-body tr');
    rows.forEach(row => row.style.display = row.innerText.toUpperCase().includes(filter) ? "" : "none");
});