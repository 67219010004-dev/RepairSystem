
/* =====================================================
   HISTORY TECHNICIAN.JS
   ประวัติการซ่อมของช่างแต่ละคน | RepairSystem
   ใช้ข้อมูลกลาง repairRequests
   เชื่อมประวัติเบิกอะไหล่ repairWithdrawals
   แยกประวัติตามบัญชีช่างแต่ละคน
   ===================================================== */

// =============================================
// CONFIG
// =============================================

const STORAGE_KEY = "repairRequests";
const SESSION_KEY = "repairUser";
const TECHNICIAN_KEY = "repairTechnicians";
const WITHDRAWAL_KEY = "repairWithdrawals";

const ITEMS_PER_PAGE = 8;

// =============================================
// GLOBAL VARIABLES
// =============================================

let currentUser = null;
let currentTechnician = null;

let allRequests = [];
let myJobs = [];
let historyJobs = [];
let filteredJobs = [];

let currentPage = 1;

// =============================================
// INITIALIZE
// =============================================

document.addEventListener("DOMContentLoaded", initializePage);

function initializePage() {
    currentUser = readStorage(SESSION_KEY, null);

    if (!currentUser || currentUser.role !== "technician") {
        alert("กรุณาเข้าสู่ระบบด้วยบัญชีช่าง");
        window.location.href = "login.html";
        return;
    }

    currentTechnician = getCurrentTechnician();

    if (!currentTechnician) {
        alert("ไม่พบข้อมูลบัญชีช่าง");
        window.location.href = "login.html";
        return;
    }

    setupHeader();
    setupSidebar();
    setupLogout();
    setupFilters();
    setupModal();
    setupTableActions();

    updateCurrentDate();
    loadHistory();
}

// =============================================
// STORAGE HELPERS
// =============================================

function readStorage(key, fallback = []) {
    try {
        const raw = localStorage.getItem(key);

        if (raw === null) return fallback;

        const data = JSON.parse(raw);

        return data ?? fallback;
    } catch (error) {
        console.error("Storage error:", key, error);
        return fallback;
    }
}

function getFirstValue(values) {
    const value = values.find(item =>
        item !== null &&
        item !== undefined &&
        String(item).trim() !== ""
    );

    return value !== undefined
        ? String(value).trim()
        : "";
}

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value ?? "";
    }
}

function setValue(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.value = value ?? "";
    }
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// =============================================
// TECHNICIAN INFORMATION
// =============================================

function getUsername(user) {
    return getFirstValue([
        user?.username,
        user?.userName
    ]);
}

function getObjectId(object) {
    return getFirstValue([
        object?.technicianId,
        object?.id,
        object?.userId,
        object?.accountId
    ]);
}

function getCurrentTechnician() {
    const technicians = readStorage(TECHNICIAN_KEY, []);
    return window.FixItResolveTechnician(currentUser, technicians);
}

function getTechnicianId() {
    return getObjectId(currentTechnician);
}

function getTechnicianUsername() {
    return (
        getUsername(currentTechnician) ||
        getUsername(currentUser)
    );
}

function getTechnicianName() {
    return getFirstValue([
        currentTechnician?.fullName,
        currentTechnician?.fullname,
        currentTechnician?.technicianName,
        currentTechnician?.name,
        currentUser?.fullName,
        currentUser?.fullname,
        currentUser?.technicianName,
        currentUser?.name,
        currentUser?.username
    ]) || "ช่างเทคนิค";
}

// =============================================
// HEADER
// =============================================

function setupHeader() {
    const name = getTechnicianName();

    setText("technicianName", name);
    setText("userAvatar", name.charAt(0).toUpperCase());
}

function updateCurrentDate() {
    const element = document.getElementById("currentDate");

    if (!element) return;

    element.textContent = new Date().toLocaleDateString("th-TH", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

// =============================================
// SIDEBAR
// เมนูช่างใช้ 6 เมนูตามโครงสร้างเดิม
// =============================================

function setupSidebar() {
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("sidebarOverlay");
    const menuToggle = document.getElementById("menuToggle");

    menuToggle?.addEventListener("click", () => {
        sidebar?.classList.toggle("open");
        overlay?.classList.toggle("show");
    });

    overlay?.addEventListener("click", closeSidebar);
}

function closeSidebar() {
    document.getElementById("sidebar")?.classList.remove("open");
    document.getElementById("sidebarOverlay")?.classList.remove("show");
}

// =============================================
// LOGOUT
// =============================================

function setupLogout() {
    document.getElementById("logoutBtn")?.addEventListener("click", event => {
        event.preventDefault();

        if (confirm("คุณต้องการออกจากระบบหรือไม่?")) {
            localStorage.removeItem(SESSION_KEY);
            window.location.href = "login.html";
        }
    });
}

// =============================================
// TECHNICIAN IDENTITY
// ตรวจสอบบัญชีช่างแบบ ID-first
// =============================================

function getIdentity(data) {
    if (!data || typeof data !== "object") {
        return {
            id: "",
            username: ""
        };
    }

    return {
        id: getFirstValue([
            data.technicianId,
            data.assignedTechnicianId,
            data.assignedToId,
            data.techId,
            data.userId,
            data.accountId
        ]),

        username: getFirstValue([
            data.technicianUsername,
            data.assignedTechnicianUsername,
            data.assignedToUsername,
            data.techUsername,
            data.username,
            data.userName
        ]).toLowerCase()
    };
}

function matchesTechnicianIdentity(data) {
    if (!data || typeof data !== "object") {
        return false;
    }

    const myId = getTechnicianId();
    const myUsername = getTechnicianUsername().toLowerCase();

    const identity = getIdentity(data);

    // ถ้ามี ID ให้ตรวจสอบ ID เท่านั้น
    if (identity.id) {
        return Boolean(myId && identity.id === myId);
    }

    // Username ใช้กับข้อมูลเก่าที่ไม่มี ID เท่านั้น
    return Boolean(
        !identity.id &&
        !myId &&
        myUsername &&
        identity.username === myUsername
    );
}

// =============================================
// CHECK JOB OWNER
// ตรวจสอบงานที่ช่างเคยได้รับมอบหมาย
// =============================================

function isCurrentlyAssignedToMe(job) {
    if (!job || typeof job !== "object") {
        return false;
    }

    const myId = getTechnicianId();
    const myUsername = getTechnicianUsername().toLowerCase();

    const directId = getFirstValue([
        job.technicianId,
        job.assignedTechnicianId,
        job.assignedToId,
        job.techId
    ]);

    const directUsername = getFirstValue([
        job.technicianUsername,
        job.assignedTechnicianUsername,
        job.assignedToUsername,
        job.techUsername
    ]).toLowerCase();

    // ถ้ามี ID ต้องตรงกันเท่านั้น
    if (directId) {
        return Boolean(myId && directId === myId);
    }

    // ข้อมูลเก่าที่ไม่มี ID
    if (directUsername) {
        return Boolean(
            !myId &&
            myUsername &&
            directUsername === myUsername
        );
    }

    // assignedTo อาจเป็น Username หรือ Object
    if (typeof job.assignedTo === "string") {
        const assignedTo = job.assignedTo.trim();

        if (myId && assignedTo === myId) {
            return true;
        }

        if (
            !myId &&
            myUsername &&
            assignedTo.toLowerCase() === myUsername
        ) {
            return true;
        }
    }

    const objectFields = [
        "technician",
        "assignedTechnician",
        "assignedTo",
        "repairTechnician"
    ];

    for (const field of objectFields) {
        const value = job[field];

        if (value && typeof value === "object") {
            if (matchesTechnicianIdentity(value)) {
                return true;
            }
        }
    }

    return false;
}

function isMyJob(job) {
    if (!job || typeof job !== "object") {
        return false;
    }

    // งานที่กำลังรับผิดชอบ
    if (isCurrentlyAssignedToMe(job)) {
        return true;
    }

    // งานที่เคยได้รับมอบหมาย
    const assignmentHistory = Array.isArray(job.assignmentHistory)
        ? job.assignmentHistory
        : [];

    return assignmentHistory.some(item =>
        matchesTechnicianIdentity(item)
    );
}

// =============================================
// STATUS
// =============================================

function normalizeStatus(status) {
    const value = String(status || "").trim();

    const aliases = {
        "completed": "ซ่อมเสร็จ",
        "complete": "ซ่อมเสร็จ",
        "finished": "ซ่อมเสร็จ",
        "done": "ซ่อมเสร็จ",
        "delivered": "ส่งมอบแล้ว",
        "paid": "ชำระเงินแล้ว",
        "rejected": "ไม่รับซ่อม",
        "cancelled": "ยกเลิก"
    };

    return aliases[value.toLowerCase()] || value;
}

function getJobStatus(job) {
    return normalizeStatus(
        job?.status ||
        job?.repairStatus ||
        job?.currentStatus ||
        job?.workStatus ||
        job?.statusName ||
        "รอดำเนินการ"
    );
}

// งานที่ถือว่าอยู่ในประวัติการซ่อม
function isHistoryStatus(job) {
    return [
        "ซ่อมเสร็จ",
        "ชำระเงินแล้ว",
        "ส่งมอบแล้ว",
        "ไม่รับซ่อม",
        "ยกเลิก"
    ].includes(getJobStatus(job));
}

// =============================================
// LOAD HISTORY
// อ่านข้อมูลจาก repairRequests กลาง
// =============================================

function loadHistory() {
    const data = readStorage(STORAGE_KEY, []);

    allRequests = Array.isArray(data) ? data : [];

    // งานที่ช่างคนนี้เคยได้รับมอบหมาย
    myJobs = allRequests.filter(isMyJob);

    // แสดงเฉพาะงานที่สิ้นสุดแล้ว
    historyJobs = myJobs.filter(isHistoryStatus);

    // เรียงจากงานที่อัปเดตล่าสุด
    historyJobs.sort((a, b) =>
        getDateValue(b, "updated") -
        getDateValue(a, "updated")
    );

    filteredJobs = [...historyJobs];
    currentPage = 1;

    updateStatistics();
    updateSidebarJobCount();
    renderTable();
}

// =============================================
// JOB INFORMATION
// =============================================

function getJobNumber(job) {
    return getFirstValue([
        job?.jobNumber,
        job?.repairNumber,
        job?.requestNumber,
        job?.ticketNumber,
        job?.repairCode,
        job?.repairId,
        job?.id
    ]) || "-";
}

// ใช้ ID จริงของรายการก่อนเลขที่แสดงผล
function getJobId(job) {
    return getFirstValue([
        job?.id,
        job?.requestId,
        job?.repairId,
        job?.jobId,
        job?.actualRepairId,
        job?.repairRecordId,
        job?.ticketNumber,
        job?.repairCode,
        job?.jobNumber
    ]);
}

function getDevice(job) {
    return getFirstValue([
        job?.deviceName,
        job?.deviceType,
        job?.equipmentName,
        job?.computerName,
        job?.device,
        job?.equipment
    ]) || "-";
}

function getReporter(job) {
    const reporter = job?.reporter;

    if (reporter && typeof reporter === "object") {
        return getFirstValue([
            job?.reporterName,
            reporter.fullName,
            reporter.fullname,
            reporter.name
        ]) || "-";
    }

    return getFirstValue([
        job?.reporterName,
        reporter,
        job?.customerName,
        job?.userName,
        job?.fullName,
        job?.fullname,
        job?.username
    ]) || "-";
}

function getProblem(job) {
    return getFirstValue([
        job?.problemDetail,
        job?.problem,
        job?.problemTitle,
        job?.description,
        job?.symptom
    ]) || "-";
}

function getRepairDetail(job) {
    return getFirstValue([
        job?.repairDetail,
        job?.repairNote,
        job?.technicianNote,
        job?.solution,
        job?.workDetail,
        job?.latestNote,
        job?.statusNote
    ]) || "-";
}

function getJobTechnicianName(job) {
    return getFirstValue([
        job?.technicianName,
        job?.assignedTechnicianName,
        job?.assignedToName,
        job?.techName,
        currentTechnician?.fullName,
        currentTechnician?.fullname,
        currentTechnician?.name,
        getTechnicianName()
    ]) || "-";
}

// =============================================
// DATE HELPERS
// =============================================

function parseDate(value) {
    if (!value) return null;

    const text = String(value).trim();

    // ISO Date เช่น 2026-11-25T10:30:00.000Z
    if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
        const isoDate = new Date(text);

        return Number.isNaN(isoDate.getTime())
            ? null
            : isoDate;
    }

    // DD/MM/YYYY หรือ DD-MM-YYYY
    const thaiDate = text.match(
        /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})(?:\s+(\d{1,2}):(\d{2}))?/
    );

    if (thaiDate) {
        let year = Number(thaiDate[3]);

        if (year > 2400) {
            year -= 543;
        }

        const date = new Date(
            year,
            Number(thaiDate[2]) - 1,
            Number(thaiDate[1]),
            Number(thaiDate[4] || 0),
            Number(thaiDate[5] || 0)
        );

        return Number.isNaN(date.getTime())
            ? null
            : date;
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime())
        ? null
        : date;
}

function getDateValue(job, type = "created") {
    let value;

    if (type === "updated") {
        const history = Array.isArray(job.statusHistory)
            ? job.statusHistory
            : [];

        const lastHistory = history.length
            ? history[history.length - 1]
            : null;

        value =
            lastHistory?.updatedAt ||
            lastHistory?.createdAt ||
            job.completedAt ||
            job.finishedAt ||
            job.deliveredAt ||
            job.updatedAt ||
            job.lastUpdated ||
            job.statusUpdatedAt ||
            job.updatedDate ||
            job.lastUpdate ||
            job.createdAt ||
            job.date;
    } else {
        value =
            job.createdAt ||
            job.requestDate ||
            job.repairDate ||
            job.date ||
            job.createdDate;
    }

    const date = parseDate(value);

    return date ? date.getTime() : 0;
}

function formatDate(value) {
    const date = value instanceof Date
        ? value
        : parseDate(value);

    if (!date) return "-";

    return date.toLocaleDateString("th-TH", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

function formatDateTime(value) {
    const date = value instanceof Date
        ? value
        : parseDate(value);

    if (!date) return "-";

    return date.toLocaleString("th-TH", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    }) + " น.";
}

function getJobDateText(job) {
    const timestamp = getDateValue(job, "created");

    return timestamp
        ? formatDate(new Date(timestamp))
        : "-";
}

function getLastUpdateText(job) {
    const timestamp = getDateValue(job, "updated");

    return timestamp
        ? formatDateTime(new Date(timestamp))
        : "-";
}

function getLocalDateString(timestamp) {
    const date = new Date(timestamp);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

// =============================================
// STATISTICS
// =============================================

function updateStatistics() {
    const completed = historyJobs.filter(job =>
        getJobStatus(job) === "ซ่อมเสร็จ"
    ).length;

    const delivered = historyJobs.filter(job =>
        getJobStatus(job) === "ส่งมอบแล้ว"
    ).length;

    const rejected = historyJobs.filter(job =>
        ["ไม่รับซ่อม", "ยกเลิก"].includes(getJobStatus(job))
    ).length;

    setText("totalHistory", historyJobs.length);
    setText("completedHistory", completed);
    setText("deliveredHistory", delivered);
    setText("rejectedHistory", rejected);
}

// =============================================
// SIDEBAR JOB COUNT
// =============================================

function updateSidebarJobCount() {
    const activeJobs = myJobs.filter(job =>
        !isHistoryStatus(job)
    );

    setText("sidebarJobCount", activeJobs.length);
}

// =============================================
// FILTERS
// =============================================

function setupFilters() {
    document.getElementById("searchInput")
        ?.addEventListener("input", applyFilters);

    document.getElementById("statusFilter")
        ?.addEventListener("change", applyFilters);

    document.getElementById("dateFilter")
        ?.addEventListener("change", applyFilters);

    document.getElementById("resetFilter")
        ?.addEventListener("click", resetFilters);
}

function resetFilters() {
    setValue("searchInput", "");
    setValue("statusFilter", "");
    setValue("dateFilter", "");

    applyFilters();
}

function applyFilters() {
    const keyword = (
        document.getElementById("searchInput")?.value || ""
    ).trim().toLowerCase();

    const selectedStatus =
        document.getElementById("statusFilter")?.value || "";

    const selectedDate =
        document.getElementById("dateFilter")?.value || "";

    filteredJobs = historyJobs.filter(job => {
        const searchText = [
            getJobNumber(job),
            getDevice(job),
            getReporter(job),
            getProblem(job),
            job.studentId,
            job.department,
            job.assetNumber
        ].join(" ").toLowerCase();

        const matchKeyword =
            !keyword || searchText.includes(keyword);

        const matchStatus =
            !selectedStatus ||
            getJobStatus(job) === normalizeStatus(selectedStatus);

        const createdTimestamp = getDateValue(job, "created");

        const jobDate = createdTimestamp
            ? getLocalDateString(createdTimestamp)
            : "";

        const matchDate =
            !selectedDate || jobDate === selectedDate;

        return matchKeyword && matchStatus && matchDate;
    });

    currentPage = 1;
    renderTable();
}

// =============================================
// RENDER TABLE
// =============================================

function renderTable() {
    const tbody = document.getElementById("historyTableBody");

    if (!tbody) return;

    const totalPages = Math.max(
        1,
        Math.ceil(filteredJobs.length / ITEMS_PER_PAGE)
    );

    currentPage = Math.min(currentPage, totalPages);

    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;

    const pageJobs = filteredJobs.slice(
        startIndex,
        startIndex + ITEMS_PER_PAGE
    );

    if (pageJobs.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="empty-cell">
                    <i class="fa-regular fa-folder-open"></i>
                    <br>
                    ไม่พบประวัติการซ่อม
                </td>
            </tr>
        `;
    } else {
        tbody.innerHTML = pageJobs.map((job, index) => {
            const status = getJobStatus(job);

            return `
                <tr>
                    <td>${startIndex + index + 1}</td>

                    <td>
                        <span class="job-id">
                            ${escapeHTML(getJobNumber(job))}
                        </span>
                    </td>

                    <td>
                        <span class="device-title">
                            ${escapeHTML(getDevice(job))}
                        </span>
                    </td>

                    <td>${escapeHTML(getReporter(job))}</td>

                    <td>${escapeHTML(getJobDateText(job))}</td>

                    <td>${escapeHTML(getLastUpdateText(job))}</td>

                    <td>
                        <span class="status ${getStatusClass(status)}">
                            ${escapeHTML(status)}
                        </span>
                    </td>

                    <td>
                        <button
                            type="button"
                            class="history-detail-btn"
                            data-job-id="${escapeHTML(getJobId(job))}">
                            <i class="fa-solid fa-eye"></i>
                            ดูรายละเอียด
                        </button>
                    </td>
                </tr>
            `;
        }).join("");
    }

    updatePagination(totalPages);
    updateRecordCount();
}

// =============================================
// STATUS CLASS
// =============================================

function getStatusClass(status) {
    const classes = {
        "ซ่อมเสร็จ": "completed",
        "ส่งมอบแล้ว": "delivered",
        "ไม่รับซ่อม": "rejected",
        "ยกเลิก": "rejected",
        "ชำระเงินแล้ว": "paid"
    };

    return classes[status] || "";
}

// =============================================
// PAGINATION
// =============================================

function updatePagination(totalPages) {
    const pagination = document.getElementById("pagination");

    if (!pagination) return;

    if (filteredJobs.length === 0) {
        pagination.innerHTML = "";
        return;
    }

    let html = `
        <button
            type="button"
            class="page-btn"
            data-page="${currentPage - 1}"
            ${currentPage === 1 ? "disabled" : ""}>
            <i class="fa-solid fa-chevron-left"></i>
        </button>
    `;

    for (let page = 1; page <= totalPages; page++) {
        html += `
            <button
                type="button"
                class="page-btn ${page === currentPage ? "active" : ""}"
                data-page="${page}">
                ${page}
            </button>
        `;
    }

    html += `
        <button
            type="button"
            class="page-btn"
            data-page="${currentPage + 1}"
            ${currentPage === totalPages ? "disabled" : ""}>
            <i class="fa-solid fa-chevron-right"></i>
        </button>
    `;

    pagination.innerHTML = html;

    pagination.querySelectorAll("[data-page]").forEach(button => {
        button.addEventListener("click", () => {
            const page = Number(button.dataset.page);

            if (page < 1 || page > totalPages) return;

            currentPage = page;
            renderTable();
        });
    });
}

// =============================================
// RECORD COUNT
// =============================================

function updateRecordCount() {
    setText("recordCount", filteredJobs.length);

    const start = filteredJobs.length
        ? (currentPage - 1) * ITEMS_PER_PAGE + 1
        : 0;

    const end = Math.min(
        currentPage * ITEMS_PER_PAGE,
        filteredJobs.length
    );

    setText(
        "paginationInfo",
        `แสดง ${start}-${end} จาก ${filteredJobs.length} รายการ`
    );
}

// =============================================
// WITHDRAWAL HELPERS
// ประวัติเบิกอะไหล่ของช่างแต่ละคน
// =============================================

function isWithdrawalByCurrentTechnician(item, job = null) {
    if (!item || typeof item !== "object") {
        return false;
    }

    const myId = getTechnicianId();
    const myUsername = getTechnicianUsername().toLowerCase();

    const technicianId = getFirstValue([
        item.technicianId,
        item.withdrawnById,
        item.staffTechnicianId,
        item.techId
    ]);

    const technicianUsername = getFirstValue([
        item.technicianUsername,
        item.withdrawnByUsername,
        item.techUsername,
        item.username
    ]).toLowerCase();

    // ถ้ารายการเบิกมี ID ต้องตรงกัน
    if (technicianId) {
        return Boolean(myId && technicianId === myId);
    }

    // ข้อมูลเก่าที่ไม่มี ID ใช้ Username
    if (technicianUsername) {
        return Boolean(
            !myId &&
            myUsername &&
            technicianUsername === myUsername
        );
    }

    // รายการเก่าที่ไม่มีข้อมูลผู้เบิก
    // อนุญาตเฉพาะงานที่กำลังเป็นงานของช่างคนนี้
    return Boolean(job && isCurrentlyAssignedToMe(job));
}

function getJobWithdrawals(job) {
    const withdrawals = readStorage(WITHDRAWAL_KEY, []);

    if (!Array.isArray(withdrawals)) {
        return [];
    }

    const actualRequestId = getFirstValue([
        job?.id,
        job?.requestId,
        job?.repairId,
        job?.jobId
    ]);

    const jobCode = getJobNumber(job);

    return withdrawals.filter(item => {
        const requestId = getFirstValue([
            item.repairRequestId,
            item.requestId,
            item.repairId
        ]);

        const withdrawalJobCode = getFirstValue([
            item.repairJobId,
            item.repairCode,
            item.jobNumber,
            item.ticketNumber
        ]);

        // ใช้ ID จริงก่อน
        const sameRequest = Boolean(
            actualRequestId &&
            requestId &&
            requestId === actualRequestId
        );

        // ใช้เลขงานสำรองเฉพาะรายการเบิกเก่าที่ไม่มี requestId
        const sameLegacyJob = Boolean(
            !requestId &&
            withdrawalJobCode &&
            withdrawalJobCode === jobCode
        );

        return (
            (sameRequest || sameLegacyJob) &&
            isWithdrawalByCurrentTechnician(item, job)
        );
    });
}

function getEmbeddedParts(job) {
    const parts = [
        ...(Array.isArray(job.partsUsed) ? job.partsUsed : []),
        ...(Array.isArray(job.partsHistory) ? job.partsHistory : [])
    ];

    return parts.filter(part => {
        const identity = getIdentity(part);

        // ถ้ามีข้อมูลช่าง ให้ตรวจสอบเจ้าของรายการ
        if (identity.id || identity.username) {
            return matchesTechnicianIdentity(part);
        }

        // ข้อมูลเก่าที่ไม่มีข้อมูลผู้เบิก
        return isCurrentlyAssignedToMe(job);
    });
}

function getUniqueWithdrawals(job) {
    const externalParts = getJobWithdrawals(job);
    const embeddedParts = getEmbeddedParts(job);

    const allParts = [...externalParts, ...embeddedParts];

    const uniqueParts = [];
    const seenParts = new Set();

    allParts.forEach(part => {
        const key = [
            part.id || "",
            part.withdrawalId || "",
            part.partId || "",
            part.partCode || "",
            part.partName || part.name || "",
            part.createdAt || part.withdrawnAt || "",
            part.quantity ?? ""
        ].join("|");

        if (!seenParts.has(key)) {
            seenParts.add(key);
            uniqueParts.push(part);
        }
    });

    return uniqueParts;
}

// =============================================
// DETAIL BUTTON
// =============================================

function setupTableActions() {
    const tbody = document.getElementById("historyTableBody");

    tbody?.addEventListener("click", event => {
        const button = event.target.closest(".history-detail-btn");

        if (!button) return;

        const jobId = button.dataset.jobId;

        const job = filteredJobs.find(item =>
            getJobId(item) === jobId
        );

        if (job && isMyJob(job) && isHistoryStatus(job)) {
            showJobDetail(job);
        }
    });
}

// =============================================
// SHOW DETAIL MODAL
// =============================================

function showJobDetail(job) {
    const modal = document.getElementById("detailModal");
    const content = document.getElementById("modalContent");

    if (!modal || !content || !isMyJob(job)) return;

    const status = getJobStatus(job);
    const technicianName = getJobTechnicianName(job);

    const statusHistory = Array.isArray(job.statusHistory)
        ? job.statusHistory
        : [];

    const historyHTML = statusHistory.length
        ? statusHistory.map(item => `
            <div class="history-detail-item full">
                <span>
                    ${escapeHTML(item.previousStatus || "เริ่มต้น")}
                    → ${escapeHTML(
                        item.status ||
                        item.currentStatus ||
                        item.newStatus ||
                        "-"
                    )}
                </span>

                <strong>
                    ${escapeHTML(item.note || "ไม่มีหมายเหตุ")}
                </strong>

                <small>
                    ผู้ดำเนินการ:
                    ${escapeHTML(
                        item.updatedBy ||
                        item.technicianName ||
                        item.userName ||
                        "-"
                    )}

                    ${item.updatedByRole
                        ? `(${escapeHTML(item.updatedByRole)})`
                        : ""}

                    <br>
                    ${escapeHTML(formatDateTime(
                        item.updatedAt ||
                        item.createdAt
                    ))}
                </small>
            </div>
        `).join("")
        : `
            <div class="history-detail-item full">
                <span>ประวัติการเปลี่ยนสถานะ</span>
                <strong>ไม่มีข้อมูลประวัติการเปลี่ยนสถานะ</strong>
            </div>
        `;

    // รายการอะไหล่จากประวัติการเบิกและข้อมูลเดิม
    const uniqueParts = getUniqueWithdrawals(job);

    const partsHTML = uniqueParts.length
        ? uniqueParts.map(part => `
            <div class="history-detail-item">
                <span>
                    ${escapeHTML(
                        part.partName ||
                        part.name ||
                        part.itemName ||
                        "อะไหล่"
                    )}
                </span>

                <strong>
                    จำนวน ${escapeHTML(part.quantity ?? part.withdrawQuantity ?? 0)}
                    ${escapeHTML(part.unit || "ชิ้น")}
                </strong>

                ${part.createdAt || part.withdrawnAt
                    ? `<small>${escapeHTML(formatDateTime(
                        part.createdAt || part.withdrawnAt
                    ))}</small>`
                    : ""}
            </div>
        `).join("")
        : `
            <div class="history-detail-item full">
                <span>รายการอะไหล่</span>
                <strong>ไม่มีรายการเบิกอะไหล่</strong>
            </div>
        `;

    content.innerHTML = `
        <div class="history-detail-grid">

            <div class="history-detail-item">
                <span>เลขที่แจ้งซ่อม</span>
                <strong>${escapeHTML(getJobNumber(job))}</strong>
            </div>

            <div class="history-detail-item">
                <span>สถานะงาน</span>
                <strong>
                    <span class="status ${getStatusClass(status)}">
                        ${escapeHTML(status)}
                    </span>
                </strong>
            </div>

            <div class="history-detail-item">
                <span>อุปกรณ์</span>
                <strong>${escapeHTML(getDevice(job))}</strong>
            </div>

            <div class="history-detail-item">
                <span>ผู้แจ้งซ่อม</span>
                <strong>${escapeHTML(getReporter(job))}</strong>
            </div>

            <div class="history-detail-item">
                <span>ช่างผู้รับผิดชอบ</span>
                <strong>${escapeHTML(technicianName)}</strong>
            </div>

            <div class="history-detail-item">
                <span>วันที่แจ้งซ่อม</span>
                <strong>${escapeHTML(getJobDateText(job))}</strong>
            </div>

            <div class="history-detail-item full">
                <span>อัปเดตล่าสุด</span>
                <strong>${escapeHTML(getLastUpdateText(job))}</strong>
            </div>

            <div class="history-detail-item full">
                <span>อาการเสีย / ปัญหาที่แจ้ง</span>
                <strong>${escapeHTML(getProblem(job))}</strong>
            </div>

            <div class="history-detail-item full">
                <span>รายละเอียดการซ่อม</span>
                <strong>${escapeHTML(getRepairDetail(job))}</strong>
            </div>

            <div class="history-detail-item full">
                <span>รายการอะไหล่ที่เบิก</span>
                <div class="status-history-list">
                    ${partsHTML}
                </div>
            </div>

            <div class="history-detail-item full">
                <span>ประวัติการเปลี่ยนสถานะ</span>
                <div class="status-history-list">
                    ${historyHTML}
                </div>
            </div>

        </div>
    `;

    modal.classList.add("show");
}

// =============================================
// MODAL EVENTS
// =============================================

function setupModal() {
    const modal = document.getElementById("detailModal");

    function closeModal() {
        modal?.classList.remove("show");
    }

    document.getElementById("closeModal")
        ?.addEventListener("click", closeModal);

    document.getElementById("closeDetailBtn")
        ?.addEventListener("click", closeModal);

    modal?.addEventListener("click", event => {
        if (event.target === modal) {
            closeModal();
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeModal();
        }
    });
}

// =============================================
// STORAGE SYNC
// =============================================

window.addEventListener("storage", event => {
    if (
        event.key === STORAGE_KEY ||
        event.key === WITHDRAWAL_KEY
    ) {
        loadHistory();
    }

    if (event.key === TECHNICIAN_KEY) {
        currentTechnician = getCurrentTechnician();

        if (!currentTechnician) {
            alert("ไม่พบข้อมูลบัญชีช่าง");
            window.location.href = "login.html";
            return;
        }

        setupHeader();
        loadHistory();
    }

    if (event.key === SESSION_KEY) {
        currentUser = readStorage(SESSION_KEY, null);

        if (!currentUser || currentUser.role !== "technician") {
            window.location.href = "login.html";
            return;
        }

        currentTechnician = getCurrentTechnician();

        if (!currentTechnician) {
            window.location.href = "login.html";
            return;
        }

        setupHeader();
        loadHistory();
    }
});

// =============================================
// REFRESH WHEN RETURN TO PAGE
// =============================================

window.addEventListener("focus", () => {
    currentUser = readStorage(SESSION_KEY, null);

    if (!currentUser || currentUser.role !== "technician") {
        window.location.href = "login.html";
        return;
    }

    currentTechnician = getCurrentTechnician();

    if (!currentTechnician) {
        return;
    }

    setupHeader();
    loadHistory();
});

// =============================================
// REFRESH WHEN PAGE IS RESTORED
// =============================================

window.addEventListener("pageshow", () => {
    currentUser = readStorage(SESSION_KEY, null);

    if (!currentUser || currentUser.role !== "technician") {
        window.location.href = "login.html";
        return;
    }

    currentTechnician = getCurrentTechnician();

    if (currentTechnician) {
        setupHeader();
        loadHistory();
    }
});
