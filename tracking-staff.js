
const STORAGE_KEY = "repairRequests";
const SESSION_KEY = "repairUser";

const ITEMS_PER_PAGE = 8;

// =========================================
// สถานะงานซ่อม
// =========================================

const STATUS = {
    pending: [
        "รับเครื่องแล้ว",
        "กำลังตรวจสอบ",
        "รอตรวจสอบ",
        "แจ้งซ่อมใหม่",
        "รอดำเนินการ"
    ],

    working: [
        "รอลูกค้าอนุมัติ",
        "กำลังซ่อม",
        "รออะไหล่",
        "กำลังดำเนินการ"
    ],

    completed: [
        "ซ่อมเสร็จ",
        "ชำระเงินแล้ว",
        "ส่งมอบแล้ว"
    ]
};

// =========================================
// ตัวแปรระบบ
// =========================================

let allRequests = [];
let filteredRequests = [];
let currentPage = 1;

// =========================================
// ตรวจสอบผู้ใช้งาน
// =========================================

const currentUser = JSON.parse(
    localStorage.getItem(SESSION_KEY) || "null"
);

if (!currentUser) {
    window.location.href = "login.html";
} else if (
    currentUser.role &&
    currentUser.role !== "staff" &&
    currentUser.role !== "admin"
) {
    window.location.href = "login.html";
}

// =========================================
// ELEMENTS
// =========================================

const tableBody = document.getElementById("trackingTableBody");
const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");
const clearSearch = document.getElementById("clearSearch");

const detailModal = document.getElementById("detailModal");
const sidebar = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebarOverlay");

// ใช้ ID และ Class เดียวกับ Dashboard Staff
const requestCountBadge = document.getElementById("requestCount");

// =========================================
// ฟังก์ชันพื้นฐาน
// =========================================

function getValue(object, keys, fallback = "-") {
    for (const key of keys) {
        const value = object?.[key];

        if (
            value !== undefined &&
            value !== null &&
            String(value).trim() !== ""
        ) {
            return value;
        }
    }

    return fallback;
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

function normalizeStatus(status) {
    return String(status ?? "").trim();
}

function getJobId(item) {
    return getValue(item, [
        "jobId",
        "repairId",
        "requestId",
        "id",
        "code",
        "ticketId"
    ]);
}

function getReporter(item) {
    return getValue(item, [
        "reporterName",
        "fullname",
        "fullName",
        "userName",
        "username",
        "name",
        "customerName"
    ]);
}

function getReporterRole(item) {
    return getValue(item, [
        "reporterRole",
        "userRole",
        "role"
    ], "ผู้ใช้งาน");
}

function getDevice(item) {
    return getValue(item, [
        "deviceName",
        "equipmentName",
        "device",
        "equipment",
        "computerName",
        "type"
    ]);
}

function getProblem(item) {
    return getValue(item, [
        "problem",
        "problemDetail",
        "description",
        "issue",
        "detail",
        "repairDetail"
    ]);
}

function getTechnician(item) {
    return getValue(item, [
        "technicianName",
        "assignedTechnician",
        "technician",
        "repairman",
        "staffName"
    ], "ยังไม่ได้มอบหมาย");
}

function getDate(item) {
    return getValue(item, [
        "createdAt",
        "createdDate",
        "requestDate",
        "date"
    ]);
}

// อ่านสถานะจากทุกชื่อฟิลด์ที่ระบบอาจใช้
function getStatus(item) {
    return normalizeStatus(getValue(item, [
        "status",
        "repairStatus",
        "statusName",
        "workStatus"
    ], "รอตรวจสอบ"));
}

function getNote(item) {
    return getValue(item, [
        "repairResult",
        "result",
        "note",
        "remark",
        "technicianNote",
        "solution"
    ], "ไม่มีหมายเหตุ");
}

// =========================================
// จัดกลุ่มสถานะ
// =========================================

function getStatusGroup(status) {
    status = normalizeStatus(status);

    if (STATUS.pending.includes(status)) {
        return "pending";
    }

    if (STATUS.working.includes(status)) {
        return "working";
    }

    if (STATUS.completed.includes(status)) {
        return "completed";
    }

    return "other";
}

function getStatusClass(status) {
    const group = getStatusGroup(status);

    if (group === "pending") return "status-pending";
    if (group === "working") return "status-working";
    if (group === "completed") return "status-completed";

    return "status-other";
}

// =========================================
// แปลงวันที่
// =========================================

function formatDate(value) {
    if (!value || value === "-") return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleDateString("th-TH", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function formatDateTime(value) {
    if (!value || value === "-") return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleString("th-TH", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

// =========================================
// โหลดข้อมูลจาก LocalStorage
// =========================================

function loadRequests() {
    try {
        const savedData = JSON.parse(
            localStorage.getItem(STORAGE_KEY) || "[]"
        );

        allRequests = Array.isArray(savedData)
            ? savedData
            : [];

    } catch (error) {
        console.error("ไม่สามารถอ่านข้อมูลแจ้งซ่อมได้", error);
        allRequests = [];
    }

    updateSummary();
    updateRequestCount();
    applyFilters();
}

// =========================================
// นับคำขอแจ้งซ่อมใหม่บน Sidebar
// =========================================

function updateRequestCount() {
    const count = allRequests.filter(item => {
        return getStatusGroup(getStatus(item)) === "pending";
    }).length;

    if (requestCountBadge) {
        requestCountBadge.textContent = count;
        requestCountBadge.style.display =
            count > 0 ? "inline-block" : "none";
    }
}

// =========================================
// สรุปจำนวนงาน
// =========================================

function updateSummary() {
    let pending = 0;
    let working = 0;
    let completed = 0;

    allRequests.forEach(item => {
        const group = getStatusGroup(getStatus(item));

        if (group === "pending") pending++;
        else if (group === "working") working++;
        else if (group === "completed") completed++;
    });

    document.getElementById("totalJobs").textContent =
        allRequests.length;

    document.getElementById("pendingJobs").textContent =
        pending;

    document.getElementById("workingJobs").textContent =
        working;

    document.getElementById("completedJobs").textContent =
        completed;
}

// =========================================
// ค้นหาและกรองข้อมูล
// =========================================

function applyFilters() {
    const keyword = searchInput.value
        .trim()
        .toLowerCase();

    const selectedStatus = statusFilter.value;

    filteredRequests = allRequests.filter(item => {
        const searchable = [
            getJobId(item),
            getReporter(item),
            getDevice(item),
            getTechnician(item),
            getProblem(item),
            getStatus(item)
        ].join(" ").toLowerCase();

        const matchesKeyword =
            !keyword || searchable.includes(keyword);

        const matchesStatus =
            !selectedStatus ||
            getStatusGroup(getStatus(item)) === selectedStatus;

        return matchesKeyword && matchesStatus;
    });

    currentPage = 1;
    renderTable();
}

// =========================================
// แสดงข้อมูลในตาราง
// =========================================

function renderTable() {
    const total = filteredRequests.length;

    const totalPages = Math.max(
        1,
        Math.ceil(total / ITEMS_PER_PAGE)
    );

    if (currentPage > totalPages) {
        currentPage = totalPages;
    }

    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;

    const pageItems = filteredRequests.slice(
        startIndex,
        startIndex + ITEMS_PER_PAGE
    );

    document.getElementById("resultCount").textContent =
        `${total} รายการ`;

    document.getElementById("pageNumber").textContent =
        currentPage;

    document.getElementById("paginationInfo").textContent =
        total === 0
            ? "แสดง 0 รายการ"
            : `แสดง ${startIndex + 1}-${Math.min(
                startIndex + ITEMS_PER_PAGE,
                total
            )} จาก ${total} รายการ`;

    document.getElementById("prevPage").disabled =
        currentPage <= 1;

    document.getElementById("nextPage").disabled =
        currentPage >= totalPages;

    clearSearch.classList.toggle(
        "show",
        searchInput.value.length > 0
    );

    if (pageItems.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    <i class="fa-regular fa-folder-open"></i>
                    ไม่พบรายการงานซ่อมที่ค้นหา
                </td>
            </tr>
        `;
        return;
    }

    tableBody.innerHTML = pageItems.map(item => {
        const originalIndex = allRequests.indexOf(item);

        const jobId = getJobId(item);
        const reporter = getReporter(item);
        const reporterRole = getReporterRole(item);
        const device = getDevice(item);
        const technician = getTechnician(item);
        const status = getStatus(item);
        const date = getDate(item);

        const initial = reporter !== "-"
            ? reporter.charAt(0).toUpperCase()
            : "?";

        return `
            <tr>
                <td>
                    <span class="job-code">
                        ${escapeHTML(jobId)}
                    </span>
                </td>

                <td>${escapeHTML(formatDate(date))}</td>

                <td>
                    <div class="tracking-person">
                        <div class="person-avatar">
                            ${escapeHTML(initial)}
                        </div>
                        <div class="person-info">
                            <strong>${escapeHTML(reporter)}</strong>
                            <small>${escapeHTML(reporterRole)}</small>
                        </div>
                    </div>
                </td>

                <td>
                    <span class="device-name">
                        ${escapeHTML(device)}
                    </span>
                </td>

                <td>${escapeHTML(technician)}</td>

                <td>
                    <span class="status ${getStatusClass(status)}">
                        ${escapeHTML(status)}
                    </span>
                </td>

                <td>
                    <button
                        type="button"
                        class="view-detail"
                        data-index="${originalIndex}"
                    >
                        <i class="fa-regular fa-eye"></i>
                        ดูรายละเอียด
                    </button>
                </td>
            </tr>
        `;
    }).join("");
}

// =========================================
// รายละเอียดงานซ่อม
// =========================================

function openDetail(index) {
    const item = allRequests[index];

    if (!item) return;

    const status = getStatus(item);

    document.getElementById("detailJobId").textContent =
        getJobId(item);

    document.getElementById("detailReporter").textContent =
        `${getReporter(item)} (${getReporterRole(item)})`;

    document.getElementById("detailDate").textContent =
        formatDateTime(getDate(item));

    document.getElementById("detailDevice").textContent =
        getDevice(item);

    document.getElementById("detailTechnician").textContent =
        getTechnician(item);

    document.getElementById("detailProblem").textContent =
        getProblem(item);

    document.getElementById("detailNote").textContent =
        getNote(item);

    const statusElement = document.getElementById("detailStatus");

    statusElement.textContent = status;
    statusElement.className =
        `modal-status ${getStatusClass(status)}`;

    renderTimeline(item);

    // อะไหล่ที่ช่างเบิกใช้ในงานนี้ (วางก่อนส่วนไทม์ไลน์)
    if (window.FixItParts) {
        const tl = detailModal.querySelector(".timeline-section");
        if (tl && tl.parentElement) window.FixItParts.mountUsed(tl.parentElement, item, { price: true, who: true, before: tl });
    }

    detailModal.classList.add("show");
    document.body.style.overflow = "hidden";
}

// =========================================
// Timeline
// =========================================

function renderTimeline(item) {
    const timeline = document.getElementById("repairTimeline");

    let history = getValue(item, [
        "history",
        "timeline",
        "statusHistory",
        "logs",
        "activities"
    ], []);

    if (!Array.isArray(history)) {
        history = [];
    }

    if (history.length === 0) {
        const currentStatus = getStatus(item);

        const currentDate = getValue(item, [
            "updatedAt",
            "updatedDate",
            "lastUpdate",
            "createdAt",
            "createdDate",
            "requestDate",
            "date"
        ], "");

        timeline.innerHTML = `
            <div class="timeline-item">
                <div class="timeline-dot"></div>
                <div class="timeline-content">
                    <strong>${escapeHTML(currentStatus)}</strong>
                    <small>
                        ${escapeHTML(
                            currentDate
                                ? formatDateTime(currentDate)
                                : "สถานะปัจจุบัน"
                        )}
                    </small>
                </div>
            </div>
        `;

        return;
    }

    timeline.innerHTML = history.map(log => {
        const logStatus = getValue(log, [
            "status",
            "title",
            "action",
            "description",
            "message"
        ], "อัปเดตสถานะ");

        const logDate = getValue(log, [
            "date",
            "createdAt",
            "timestamp",
            "updatedAt",
            "time"
        ], "");

        return `
            <div class="timeline-item">
                <div class="timeline-dot"></div>
                <div class="timeline-content">
                    <strong>${escapeHTML(logStatus)}</strong>
                    <small>
                        ${escapeHTML(
                            logDate
                                ? formatDateTime(logDate)
                                : "ไม่ระบุวันที่"
                        )}
                    </small>
                </div>
            </div>
        `;
    }).join("");
}

// =========================================
// ปิด Modal
// =========================================

function closeDetail() {
    detailModal.classList.remove("show");
    document.body.style.overflow = "";
}

document.getElementById("closeModal").addEventListener(
    "click",
    closeDetail
);

document.getElementById("closeModalBottom").addEventListener(
    "click",
    closeDetail
);

detailModal.addEventListener("click", event => {
    if (event.target === detailModal) {
        closeDetail();
    }
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        closeDetail();
        closeSidebar();
    }
});

// =========================================
// ค้นหาและกรอง
// =========================================

searchInput.addEventListener("input", applyFilters);
statusFilter.addEventListener("change", applyFilters);

clearSearch.addEventListener("click", () => {
    searchInput.value = "";
    applyFilters();
});

document.getElementById("resetFilter").addEventListener(
    "click",
    () => {
        searchInput.value = "";
        statusFilter.value = "";
        applyFilters();
    }
);

// =========================================
// ปุ่มดูรายละเอียด
// =========================================

tableBody.addEventListener("click", event => {
    const button = event.target.closest(".view-detail");

    if (!button) return;

    openDetail(Number(button.dataset.index));
});

// =========================================
// Pagination
// =========================================

document.getElementById("prevPage").addEventListener(
    "click",
    () => {
        if (currentPage > 1) {
            currentPage--;
            renderTable();
        }
    }
);

document.getElementById("nextPage").addEventListener(
    "click",
    () => {
        const totalPages = Math.max(
            1,
            Math.ceil(filteredRequests.length / ITEMS_PER_PAGE)
        );

        if (currentPage < totalPages) {
            currentPage++;
            renderTable();
        }
    }
);

// =========================================
// วันที่บน Topbar
// =========================================

function showCurrentDate() {
    document.getElementById("currentDate").textContent =
        new Date().toLocaleDateString("th-TH", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
}

// =========================================
// ข้อมูลผู้ใช้งาน
// =========================================

function showUserInfo() {
    if (!currentUser) return;

    const name = getValue(currentUser, [
        "fullname",
        "fullName",
        "name",
        "username"
    ], "Staff");

    document.getElementById("staffName").textContent = name;

    document.getElementById("userAvatar").textContent =
        name.charAt(0).toUpperCase();
}

// =========================================
// Sidebar Mobile
// =========================================

function openSidebar() {
    sidebar.classList.add("open");
    sidebarOverlay.classList.add("show");
}

function closeSidebar() {
    sidebar.classList.remove("open");
    sidebarOverlay.classList.remove("show");
}

document.getElementById("menuToggle").addEventListener(
    "click",
    openSidebar
);

sidebarOverlay.addEventListener("click", closeSidebar);

// =========================================
// ออกจากระบบ
// =========================================

document.getElementById("logoutBtn").addEventListener(
    "click",
    event => {
        event.preventDefault();

        if (confirm("ต้องการออกจากระบบหรือไม่?")) {
            localStorage.removeItem(SESSION_KEY);
            window.location.href = "login.html";
        }
    }
);

// =========================================
// ข้อมูลส่วนตัว
// =========================================

document.getElementById("profileBtn").addEventListener(
    "click",
    event => {
        event.preventDefault();
        window.location.href = "profile-staff.html";
    }
);

// =========================================
// อัปเดตเมื่อ LocalStorage เปลี่ยน
// =========================================

window.addEventListener("storage", event => {
    if (event.key === STORAGE_KEY) {
        loadRequests();
    }
});

// =========================================
// เริ่มต้นระบบ
// =========================================

showCurrentDate();
showUserInfo();
loadRequests();
