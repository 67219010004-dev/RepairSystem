
/* =====================================================
   JOBS TECHNICIAN.JS
   หน้างานซ่อมที่ได้รับมอบหมาย | RepairSystem
   เชื่อมข้อมูลกลาง repairRequests
   แยกงานตามบัญชีช่างแต่ละคน
===================================================== */

// =====================================
// CONFIG
// =====================================

const STORAGE_KEY = "repairRequests";
const SESSION_KEY = "repairUser";
const TECHNICIAN_KEY = "repairTechnicians";

const ITEMS_PER_PAGE = 8;

let currentUser = null;
let currentTechnician = null;

let allJobs = [];
let filteredJobs = [];

let currentPage = 1;
let currentFilter = "all";


// =====================================
// INITIALIZE
// =====================================

document.addEventListener("DOMContentLoaded", () => {
    if (!checkLogin()) return;

    setupProfile();
    setupFilters();
    setupRefresh();
    setupMobileSidebar();
    setupLogout();

    loadJobs();
});


// =====================================
// STORAGE
// =====================================

function readStorage(key, fallback = []) {
    try {
        const raw = localStorage.getItem(key);

        if (raw === null) return fallback;

        const data = JSON.parse(raw);

        return data !== null ? data : fallback;
    } catch (error) {
        console.error(`อ่านข้อมูล ${key} ไม่สำเร็จ`, error);
        return fallback;
    }
}

function saveStorage(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
}


// =====================================
// BASIC HELPERS
// =====================================

function firstValue(...values) {
    for (const value of values) {
        if (
            value !== null &&
            value !== undefined &&
            typeof value !== "object" &&
            String(value).trim() !== ""
        ) {
            return String(value).trim();
        }
    }

    return "";
}

function getNonEmptyValues(values) {
    return values
        .filter(value =>
            value !== null &&
            value !== undefined &&
            typeof value !== "object" &&
            String(value).trim() !== ""
        )
        .map(value => String(value).trim());
}

function getLowerValues(values) {
    return getNonEmptyValues(values)
        .map(value => value.toLowerCase());
}

function unique(values) {
    return [...new Set(values)];
}

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value;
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
// USER / TECHNICIAN IDENTITY
// =====================================

function getUserIds(user) {
    return getNonEmptyValues([
        user?.technicianId,
        user?.assignedTechnicianId,
        user?.techId,
        user?.id,
        user?.userId
    ]);
}

function getUserUsernames(user) {
    return getLowerValues([
        user?.username,
        user?.technicianUsername,
        user?.techUsername
    ]);
}

function getTechnicianIds(technician) {
    return getNonEmptyValues([
        technician?.technicianId,
        technician?.assignedTechnicianId,
        technician?.techId,
        technician?.id,
        technician?.userId
    ]);
}

function getTechnicianUsernames(technician) {
    return getLowerValues([
        technician?.username,
        technician?.technicianUsername,
        technician?.techUsername
    ]);
}

function getMyIdentity() {
    const technicianIds = getTechnicianIds(currentTechnician);
    const userIds = getUserIds(currentUser);

    // ใช้ ID จากข้อมูลช่างก่อน
    // หากไม่มีจึงใช้ ID จากบัญชีที่เข้าสู่ระบบ
    const ids = technicianIds.length
        ? technicianIds
        : userIds;

    const usernames = unique([
        ...getUserUsernames(currentUser),
        ...getTechnicianUsernames(currentTechnician)
    ]);

    return {
        ids: unique(ids),
        usernames
    };
}


// =====================================
// FIND CURRENT TECHNICIAN
// =====================================

function findCurrentTechnician() {
    const technicians = readStorage(TECHNICIAN_KEY, []);
    return window.FixItResolveTechnician(currentUser, technicians);
}


// =====================================
// LOGIN CHECK
// =====================================

function checkLogin() {
    currentUser = readStorage(SESSION_KEY, null);

    const role = String(currentUser?.role || "")
        .trim()
        .toLowerCase();

    if (
        !currentUser ||
        !["technician", "tech"].includes(role)
    ) {
        alert("กรุณาเข้าสู่ระบบด้วยบัญชีช่างเทคนิค");
        window.location.href = "login.html";
        return false;
    }

    currentTechnician = findCurrentTechnician();

    if (!currentTechnician) {
        console.warn(
            "ไม่พบข้อมูลช่างใน repairTechnicians",
            currentUser
        );

        alert("ไม่พบข้อมูลบัญชีช่าง กรุณาตรวจสอบข้อมูลผู้ใช้งาน");
        window.location.href = "login.html";
        return false;
    }

    return true;
}


// =====================================
// ASSIGNMENT HELPERS
// =====================================

function getAssignmentObjects(job) {
    return [
        job?.technician,
        job?.assignedTechnician,
        job?.assignedTo,
        job?.repairTechnician
    ].filter(value =>
        value &&
        typeof value === "object" &&
        !Array.isArray(value)
    );
}

function getAssignedIdentity(job) {
    const objects = getAssignmentObjects(job);

    const assignedIds = getNonEmptyValues([
        job?.technicianId,
        job?.assignedTechnicianId,
        job?.assignedToId,
        job?.techId,

        ...objects.flatMap(item => [
            item.technicianId,
            item.assignedTechnicianId,
            item.techId,
            item.id,
            item.userId
        ])
    ]);

    const assignedUsernames = getLowerValues([
        job?.technicianUsername,
        job?.assignedTechnicianUsername,
        job?.assignedToUsername,
        job?.techUsername,

        // requests-staff.js บันทึก assignedTo เป็น username
        typeof job?.assignedTo === "string"
            ? job.assignedTo
            : "",

        ...objects.flatMap(item => [
            item.username,
            item.technicianUsername,
            item.techUsername
        ])
    ]);

    return {
        ids: unique(assignedIds),
        usernames: unique(assignedUsernames)
    };
}


// =====================================
// CHECK JOB OWNERSHIP
// ต้องเป็นงานที่มอบหมายให้ช่างคนปัจจุบันเท่านั้น
// ไม่ใช้ชื่อช่างในการจับคู่
// =====================================

function isMyJob(job) {
    if (!job || !currentUser || !currentTechnician) {
        return false;
    }

    const myIdentity = getMyIdentity();
    const assignedIdentity = getAssignedIdentity(job);

    // ถ้างานมี ID ผู้รับมอบหมาย ต้องตรวจ ID ก่อน
    // ไม่ให้ Username ที่ตรงกัน override ID ที่ไม่ตรง
    if (assignedIdentity.ids.length > 0) {
        return myIdentity.ids.some(id =>
            assignedIdentity.ids.includes(id)
        );
    }

    // ใช้ Username เฉพาะกรณีที่ไม่มี ID ผู้รับมอบหมาย
    if (assignedIdentity.usernames.length > 0) {
        return myIdentity.usernames.some(username =>
            assignedIdentity.usernames.includes(username)
        );
    }

    return false;
}


// =====================================
// LOAD JOBS
// =====================================

function loadJobs() {
    const requests = readStorage(STORAGE_KEY, []);

    if (!Array.isArray(requests)) {
        allJobs = [];
    } else {
        allJobs = requests.filter(job => isMyJob(job));
    }

    updateStatistics();
    updateFilterCounts();
    applyFilters();
}


// =====================================
// JOB IDENTIFIERS
// =====================================

// รหัสสำหรับแสดงบนหน้ารายการ
function getJobCode(job) {
    return firstValue(
        job?.repairCode,
        job?.repairId,
        job?.jobNo,
        job?.repairNo,
        job?.requestNo,
        job?.jobNumber,
        job?.ticketNumber,
        job?.requestId,
        job?.jobId,
        job?.id
    ) || "-";
}

// ID จริงของรายการใน repairRequests
// ใช้สำหรับเปิดรายละเอียดงานและค้นหารายการต้นฉบับ
function getActualJobId(job) {
    return firstValue(job?.id);
}


// =====================================
// JOB INFORMATION
// =====================================

function getJobStatus(job) {
    return firstValue(
        job?.status,
        job?.repairStatus,
        job?.currentStatus,
        job?.workStatus,
        job?.statusName
    ) || "รอดำเนินการ";
}

function getReporter(job) {
    return firstValue(
        job?.reporterName,
        job?.reporter,
        job?.fullname,
        job?.fullName,
        job?.username
    ) || "-";
}

function getDevice(job) {
    return firstValue(
        job?.deviceType,
        job?.deviceName,
        job?.device,
        job?.equipment,
        job?.computerName,
        job?.productName
    ) || "-";
}

function getProblem(job) {
    return firstValue(
        job?.problemTitle,
        job?.problem,
        job?.problemDetail,
        job?.description,
        job?.issue,
        job?.repairDetail
    ) || "-";
}

function getJobDate(job) {
    return firstValue(
        job?.createdAt,
        job?.date,
        job?.requestDate,
        job?.createdDate,
        job?.assignedAt,
        job?.assignedDate
    );
}


// =====================================
// STATUS NORMALIZATION
// =====================================

function normalizeStatus(status) {
    const value = String(status || "")
        .trim()
        .toLowerCase();

    // ปฏิเสธ / ยกเลิก
    if (
        value.includes("ไม่รับซ่อม") ||
        value.includes("ยกเลิก") ||
        value.includes("rejected") ||
        value.includes("cancelled") ||
        value.includes("canceled")
    ) {
        return "rejected";
    }

    // เสร็จสิ้น
    if (
        value.includes("ซ่อมเสร็จ") ||
        value.includes("เสร็จสิ้น") ||
        value.includes("ชำระเงินแล้ว") ||
        value.includes("ส่งมอบแล้ว") ||
        value.includes("completed") ||
        value.includes("complete") ||
        value.includes("success") ||
        value.includes("delivered") ||
        value.includes("closed")
    ) {
        return "completed";
    }

    // รออะไหล่ / รอลูกค้าอนุมัติ
    if (
        value.includes("รออะไหล่") ||
        value.includes("รอลูกค้า") ||
        value.includes("waiting") ||
        value.includes("pending parts")
    ) {
        return "waiting";
    }

    // กำลังดำเนินการ
    if (
        value.includes("กำลังซ่อม") ||
        value.includes("กำลังดำเนิน") ||
        value.includes("กำลังตรวจสอบ") ||
        value.includes("รับเครื่องแล้ว") ||
        value.includes("working") ||
        value.includes("in progress") ||
        value.includes("in_progress")
    ) {
        return "working";
    }

    // งานใหม่ / รอดำเนินการ
    return "pending";
}

function getStatusText(status) {
    return String(status || "").trim() || "รอดำเนินการ";
}

function getStatusClass(status) {
    const normalized = normalizeStatus(status);

    const classes = {
        pending: "status-pending",
        working: "status-working",
        waiting: "status-waiting",
        completed: "status-completed",
        rejected: "status-rejected"
    };

    return classes[normalized] || "status-pending";
}


// =====================================
// STATISTICS
// =====================================

function countByStatus(status) {
    return allJobs.filter(job =>
        normalizeStatus(getJobStatus(job)) === status
    ).length;
}

function updateStatistics() {
    setText("totalJobs", allJobs.length);
    setText("pendingJobs", countByStatus("pending"));
    setText("workingJobs", countByStatus("working"));
    setText("completedJobs", countByStatus("completed"));

    // จำนวนงานที่ได้รับมอบหมายทั้งหมด
    setText("sidebarJobCount", allJobs.length);
}

function updateFilterCounts() {
    setText("countAll", allJobs.length);
    setText("countPending", countByStatus("pending"));
    setText("countWorking", countByStatus("working"));
    setText("countWaiting", countByStatus("waiting"));
    setText("countCompleted", countByStatus("completed"));
}


// =====================================
// SEARCH & FILTER
// =====================================

function applyFilters() {
    const searchInput = document.getElementById("searchInput");
    const statusFilter = document.getElementById("statusFilter");

    const keyword = searchInput
        ? searchInput.value.trim().toLowerCase()
        : "";

    const selectedStatus = statusFilter
        ? statusFilter.value
        : "all";

    filteredJobs = allJobs.filter(job => {
        const searchableText = [
            getJobCode(job),
            job.id,
            job.repairId,
            job.repairCode,
            job.requestId,

            getReporter(job),
            job.reporterRole,
            job.reporterType,
            job.userType,

            job.studentId,
            job.department,
            job.studentClass,
            job.phone,
            job.location,

            getDevice(job),
            job.assetNumber,

            getProblem(job),
            getJobStatus(job)
        ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();

        const matchSearch =
            !keyword || searchableText.includes(keyword);

        const normalized = normalizeStatus(getJobStatus(job));

        const matchChip =
            currentFilter === "all" ||
            normalized === currentFilter;

        const matchSelect =
            selectedStatus === "all" ||
            normalized === selectedStatus;

        return matchSearch && matchChip && matchSelect;
    });

    currentPage = 1;
    renderJobs();
}


// =====================================
// RENDER JOB TABLE
// =====================================

function renderJobs() {
    const tbody = document.getElementById("jobsTableBody");

    if (!tbody) return;

    const totalPages = Math.ceil(
        filteredJobs.length / ITEMS_PER_PAGE
    );

    if (totalPages > 0 && currentPage > totalPages) {
        currentPage = totalPages;
    }

    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;

    const pageJobs = filteredJobs.slice(
        startIndex,
        startIndex + ITEMS_PER_PAGE
    );

    setText("resultCount", filteredJobs.length);

    if (pageJobs.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    <div style="padding:35px 15px;text-align:center;">
                        <i class="fas fa-clipboard-list"
                           style="font-size:35px;color:#aab8ca;margin-bottom:12px;">
                        </i>

                        <div style="font-weight:600;color:#64748b;">
                            ไม่พบรายการงานซ่อม
                        </div>

                        <div style="font-size:12px;color:#94a3b8;margin-top:5px;">
                            งานที่ Staff มอบหมายให้คุณจะแสดงที่หน้านี้
                        </div>
                    </div>
                </td>
            </tr>
        `;

        renderPagination();
        return;
    }

    tbody.innerHTML = pageJobs.map(job => {
        const actualId = getActualJobId(job);
        const displayId = getJobCode(job);
        const reporter = getReporter(job);
        const device = getDevice(job);
        const problem = getProblem(job);

        const status = getStatusText(getJobStatus(job));
        const statusClass = getStatusClass(status);

        const date = formatDate(getJobDate(job));

        return `
            <tr>
                <td>${escapeHTML(displayId)}</td>

                <td>${escapeHTML(date)}</td>

                <td>${escapeHTML(reporter)}</td>

                <td>${escapeHTML(device)}</td>

                <td class="problem-cell">
                    ${escapeHTML(problem)}
                </td>

                <td>
                    <span class="status-badge ${statusClass}">
                        ${escapeHTML(status)}
                    </span>
                </td>

                <td>
                    <button
                        type="button"
                        class="detail-btn"
                        data-job-id="${escapeHTML(actualId)}"
                        ${actualId ? "" : "disabled"}
                    >
                        <i class="fas fa-eye"></i>
                        ดูรายละเอียด
                    </button>
                </td>
            </tr>
        `;
    }).join("");

    tbody.querySelectorAll(".detail-btn").forEach(button => {
        button.addEventListener("click", () => {
            openJobDetail(button.dataset.jobId);
        });
    });

    renderPagination();
}


// =====================================
// OPEN JOB DETAIL
// =====================================

function openJobDetail(actualId) {
    if (!actualId) {
        alert("รายการนี้ไม่มี ID สำหรับเปิดรายละเอียด");
        return;
    }

    // ค้นหาด้วย ID จริงใน repairRequests
    const job = allJobs.find(item =>
        String(item.id ?? "") === String(actualId)
    );

    if (!job || !isMyJob(job)) {
        alert("ไม่พบข้อมูลงานซ่อม หรือคุณไม่มีสิทธิ์เข้าถึงงานนี้");
        return;
    }

    // เก็บข้อมูลงานที่เลือก
    saveStorage("selectedRepairJob", job);

    // เก็บ ID จริง ไม่ใช่รหัสแสดงผล
    localStorage.setItem(
        "selectedRepairId",
        String(job.id)
    );

    window.location.href =
        `repair-detail-technician.html?id=${encodeURIComponent(job.id)}`;
}


// =====================================
// PAGINATION
// =====================================

function renderPagination() {
    const pagination = document.getElementById("pagination");

    if (!pagination) return;

    const totalPages = Math.ceil(
        filteredJobs.length / ITEMS_PER_PAGE
    );

    const start = filteredJobs.length === 0
        ? 0
        : (currentPage - 1) * ITEMS_PER_PAGE + 1;

    const end = Math.min(
        currentPage * ITEMS_PER_PAGE,
        filteredJobs.length
    );

    setText(
        "paginationInfo",
        `แสดง ${start}-${end} จาก ${filteredJobs.length} รายการ`
    );

    if (totalPages <= 1) {
        pagination.innerHTML = "";
        return;
    }

    let html = `
        <button class="page-btn"
            data-page="${currentPage - 1}"
            ${currentPage === 1 ? "disabled" : ""}>
            <i class="fas fa-chevron-left"></i>
        </button>
    `;

    for (let page = 1; page <= totalPages; page++) {
        html += `
            <button
                class="page-btn ${page === currentPage ? "active" : ""}"
                data-page="${page}">
                ${page}
            </button>
        `;
    }

    html += `
        <button class="page-btn"
            data-page="${currentPage + 1}"
            ${currentPage === totalPages ? "disabled" : ""}>
            <i class="fas fa-chevron-right"></i>
        </button>
    `;

    pagination.innerHTML = html;

    pagination.querySelectorAll("[data-page]").forEach(button => {
        button.addEventListener("click", () => {
            const page = Number(button.dataset.page);

            if (
                page >= 1 &&
                page <= totalPages &&
                page !== currentPage
            ) {
                currentPage = page;
                renderJobs();
            }
        });
    });
}


// =====================================
// DATE FORMAT
// รองรับ ISO, DD/MM/YYYY และ DD-MM-YYYY
// =====================================

function formatDate(value) {
    if (!value) return "-";

    const text = String(value).trim();

    // รูปแบบ DD/MM/YYYY หรือ DD-MM-YYYY
    const dateMatch = text.match(
        /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/
    );

    if (dateMatch) {
        let year = Number(dateMatch[3]);

        // แปลง พ.ศ. เป็น ค.ศ. สำหรับตรวจสอบวันที่
        if (year > 2400) {
            year -= 543;
        }

        const date = new Date(
            year,
            Number(dateMatch[2]) - 1,
            Number(dateMatch[1])
        );

        if (Number.isNaN(date.getTime())) {
            return text;
        }

        return date.toLocaleDateString("th-TH", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        });
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return text;
    }

    return date.toLocaleDateString("th-TH", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    });
}


// =====================================
// PROFILE / TOPBAR
// =====================================

function setupProfile() {
    const name = firstValue(
        currentTechnician?.fullName,
        currentTechnician?.fullname,
        currentTechnician?.technicianName,
        currentTechnician?.name,
        currentUser?.fullname,
        currentUser?.fullName,
        currentUser?.username
    ) || "ช่างเทคนิค";

    setText("staffName", name);

    const avatar = document.getElementById("userAvatar");

    if (avatar) {
        avatar.textContent = name.charAt(0).toUpperCase();
    }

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
// SEARCH / FILTER EVENTS
// =====================================

function setupFilters() {
    const searchInput = document.getElementById("searchInput");
    const statusFilter = document.getElementById("statusFilter");

    if (searchInput) {
        searchInput.addEventListener("input", applyFilters);
    }

    if (statusFilter) {
        statusFilter.addEventListener("change", applyFilters);
    }

    document.querySelectorAll("[data-filter]").forEach(button => {
        button.addEventListener("click", () => {
            document.querySelectorAll("[data-filter]").forEach(item => {
                item.classList.remove("active");
            });

            button.classList.add("active");

            currentFilter = button.dataset.filter || "all";

            applyFilters();
        });
    });
}


// =====================================
// REFRESH BUTTON
// =====================================

function setupRefresh() {
    const refreshBtn = document.getElementById("refreshBtn");

    if (!refreshBtn) return;

    refreshBtn.addEventListener("click", () => {
        refreshBtn.classList.add("loading");

        currentUser = readStorage(SESSION_KEY, null);
        currentTechnician = findCurrentTechnician();

        loadJobs();

        setTimeout(() => {
            refreshBtn.classList.remove("loading");
        }, 400);
    });
}


// =====================================
// MOBILE SIDEBAR
// =====================================

function setupMobileSidebar() {
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("sidebarOverlay");
    const menuToggle = document.getElementById("menuToggle");

    if (!sidebar || !overlay || !menuToggle) return;

    menuToggle.addEventListener("click", () => {
        sidebar.classList.toggle("open");
        overlay.classList.toggle("show");
    });

    overlay.addEventListener("click", () => {
        sidebar.classList.remove("open");
        overlay.classList.remove("show");
    });
}


// =====================================
// LOGOUT
// =====================================

function setupLogout() {
    const logoutBtn = document.getElementById("logoutBtn");

    if (!logoutBtn) return;

    logoutBtn.addEventListener("click", () => {
        const confirmLogout = confirm(
            "คุณต้องการออกจากระบบใช่หรือไม่?"
        );

        if (!confirmLogout) return;

        localStorage.removeItem(SESSION_KEY);

        window.location.href = "login.html";
    });
}


// =====================================
// STORAGE SYNC
// รับข้อมูลที่เปลี่ยนจากหน้า Staff / หน้าอื่น
// =====================================

window.addEventListener("storage", event => {
    if (
        event.key === STORAGE_KEY ||
        event.key === TECHNICIAN_KEY ||
        event.key === SESSION_KEY
    ) {
        currentUser = readStorage(SESSION_KEY, null);

        const role = String(currentUser?.role || "")
            .trim()
            .toLowerCase();

        if (!currentUser || !["technician", "tech"].includes(role)) {
            window.location.href = "login.html";
            return;
        }

        currentTechnician = findCurrentTechnician();

        setupProfile();
        loadJobs();
    }
});


// =====================================
// REFRESH WHEN RETURN TO PAGE
// =====================================

function refreshCurrentPageData() {
    if (!currentUser) return;

    currentUser = readStorage(SESSION_KEY, null);

    const role = String(currentUser?.role || "")
        .trim()
        .toLowerCase();

    if (!currentUser || !["technician", "tech"].includes(role)) {
        window.location.href = "login.html";
        return;
    }

    currentTechnician = findCurrentTechnician();

    if (!currentTechnician) {
        allJobs = [];
        updateStatistics();
        updateFilterCounts();
        applyFilters();
        return;
    }

    setupProfile();
    loadJobs();
}

window.addEventListener("pageshow", refreshCurrentPageData);

window.addEventListener("focus", refreshCurrentPageData);
