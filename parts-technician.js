/* =====================================================
   PARTS TECHNICIAN.JS
   RepairSystem - เบิกอะไหล่สำหรับช่างเทคนิค
   ใช้ข้อมูลกลาง repairParts, repairRequests,
   repairTechnicians และ repairWithdrawals
   ===================================================== */

const PARTS_KEY = "repairParts";
const REQUESTS_KEY = "repairRequests";
const TECHNICIANS_KEY = "repairTechnicians";
const WITHDRAWALS_KEY = "repairWithdrawals";
const SESSION_KEY = "repairUser";
const SELECTED_REPAIR_KEY = "selectedRepairId";

let currentUser = null;
let currentTechnician = null;
let parts = [];
let requests = [];
let withdrawals = [];
let selectedPart = null;

const $ = id => document.getElementById(id);

function readStorage(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        if (raw === null) return fallback;
        const value = JSON.parse(raw);
        return value ?? fallback;
    } catch (error) {
        console.error(`อ่านข้อมูล ${key} ไม่สำเร็จ`, error);
        return fallback;
    }
}

function writeStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (error) {
        console.error(`บันทึกข้อมูล ${key} ไม่สำเร็จ`, error);
        showToast("บันทึกข้อมูลไม่สำเร็จ กรุณาตรวจสอบพื้นที่จัดเก็บ", true);
        return false;
    }
}

function text(value) { return String(value ?? "").trim(); }
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[c]);
}
function getTechId(item) {
    return text(item?.technicianId || item?.techId || item?.id || item?.userId || item?.accountId);
}
function getUsername(item) { return text(item?.username || item?.userName).toLowerCase(); }
function getPartId(part) { return text(part?.id || part?.partId || part?.code); }
function getPartName(part) { return text(part?.name || part?.partName || part?.title) || "ไม่ระบุชื่อ"; }
function getStock(part) {
    const n = Number(part?.quantity ?? part?.stock ?? 0);
    return Number.isFinite(n) && n >= 0 ? n : 0;
}
function getMinStock(part) {
    const n = Number(part?.minStock ?? 5);
    return Number.isFinite(n) && n >= 0 ? n : 5;
}
function getJobInternalId(job) { return text(job?.id || job?.requestId || job?.jobId); }
function getJobCode(job) { return text(job?.repairCode || job?.jobNumber || job?.repairId || job?.code || getJobInternalId(job)); }

function isMyTechnicianRecord(record) {
    if (!record || !currentTechnician) return false;
    const recordId = getTechId(record);
    const myId = getTechId(currentTechnician);
    // เมื่อทั้งสองฝั่งมี ID ต้องตรงกันเท่านั้น ห้าม fallback ไปชื่อ/username
    if (recordId && myId) return recordId === myId;
    const recordUsername = getUsername(record);
    const myUsername = getUsername(currentTechnician);
    return Boolean(recordUsername && myUsername && recordUsername === myUsername);
}

function resolveCurrentTechnician() {
    const list = readStorage(TECHNICIANS_KEY, []);
    return window.FixItResolveTechnician(currentUser, list);
}

function isAssignedToMe(job) {
    const idFields = [job?.technicianId, job?.assignedTechnicianId, job?.assignedToId, job?.techId]
        .map(text).filter(Boolean);
    const myId = getTechId(currentTechnician);
    if (idFields.length && myId) return idFields.includes(myId);
    const usernameFields = [job?.technicianUsername, job?.assignedTechnicianUsername, job?.assignedToUsername, job?.techUsername]
        .map(v => text(v).toLowerCase()).filter(Boolean);
    return !idFields.length && usernameFields.includes(getUsername(currentTechnician));
}

function loadData() {
    parts = readStorage(PARTS_KEY, []);
    requests = readStorage(REQUESTS_KEY, []);
    withdrawals = readStorage(WITHDRAWALS_KEY, []);
    if (!Array.isArray(parts)) parts = [];
    if (!Array.isArray(requests)) requests = [];
    if (!Array.isArray(withdrawals)) withdrawals = [];
}

function setupHeader() {
    const name = text(currentTechnician?.fullname || currentTechnician?.fullName || currentTechnician?.name || currentUser?.fullname || currentUser?.name || currentUser?.username) || "ช่างเทคนิค";
    if ($("staffName")) $("staffName").textContent = name;
    if ($("userAvatar")) $("userAvatar").textContent = name.charAt(0).toUpperCase();
    if ($("currentDate")) $("currentDate").textContent = new Date().toLocaleDateString("th-TH", { day: "numeric", month: "long", year: "numeric" });
}

function setupSidebar() {
    const sidebar = $("sidebar"), toggle = $("menuToggle"), overlay = $("sidebarOverlay");
    if (toggle && sidebar) toggle.addEventListener("click", () => {
        sidebar.classList.toggle("open");
        if (overlay) overlay.classList.toggle("show");
    });
    if (overlay && sidebar) overlay.addEventListener("click", () => {
        sidebar.classList.remove("open"); overlay.classList.remove("show");
    });
}

function setupLogout() {
    if ($("logoutBtn")) $("logoutBtn").addEventListener("click", event => {
        event.preventDefault();
        if (confirm("ต้องการออกจากระบบหรือไม่?")) {
            localStorage.removeItem(SESSION_KEY);
            localStorage.removeItem(SELECTED_REPAIR_KEY);
            window.location.href = "login.html";
        }
    });
}

function getStockStatus(part) {
    const quantity = getStock(part);
    if (quantity <= 0) return "out";
    if (quantity <= getMinStock(part)) return "low";
    return "available";
}
function getStockLabel(status) {
    return status === "out" ? "หมดสต็อก" : status === "low" ? "ใกล้หมด" : "มีสินค้า";
}

function renderStats() {
    const low = parts.filter(p => getStockStatus(p) !== "available").length;
    const mine = withdrawals.filter(isMyTechnicianRecord).length;
    if ($("totalParts")) $("totalParts").textContent = parts.length.toLocaleString("th-TH");
    if ($("totalStock")) $("totalStock").textContent = parts.reduce((sum, p) => sum + getStock(p), 0).toLocaleString("th-TH");
    if ($("myWithdrawals")) $("myWithdrawals").textContent = mine.toLocaleString("th-TH");
    if ($("lowStock")) $("lowStock").textContent = low.toLocaleString("th-TH");
    if ($("inventoryCount")) $("inventoryCount").textContent = `${parts.length} รายการ`;
    const myJobs = requests.filter(isAssignedToMe).length;
    if ($("sidebarJobCount")) $("sidebarJobCount").textContent = myJobs;
}

function renderParts() {
    const tbody = $("partsTableBody");
    if (!tbody) return;
    const query = text($("searchParts")?.value).toLowerCase();
    const category = text($("categoryFilter")?.value);
    const stockFilter = text($("stockFilter")?.value);
    const filtered = parts.filter(part => {
        const haystack = `${getPartName(part)} ${text(part.code || part.partCode || part.id)}`.toLowerCase();
        return (!query || haystack.includes(query)) && (!category || text(part.category || "อื่น ๆ") === category) && (!stockFilter || getStockStatus(part) === stockFilter);
    });
    if ($("partsEmpty")) $("partsEmpty").hidden = filtered.length > 0;
    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-cell">ไม่พบรายการอะไหล่</td></tr>`;
        return;
    }
    tbody.innerHTML = filtered.map(part => {
        const id = getPartId(part), stock = getStock(part), status = getStockStatus(part);
        const code = text(part.code || part.partCode || id) || "-";
        return `<tr>
            <td>${window.FixItParts.thumb(part, 52, getPartName(part))}</td>
            <td>${escapeHTML(code)}</td>
            <td><strong>${escapeHTML(getPartName(part))}</strong></td>
            <td>${escapeHTML(part.category || "อื่น ๆ")}</td>
            <td>${stock.toLocaleString("th-TH")} ${escapeHTML(part.unit || "ชิ้น")}</td>
            <td><span class="stock-badge ${status}">${getStockLabel(status)}</span></td>
            <td><button type="button" class="btn-submit" data-withdraw-part="${escapeHTML(id)}" ${stock <= 0 ? "disabled" : ""}>เบิกอะไหล่</button></td>
        </tr>`;
    }).join("");
    tbody.querySelectorAll("[data-withdraw-part]").forEach(button => button.addEventListener("click", () => openWithdrawModal(button.dataset.withdrawPart)));
}

function renderLowStock() {
    const container = $("lowStockList");
    if (!container) return;
    const low = parts.filter(p => getStockStatus(p) !== "available");
    container.innerHTML = low.length ? low.map(p => `<div class="low-stock-item"><div style="display:flex;align-items:center;gap:10px;">${window.FixItParts.thumb(p, 36, getPartName(p))}<div><strong>${escapeHTML(getPartName(p))}</strong><span>${escapeHTML(p.code || p.partCode || getPartId(p))}</span></div></div><b>${getStock(p)} ${escapeHTML(p.unit || "ชิ้น")}</b></div>`).join("") : `<div class="empty-state"><i class="fa-solid fa-circle-check"></i><p>ไม่มีอะไหล่ใกล้หมด</p></div>`;
}

function getMyAssignedJobs() {
    return requests.filter(job => isAssignedToMe(job) && !["ส่งมอบแล้ว", "ไม่รับซ่อม"].includes(text(job.status || job.repairStatus)));
}
function populateRepairJobs() {
    const select = $("repairJob");
    if (!select) return;
    const jobs = getMyAssignedJobs();
    select.innerHTML = `<option value="">เลือกงานซ่อม</option>` + jobs.map(job => {
        const id = getJobInternalId(job);
        const title = `${getJobCode(job)} - ${job.device || job.deviceName || job.problem || "งานซ่อม"}`;
        return `<option value="${escapeHTML(id)}">${escapeHTML(title)}</option>`;
    }).join("");
    const selected = localStorage.getItem(SELECTED_REPAIR_KEY);
    if (selected && jobs.some(job => getJobInternalId(job) === selected)) select.value = selected;
}

function openWithdrawModal(partId) {
    selectedPart = parts.find(p => getPartId(p) === String(partId));
    if (!selectedPart) return;
    if (getStock(selectedPart) <= 0) return showToast("อะไหล่รายการนี้หมดสต็อก", true);
    populateRepairJobs();
    if (!getMyAssignedJobs().length) return showToast("ยังไม่มีงานซ่อมที่ได้รับมอบหมาย จึงไม่สามารถเบิกอะไหล่ได้", true);
    $("selectedPartId").value = getPartId(selectedPart);
    if ($("selectedPartImage")) $("selectedPartImage").innerHTML = window.FixItParts.thumb(selectedPart, 64, getPartName(selectedPart));
    $("selectedPartName").textContent = getPartName(selectedPart);
    $("selectedPartCode").textContent = text(selectedPart.code || selectedPart.partCode || getPartId(selectedPart));
    $("selectedPartStock").textContent = getStock(selectedPart);
    $("withdrawQuantity").value = 1;
    $("withdrawQuantity").max = getStock(selectedPart);
    $("withdrawReason").value = "";
    $("quantityHint").textContent = `เบิกได้ไม่เกิน ${getStock(selectedPart)} ${selectedPart.unit || "ชิ้น"}`;
    $("withdrawModal").classList.add("show");
}
function closeWithdrawModal() { if ($("withdrawModal")) $("withdrawModal").classList.remove("show"); selectedPart = null; }

function setupModal() {
    ["closeModal", "cancelWithdraw"].forEach(id => { if ($(id)) $(id).addEventListener("click", closeWithdrawModal); });
    if ($("withdrawModal")) $("withdrawModal").addEventListener("click", event => { if (event.target === $("withdrawModal")) closeWithdrawModal(); });
    if ($("withdrawForm")) $("withdrawForm").addEventListener("submit", submitWithdrawal);
}

function submitWithdrawal(event) {
    event.preventDefault();
    // ตรวจยอดล่าสุดจากคลังกลางก่อนทำรายการเบิกทุกครั้ง
    const latestParts = readStorage(PARTS_KEY, []);
    if (!Array.isArray(latestParts)) return showToast("อ่านคลังอะไหล่ไม่สำเร็จ", true);
    parts = latestParts;
    const partId = text($("selectedPartId")?.value);
    const part = parts.find(p => getPartId(p) === partId);
    const repairRequestId = text($("repairJob")?.value);
    const job = requests.find(r => getJobInternalId(r) === repairRequestId);
    const quantity = Number($("withdrawQuantity")?.value);
    const reason = text($("withdrawReason")?.value);
    if (!part || !job || !isAssignedToMe(job)) return showToast("กรุณาเลือกอะไหล่และงานซ่อมที่ได้รับมอบหมายให้ถูกต้อง", true);
    if (!Number.isInteger(quantity) || quantity < 1) return showToast("จำนวนที่เบิกต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป", true);
    const currentStock = getStock(part);
    if (quantity > currentStock) return showToast(`จำนวนอะไหล่ไม่เพียงพอ คงเหลือ ${currentStock}`, true);

    const now = new Date().toISOString();
    const techId = getTechId(currentTechnician);
    const techName = text(currentTechnician.fullname || currentTechnician.fullName || currentTechnician.name || currentUser.name || currentUser.username);
    const withdrawal = {
        id: `WD-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        partId: getPartId(part), partCode: text(part.code || part.partCode || getPartId(part)),
        partName: getPartName(part), quantity, unit: part.unit || "ชิ้น", reason,
        repairRequestId: getJobInternalId(job), repairJobId: getJobInternalId(job),
        repairId: getJobCode(job), repairCode: getJobCode(job),
        technicianId: techId, withdrawnById: techId,
        technicianUsername: getUsername(currentTechnician), withdrawnByUsername: getUsername(currentTechnician),
        technicianName: techName, withdrawnBy: techName,
        createdAt: now, withdrawnAt: now, status: "เบิกแล้ว"
    };

    // เตรียมข้อมูลทั้งหมดก่อนบันทึก เพื่อไม่ให้ตัดสต็อกโดยไม่มีประวัติ
    const updatedParts = parts.map(p => getPartId(p) === partId ? { ...p, quantity: currentStock - quantity, stock: currentStock - quantity, updatedAt: now } : p);
    const updatedWithdrawals = [...withdrawals, withdrawal];
    const updatedRequests = requests.map(r => {
        if (getJobInternalId(r) !== getJobInternalId(job)) return r;
        const entry = { ...withdrawal };
        return { ...r, partsUsed: [...(Array.isArray(r.partsUsed) ? r.partsUsed : []), entry], partsHistory: [...(Array.isArray(r.partsHistory) ? r.partsHistory : []), entry], updatedAt: now };
    });

    // บันทึกแบบ rollback หากการเขียนรายการใดรายการหนึ่งล้มเหลว
    const oldParts = localStorage.getItem(PARTS_KEY);
    const oldWithdrawals = localStorage.getItem(WITHDRAWALS_KEY);
    const oldRequests = localStorage.getItem(REQUESTS_KEY);
    try {
        localStorage.setItem(PARTS_KEY, JSON.stringify(updatedParts));
        localStorage.setItem(WITHDRAWALS_KEY, JSON.stringify(updatedWithdrawals));
        localStorage.setItem(REQUESTS_KEY, JSON.stringify(updatedRequests));
    } catch (error) {
        [[PARTS_KEY, oldParts], [WITHDRAWALS_KEY, oldWithdrawals], [REQUESTS_KEY, oldRequests]].forEach(([key, value]) => {
            if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
        });
        console.error("บันทึกการเบิกอะไหล่ไม่สำเร็จ", error);
        return showToast("บันทึกการเบิกไม่สำเร็จ ระบบยกเลิกการเปลี่ยนแปลงแล้ว", true);
    }

    parts = updatedParts; withdrawals = updatedWithdrawals; requests = updatedRequests;
    closeWithdrawModal(); renderAll(); showToast("เบิกอะไหล่และตัดสต็อกเรียบร้อยแล้ว");
}

function renderWithdrawals() {
    const tbody = $("withdrawalTableBody");
    if (!tbody) return;
    const mine = withdrawals.filter(isMyTechnicianRecord).sort((a, b) => new Date(b.createdAt || b.withdrawnAt || 0) - new Date(a.createdAt || a.withdrawnAt || 0));
    if (!mine.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty-cell">ยังไม่มีประวัติการเบิกอะไหล่</td></tr>`;
        return;
    }
    // รูปอ่านสดจากคลังอะไหล่กลาง (repairParts) เพื่อให้ตรงกับที่ Admin / Staff จัดการไว้เสมอ
    tbody.innerHTML = mine.map(item => `<tr>
        <td>${escapeHTML(formatDate(item.createdAt || item.withdrawnAt))}</td>
        <td>${escapeHTML(item.repairCode || item.repairId || "-")}</td>
        <td><div style="display:flex;align-items:center;gap:10px;">${window.FixItParts.thumb(window.FixItParts.findPart(item, parts), 40, item.partName)}<span>${escapeHTML(item.partName || item.name || "-")}</span></div></td>
        <td>${escapeHTML(item.quantity ?? item.withdrawQuantity ?? 0)} ${escapeHTML(item.unit || "ชิ้น")}</td>
        <td>${escapeHTML(item.technicianName || item.withdrawnBy || "-")}</td>
        <td><span class="stock-badge available">${escapeHTML(item.status || "เบิกแล้ว")}</span></td>
    </tr>`).join("");
}
function formatDate(value) {
    if (!value) return "-";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "-" : date.toLocaleDateString("th-TH", { day: "2-digit", month: "short", year: "numeric" });
}
function showToast(message, isError = false) {
    const toast = $("toast");
    if (!toast) { if (isError) alert(message); return; }
    const messageEl = $("toastMessage");
    if (messageEl) messageEl.textContent = message;
    toast.classList.toggle("error", isError);
    toast.classList.add("show");
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 2800);
}
function renderAll() { renderStats(); renderParts(); renderLowStock(); renderWithdrawals(); }

function initializePartsPage() {
    currentUser = readStorage(SESSION_KEY, null);
    if (!currentUser || String(currentUser.role || "").toLowerCase() !== "technician") {
        alert("กรุณาเข้าสู่ระบบด้วยบัญชีช่างเทคนิค");
        window.location.href = "login.html";
        return;
    }
    currentTechnician = resolveCurrentTechnician();
    if (!currentTechnician) {
        // บางระบบเก็บข้อมูลช่างไว้ใน session โดยตรง แต่ยังต้องมี ID/username ที่ระบุตัวได้
        if (getTechId(currentUser) || getUsername(currentUser)) currentTechnician = currentUser;
        else { alert("ไม่พบข้อมูลบัญชีช่าง"); window.location.href = "login.html"; return; }
    }
    loadData(); setupHeader(); setupSidebar(); setupLogout(); setupModal();
    if ($("searchParts")) $("searchParts").addEventListener("input", renderParts);
    if ($("categoryFilter")) $("categoryFilter").addEventListener("change", renderParts);
    if ($("stockFilter")) $("stockFilter").addEventListener("change", renderParts);
    renderAll();
}

document.addEventListener("DOMContentLoaded", initializePartsPage);
window.addEventListener("storage", event => {
    if ([PARTS_KEY, REQUESTS_KEY, WITHDRAWALS_KEY].includes(event.key)) { loadData(); renderAll(); }
});
window.addEventListener("focus", () => { loadData(); renderAll(); });
