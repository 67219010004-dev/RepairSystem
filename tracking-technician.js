
/* =====================================================
   TRACKING TECHNICIAN.JS
   ระบบอัปเดตสถานะงานซ่อมของช่าง | RepairSystem
   ใช้ข้อมูลกลาง repairRequests
   แยกงานตามบัญชีช่างแต่ละคน
===================================================== */

// =====================================
// CONFIG
// =====================================

const STORAGE_KEY = "repairRequests";
const SESSION_KEY = "repairUser";
const TECHNICIAN_KEY = "repairTechnicians";
const ITEMS_PER_PAGE = 8;

// =====================================
// GLOBAL VARIABLES
// =====================================

let currentUser = null;
let currentTechnician = null;

let allRequests = [];
let myJobs = [];
let filteredJobs = [];

let currentPage = 1;
let selectedJob = null;

// =====================================
// INITIALIZE
// =====================================

document.addEventListener("DOMContentLoaded", initializePage);

function initializePage() {
    currentUser = getCurrentUser();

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

    loadRequests();

    setupHeader();
    setupSidebar();
    setupModal();
    setupFilters();
    setupTableActions();

    renderStatistics();
    applyFilters();
}

// =====================================
// STORAGE HELPERS
// =====================================

function readStorage(key, fallback = []) {
    try {
        const raw = localStorage.getItem(key);

        if (raw === null) {
            return fallback;
        }

        const data = JSON.parse(raw);
        return data ?? fallback;

    } catch (error) {
        console.error("Storage error:", key, error);
        return fallback;
    }
}

function getCurrentUser() {
    return readStorage(SESSION_KEY, null);
}

function getFirstValue(values) {
    const found = values.find(value =>
        value !== null &&
        value !== undefined &&
        String(value).trim() !== ""
    );

    return found !== undefined
        ? String(found).trim()
        : "";
}

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value ?? "";
    }
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[char];
    });
}

// =====================================
// TECHNICIAN INFORMATION
// =====================================

function getUsername(user) {
    return getFirstValue([
        user?.username,
        user?.userName
    ]);
}

function getCurrentTechnician() {
    const technicians = readStorage(TECHNICIAN_KEY, []);
    return window.FixItResolveTechnician(currentUser, technicians);
}

function getTechnicianId() {
    return getFirstValue([
        currentTechnician?.technicianId,
        currentTechnician?.id,
        currentTechnician?.userId,
        currentTechnician?.accountId,
        currentUser?.technicianId
    ]);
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
    ]) || "ช่างซ่อม";
}

// =====================================
// ASSIGNMENT MATCHING
// ตรวจสอบว่าเป็นงานของช่างคนปัจจุบันหรือไม่
// =====================================

function isMyJob(job) {
    if (!job || typeof job !== "object") {
        return false;
    }

    const myId = getTechnicianId();
    const myUsername = getTechnicianUsername().toLowerCase();

    const idFields = [
        "technicianId",
        "assignedTechnicianId",
        "assignedToId",
        "techId"
    ];

    const usernameFields = [
        "technicianUsername",
        "assignedTechnicianUsername",
        "assignedToUsername",
        "techUsername"
    ];

    // ตรวจสอบ ID ช่าง
    for (const field of idFields) {
        const value = getFirstValue([job[field]]);

        if (myId && value === myId) {
            return true;
        }
    }

    // ตรวจสอบ Username ช่าง
    for (const field of usernameFields) {
        const value = getFirstValue([job[field]]).toLowerCase();

        if (myUsername && value === myUsername) {
            return true;
        }
    }

    // รองรับ assignedTo ที่เป็น Username
    if (typeof job.assignedTo === "string") {
        if (
            myUsername &&
            job.assignedTo.trim().toLowerCase() === myUsername
        ) {
            return true;
        }
    }

    // รองรับข้อมูลช่างที่เก็บเป็น Object
    const objectFields = [
        "technician",
        "assignedTechnician",
        "assignedTo",
        "repairTechnician"
    ];

    for (const field of objectFields) {
        const value = job[field];

        if (!value || typeof value !== "object") {
            continue;
        }

        const objectId = getFirstValue([
            value.technicianId,
            value.assignedTechnicianId,
            value.userId,
            value.accountId,
            value.id
        ]);

        const objectUsername = getFirstValue([
            value.username,
            value.userName
        ]).toLowerCase();

        if (myId && objectId === myId) {
            return true;
        }

        if (myUsername && objectUsername === myUsername) {
            return true;
        }
    }

    return false;
}

// =====================================
// LOAD REQUESTS
// =====================================

function loadRequests() {
    const data = readStorage(STORAGE_KEY, []);

    allRequests = Array.isArray(data) ? data : [];

    // แสดงเฉพาะงานที่มอบหมายให้ช่างคนนี้
    myJobs = allRequests.filter(isMyJob);

    filteredJobs = [...myJobs];
}

// =====================================
// STATUS HELPERS
// =====================================

function getJobStatus(job) {
    return (
        job?.status ||
        job?.repairStatus ||
        job?.currentStatus ||
        "รอดำเนินการ"
    );
}

function normalizeStatus(status) {
    return String(status || "").trim();
}

function isCompleted(job) {
    return [
        "ซ่อมเสร็จ",
        "ซ่อมเสร็จแล้ว",
        "ชำระเงินแล้ว",
        "ส่งมอบแล้ว",
        "เสร็จสิ้น",
        "เสร็จสิ้นแล้ว",
        "completed"
    ].includes(normalizeStatus(getJobStatus(job)));
}

function isRejected(job) {
    return [
        "ไม่รับซ่อม",
        "ยกเลิก",
        "ยกเลิกงาน",
        "rejected",
        "cancelled"
    ].includes(normalizeStatus(getJobStatus(job)));
}

// =====================================
// HEADER
// =====================================

function setupHeader() {
    const name = getTechnicianName();

    setText("staffName", name);
    setText("userAvatar", name.charAt(0).toUpperCase());

    const currentDate = document.getElementById("currentDate");

    if (currentDate) {
        currentDate.textContent = new Date().toLocaleDateString(
            "th-TH",
            {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric"
            }
        );
    }
}

// =====================================
// SIDEBAR
// =====================================

function setupSidebar() {
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("sidebarOverlay");
    const menuToggle = document.getElementById("menuToggle");
    const logoutBtn = document.getElementById("logoutBtn");

    menuToggle?.addEventListener("click", () => {
        sidebar?.classList.toggle("open");
        overlay?.classList.toggle("show");
    });

    overlay?.addEventListener("click", closeSidebar);

    logoutBtn?.addEventListener("click", event => {
        event.preventDefault();

        if (confirm("คุณต้องการออกจากระบบหรือไม่?")) {
            localStorage.removeItem(SESSION_KEY);
            window.location.href = "login.html";
        }
    });
}

function closeSidebar() {
    document.getElementById("sidebar")?.classList.remove("open");
    document.getElementById("sidebarOverlay")?.classList.remove("show");
}

// =====================================
// STATISTICS
// =====================================

function renderStatistics() {
    const total = myJobs.length;

    const inProgress = myJobs.filter(job => {
        return [
            "กำลังตรวจสอบ",
            "กำลังซ่อม"
        ].includes(normalizeStatus(getJobStatus(job)));
    }).length;

    const pending = myJobs.filter(job => {
        return [
            "รับเครื่องแล้ว",
            "รอดำเนินการ",
            "รอตรวจสอบ",
            "แจ้งซ่อมใหม่",
            "รอลูกค้าอนุมัติ",
            "รออะไหล่"
        ].includes(normalizeStatus(getJobStatus(job)));
    }).length;

    const completed = myJobs.filter(isCompleted).length;

    setText("totalJobs", total);
    setText("inProgressJobs", inProgress);
    setText("pendingJobs", pending);
    setText("completedJobs", completed);
    setText("sidebarJobCount", total);
}

// =====================================
// JOB INFORMATION
// =====================================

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

// ใช้ ID จริงของรายการก่อน เพื่อป้องกันการแก้ไขผิดงาน
function getJobId(job) {
    return getFirstValue([
        job?.id,
        job?.repairId,
        job?.requestId,
        job?.jobId,
        job?.ticketNumber,
        job?.repairCode,
        job?.jobNumber
    ]);
}

function getReporter(job) {
    const reporter = job?.reporter;

    if (reporter && typeof reporter === "object") {
        return String(
            job?.reporterName ||
            reporter.fullname ||
            reporter.fullName ||
            reporter.name ||
            "-"
        );
    }

    return String(
        job?.reporterName ||
        reporter ||
        job?.userName ||
        job?.customerName ||
        job?.fullname ||
        job?.fullName ||
        job?.username ||
        "-"
    );
}

function getDevice(job) {
    return String(
        job?.deviceName ||
        job?.deviceType ||
        job?.equipmentName ||
        job?.computerName ||
        job?.device ||
        job?.equipment ||
        "-"
    );
}

function getProblem(job) {
    return String(
        job?.problemDetail ||
        job?.problem ||
        job?.problemTitle ||
        job?.description ||
        job?.repairDetail ||
        ""
    );
}

function getRequestDate(job) {
    return (
        job?.createdAt ||
        job?.requestDate ||
        job?.date ||
        job?.createdDate ||
        "-"
    );
}

// =====================================
// DATE FORMAT
// =====================================

function parseDate(value) {
    if (!value || value === "-") {
        return null;
    }

    const text = String(value).trim();

    // ISO Date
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

function formatDate(value) {
    const date = parseDate(value);

    if (!date) {
        return "-";
    }

    return date.toLocaleDateString("th-TH", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    });
}

function getUpdateDate(job) {
    const history = Array.isArray(job.statusHistory)
        ? job.statusHistory
        : [];

    const lastHistory = history.length
        ? history[history.length - 1]
        : null;

    const value =
        lastHistory?.updatedAt ||
        job.updatedAt ||
        job.lastUpdated ||
        job.statusUpdatedAt ||
        job.updatedDate ||
        job.lastUpdate;

    const date = parseDate(value);

    if (!date) {
        return "-";
    }

    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear() + 543;

    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");

    return `${day}/${month}/${year} ${hours}:${minutes} น.`;
}

// =====================================
// STATUS BADGE
// =====================================

function getStatusClass(status) {
    const classes = {
        "รับเครื่องแล้ว": "received",
        "รอดำเนินการ": "pending",
        "รอตรวจสอบ": "pending",
        "แจ้งซ่อมใหม่": "pending",
        "กำลังตรวจสอบ": "checking",
        "รอลูกค้าอนุมัติ": "waiting",
        "กำลังซ่อม": "repairing",
        "รออะไหล่": "waiting",
        "ซ่อมเสร็จ": "completed",
        "ซ่อมเสร็จแล้ว": "completed",
        "ชำระเงินแล้ว": "completed",
        "ส่งมอบแล้ว": "completed",
        "ไม่รับซ่อม": "rejected",
        "ยกเลิก": "rejected"
    };

    return classes[status] || "pending";
}

// =====================================
// FILTERS
// =====================================

function setupFilters() {
    document.getElementById("searchInput")
        ?.addEventListener("input", applyFilters);

    document.getElementById("statusFilter")
        ?.addEventListener("change", applyFilters);
}

function applyFilters() {
    const keyword = (
        document.getElementById("searchInput")?.value || ""
    ).trim().toLowerCase();

    const selectedStatus =
        document.getElementById("statusFilter")?.value || "";

    filteredJobs = myJobs.filter(job => {
        const searchText = [
            getJobNumber(job),
            getReporter(job),
            getDevice(job),
            getProblem(job),
            job.studentId,
            job.department,
            job.assetNumber
        ].join(" ").toLowerCase();

        const matchesSearch =
            !keyword || searchText.includes(keyword);

        const matchesStatus =
            !selectedStatus ||
            normalizeStatus(getJobStatus(job)) === selectedStatus;

        return matchesSearch && matchesStatus;
    });

    currentPage = 1;
    renderTable();
}

// =====================================
// RENDER TABLE
// =====================================

function renderTable() {
    const tbody = document.getElementById("jobsTableBody");

    if (!tbody) {
        return;
    }

    setText("tableJobCount", `${filteredJobs.length} รายการ`);

    if (filteredJobs.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-row">
                    <div style="padding:35px 10px;text-align:center;">
                        <i class="fa-solid fa-folder-open"
                           style="font-size:35px;opacity:.4;margin-bottom:12px;">
                        </i>
                        <p>ไม่พบรายการงานซ่อม</p>
                    </div>
                </td>
            </tr>
        `;

        renderPagination();
        return;
    }

    const totalPages = Math.ceil(
        filteredJobs.length / ITEMS_PER_PAGE
    );

    currentPage = Math.min(currentPage, totalPages);

    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;

    const pageJobs = filteredJobs.slice(
        startIndex,
        startIndex + ITEMS_PER_PAGE
    );

    tbody.innerHTML = pageJobs.map(job => {
        const jobNumber = getJobNumber(job);
        const status = normalizeStatus(getJobStatus(job));
        const jobId = getJobId(job);

        return `
            <tr>
                <td>
                    <strong>${escapeHTML(jobNumber)}</strong>
                </td>

                <td>${escapeHTML(getReporter(job))}</td>

                <td>${escapeHTML(getDevice(job))}</td>

                <td>${escapeHTML(formatDate(getRequestDate(job)))}</td>

                <td>
                    <span class="status-badge ${getStatusClass(status)}">
                        ${escapeHTML(status)}
                    </span>
                </td>

                <td>
                    <span class="update-date">
                        ${escapeHTML(getUpdateDate(job))}
                    </span>
                </td>

                <td>
                    <button
                        type="button"
                        class="btn-update"
                        data-job-id="${escapeHTML(jobId)}"
                        ${isRejected(job) ? "disabled" : ""}
                    >
                        <i class="fa-solid fa-pen-to-square"></i>
                        อัปเดตสถานะ
                    </button>
                </td>
            </tr>
        `;
    }).join("");

    renderPagination();
}

// =====================================
// PAGINATION
// =====================================

function renderPagination() {
    const pagination = document.getElementById("pagination");

    if (!pagination) {
        return;
    }

    const totalPages = Math.ceil(
        filteredJobs.length / ITEMS_PER_PAGE
    );

    if (totalPages <= 1) {
        pagination.innerHTML = "";
        return;
    }

    let html = `
        <button class="page-btn"
                data-page="${currentPage - 1}"
                ${currentPage === 1 ? "disabled" : ""}>
            <i class="fa-solid fa-chevron-left"></i>
        </button>
    `;

    for (let page = 1; page <= totalPages; page++) {
        html += `
            <button class="page-btn ${page === currentPage ? "active" : ""}"
                    data-page="${page}">
                ${page}
            </button>
        `;
    }

    html += `
        <button class="page-btn"
                data-page="${currentPage + 1}"
                ${currentPage === totalPages ? "disabled" : ""}>
            <i class="fa-solid fa-chevron-right"></i>
        </button>
    `;

    pagination.innerHTML = html;

    pagination.querySelectorAll("[data-page]").forEach(button => {
        button.addEventListener("click", () => {
            const page = Number(button.dataset.page);

            if (page < 1 || page > totalPages) {
                return;
            }

            currentPage = page;
            renderTable();
        });
    });
}

// =====================================
// TABLE ACTIONS
// =====================================

function setupTableActions() {
    const tbody = document.getElementById("jobsTableBody");

    if (!tbody) {
        return;
    }

    tbody.addEventListener("click", event => {
        const button = event.target.closest(".btn-update");

        if (!button || button.disabled) {
            return;
        }

        const jobId = button.dataset.jobId;

        const job = myJobs.find(item =>
            getJobId(item) === jobId
        );

        if (!job) {
            alert("ไม่พบข้อมูลงานซ่อม");
            return;
        }

        openStatusModal(job);
    });
}

// =====================================
// MODAL
// =====================================

function setupModal() {
    document.getElementById("closeModal")
        ?.addEventListener("click", closeStatusModal);

    document.getElementById("cancelUpdate")
        ?.addEventListener("click", closeStatusModal);

    document.getElementById("saveStatus")
        ?.addEventListener("click", saveStatus);

    document.getElementById("statusModal")
        ?.addEventListener("click", event => {
            if (event.target.id === "statusModal") {
                closeStatusModal();
            }
        });
}

function openStatusModal(job) {
    selectedJob = job;

    setText("modalJobNumber", getJobNumber(job));
    setText("modalDeviceName", getDevice(job));
    setText("currentStatus", getJobStatus(job));

    const newStatus = document.getElementById("newStatus");
    const statusNote = document.getElementById("statusNote");

    if (newStatus) {
        newStatus.value = getJobStatus(job);
    }

    if (statusNote) {
        statusNote.value = "";
    }

    const modal = document.getElementById("statusModal");

    if (modal) {
        modal.style.display = "flex";
        modal.classList.add("active");
    }
}

function closeStatusModal() {
    const modal = document.getElementById("statusModal");

    if (modal) {
        modal.classList.remove("active");
        modal.style.display = "none";
    }

    selectedJob = null;
}

// =====================================
// SAVE STATUS
// บันทึกลง repairRequests กลาง
// =====================================

function saveStatus() {
    if (!selectedJob) {
        alert("ไม่พบข้อมูลงานซ่อม");
        return;
    }

    const newStatus =
        document.getElementById("newStatus")?.value?.trim() || "";

    const note =
        document.getElementById("statusNote")?.value?.trim() || "";

    if (!newStatus) {
        alert("กรุณาเลือกสถานะใหม่");
        return;
    }

    const selectedId = getJobId(selectedJob);

    if (!selectedId) {
        alert("ไม่พบรหัสงานซ่อม");
        return;
    }

    // โหลดข้อมูลล่าสุดก่อนบันทึก
    const latestRequests = readStorage(STORAGE_KEY, []);

    if (!Array.isArray(latestRequests)) {
        alert("ไม่สามารถอ่านข้อมูลงานซ่อมได้");
        return;
    }

    // ค้นหางานด้วย ID จริง และตรวจสอบเจ้าของงาน
    const requestIndex = latestRequests.findIndex(job =>
        getJobId(job) === selectedId && isMyJob(job)
    );

    if (requestIndex === -1) {
        alert("ไม่พบงานนี้ หรือคุณไม่ได้รับมอบหมายงานนี้แล้ว");

        closeStatusModal();
        loadRequests();
        renderStatistics();
        applyFilters();
        return;
    }

    const job = latestRequests[requestIndex];
    const oldStatus = getJobStatus(job);

    if (isRejected(job)) {
        alert("งานนี้ถูกปิดหรือยกเลิกแล้ว ไม่สามารถอัปเดตได้");

        closeStatusModal();
        loadRequests();
        renderStatistics();
        applyFilters();
        return;
    }

    if (newStatus === oldStatus && !note) {
        alert("กรุณาเปลี่ยนสถานะหรือกรอกหมายเหตุ");
        return;
    }

    const now = new Date().toISOString();

    // =================================
    // UPDATE MAIN STATUS
    // =================================

    job.status = newStatus;
    job.repairStatus = newStatus;
    job.currentStatus = newStatus;

    job.updatedAt = now;
    job.lastUpdated = now;
    job.statusUpdatedAt = now;
    job.updatedDate = now;

    // =================================
    // UPDATE NOTE
    // =================================

    job.statusNote = note;
    job.latestNote = note;

    // =================================
    // UPDATE STATUS HISTORY
    // =================================

    if (!Array.isArray(job.statusHistory)) {
        job.statusHistory = [];
    }

    job.statusHistory.push({
        status: newStatus,
        previousStatus: oldStatus,
        note: note,

        updatedBy: getTechnicianName(),
        updatedById: getTechnicianId(),
        updatedByUsername: getTechnicianUsername(),
        updatedByRole: "technician",

        updatedAt: now
    });

    // =================================
    // SAVE TO LOCAL STORAGE
    // =================================

    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(latestRequests)
        );

    } catch (error) {
        console.error("Save status error:", error);
        alert("ไม่สามารถบันทึกข้อมูลได้");
        return;
    }

    // =================================
    // REFRESH PAGE DATA
    // =================================

    closeStatusModal();

    loadRequests();
    renderStatistics();
    applyFilters();

    alert("อัปเดตสถานะงานซ่อมเรียบร้อยแล้ว");
}

// =====================================
// STORAGE SYNC
// =====================================

window.addEventListener("storage", event => {

    if (event.key === STORAGE_KEY) {
        loadRequests();
        renderStatistics();
        applyFilters();
    }

    if (event.key === TECHNICIAN_KEY) {
        currentTechnician = getCurrentTechnician();

        if (!currentTechnician) {
            alert("ไม่พบข้อมูลบัญชีช่าง");
            window.location.href = "login.html";
            return;
        }

        setupHeader();
        loadRequests();
        renderStatistics();
        applyFilters();
    }

    if (event.key === SESSION_KEY) {
        currentUser = getCurrentUser();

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
        loadRequests();
        renderStatistics();
        applyFilters();
    }
});

// =====================================
// REFRESH WHEN RETURN TO PAGE
// =====================================

window.addEventListener("focus", () => {
    if (!currentUser) {
        return;
    }

    currentUser = getCurrentUser();

    if (!currentUser || currentUser.role !== "technician") {
        window.location.href = "login.html";
        return;
    }

    currentTechnician = getCurrentTechnician();

    if (!currentTechnician) {
        return;
    }

    loadRequests();
    renderStatistics();
    applyFilters();
});

window.addEventListener("pageshow", () => {
    if (!currentUser) {
        return;
    }

    loadRequests();
    renderStatistics();
    applyFilters();
});
