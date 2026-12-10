
/* =====================================================
   ASSIGNMENTS STAFF.JS
   RepairSystem - ระบบมอบหมายงานช่าง
   ใช้ข้อมูลกลาง repairRequests และ repairTechnicians
   ===================================================== */

const STORAGE_KEY = "repairRequests";
const SESSION_KEY = "repairUser";
const TECHNICIAN_KEY = "repairTechnicians";

let allRequests = [];
let allTechnicians = [];
let selectedRequestId = null;
let currentStaff = null;
let storageReady = false;

// =====================================================
// เริ่มต้น
// =====================================================

document.addEventListener("DOMContentLoaded", () => {
    if (!checkLogin()) return;

    setupEvents();
    setupSidebar();
    updateDate();
    loadData();

    window.addEventListener("storage", event => {
        if (
            event.key === STORAGE_KEY ||
            event.key === TECHNICIAN_KEY
        ) {
            loadData();
        }
    });

    window.addEventListener("focus", loadData);
    window.addEventListener("pageshow", loadData);
});

// =====================================================
// SESSION
// =====================================================

function checkLogin() {
    currentStaff = readJSON(SESSION_KEY, null);

    if (!currentStaff || currentStaff.role !== "staff") {
        alert("กรุณาเข้าสู่ระบบเจ้าหน้าที่ก่อน");
        window.location.href = "login.html";
        return false;
    }

    const name = getCurrentStaffName();
    const initial = name.charAt(0).toUpperCase();

    setText("sidebarStaffName", name);
    setText("topStaffName", name);
    setText("userAvatar", initial);
    setText("topAvatar", initial);

    return true;
}

function getCurrentStaffName() {
    return (
        currentStaff?.fullname ||
        currentStaff?.fullName ||
        currentStaff?.name ||
        currentStaff?.username ||
        "เจ้าหน้าที่"
    );
}

// =====================================================
// LOCAL STORAGE แบบป้องกันข้อมูลเสีย
// =====================================================

function readJSON(key, fallback = null) {
    try {
        const raw = localStorage.getItem(key);

        if (raw === null || raw === "") {
            return fallback;
        }

        return JSON.parse(raw);
    } catch (error) {
        console.error(`อ่าน ${key} ไม่สำเร็จ`, error);
        return null;
    }
}

function readArray(key) {
    const raw = localStorage.getItem(key);

    if (raw === null || raw === "") {
        return { ok: true, data: [] };
    }

    try {
        const data = JSON.parse(raw);

        if (!Array.isArray(data)) {
            return { ok: false, data: [] };
        }

        return { ok: true, data };
    } catch (error) {
        console.error(`ข้อมูล ${key} เสียหาย`, error);
        return { ok: false, data: [] };
    }
}

function loadData() {
    const requestsResult = readArray(STORAGE_KEY);
    const techniciansResult = readArray(TECHNICIAN_KEY);

    storageReady = requestsResult.ok && techniciansResult.ok;

    if (!storageReady) {
        allRequests = requestsResult.data;
        allTechnicians = techniciansResult.data;

        updateStatistics();
        renderStorageError();
        return;
    }

    allRequests = requestsResult.data;
    allTechnicians = techniciansResult.data;

    updateStatistics();
    renderTable();
    updateNewRequestBadge();
}

function renderStorageError() {
    const tbody = document.getElementById("assignmentTable");

    if (tbody) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="empty-cell">
                    ไม่สามารถอ่านข้อมูลระบบได้
                    กรุณาตรวจสอบ LocalStorage ก่อนใช้งาน
                </td>
            </tr>
        `;
    }

    setText("resultCount", "เกิดข้อผิดพลาดในการอ่านข้อมูล");
}

// =====================================================
// บันทึกข้อมูลแบบปลอดภัย
// =====================================================

function saveArray(key, data) {
    if (!Array.isArray(data)) {
        return false;
    }

    try {
        localStorage.setItem(key, JSON.stringify(data));
        return true;
    } catch (error) {
        console.error(`บันทึก ${key} ไม่สำเร็จ`, error);
        return false;
    }
}

// =====================================================
// ข้อมูลงานซ่อม
// =====================================================

function getJobId(item) {
    return String(
        item?.id ??
        item?.requestId ??
        item?.jobId ??
        item?.ticketNumber ??
        item?.repairCode ??
        item?.repairId ??
        ""
    );
}

function getJobDisplayCode(item, index = 0) {
    return String(
        item?.repairCode ||
        item?.repairId ||
        item?.requestId ||
        item?.jobId ||
        item?.ticketNumber ||
        item?.id ||
        `JOB-${String(index + 1).padStart(4, "0")}`
    );
}

function getCustomer(item) {
    return (
        item.reporterName ||
        item.reporter ||
        item.customerName ||
        item.requesterName ||
        item.studentName ||
        item.userFullname ||
        item.fullname ||
        item.fullName ||
        item.name ||
        item.username ||
        (typeof item.customer === "string" ? item.customer : "") ||
        "-"
    );
}

function getDevice(item) {
    return (
        item.deviceName ||
        item.deviceType ||
        item.device ||
        item.equipment ||
        item.productName ||
        item.computerName ||
        "-"
    );
}

function getProblem(item) {
    return (
        item.problemTitle ||
        item.problemDetail ||
        item.problem ||
        item.symptom ||
        item.repairDetail ||
        item.description ||
        item.detail ||
        "-"
    );
}

function getDate(item) {
    const value =
        item.createdAt ||
        item.date ||
        item.repairDate ||
        item.requestDate ||
        item.createdDate;

    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleDateString("th-TH", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

function getStatus(item) {
    return String(
        item.status ||
        item.repairStatus ||
        item.currentStatus ||
        item.workStatus ||
        item.statusName ||
        ""
    ).trim();
}

// =====================================================
// ข้อมูลช่างที่ถูกมอบหมายในรายการซ่อม
// =====================================================

function getAssignedId(item) {
    const value =
        item.technicianId ??
        item.assignedTechnicianId ??
        item.assignedToId ??
        item.techId ??
        "";

    return value === null ? "" : String(value).trim();
}

function getAssignedUsername(item) {
    return String(
        item.technicianUsername ||
        item.assignedTechnicianUsername ||
        item.assignedToUsername ||
        item.techUsername ||
        item.assignedTo ||
        ""
    ).trim();
}

function getAssignedName(item) {
    return String(
        item.technicianName ||
        item.assignedTechnicianName ||
        item.assignedToName ||
        item.techName ||
        (typeof item.technician === "string" ? item.technician : "") ||
        ""
    ).trim();
}

function isAssigned(item) {
    return Boolean(
        getAssignedId(item) ||
        getAssignedUsername(item) ||
        getAssignedName(item)
    );
}

// =====================================================
// ข้อมูลบัญชีช่าง
// =====================================================

function getTechId(tech) {
    const value =
        tech.technicianId ??
        tech.techId ??
        tech.id ??
        tech.userId ??
        "";

    return value === null ? "" : String(value).trim();
}

function getTechUsername(tech) {
    return String(tech.username || "").trim();
}

function getTechName(tech) {
    return String(
        tech.technicianName ||
        tech.fullName ||
        tech.fullname ||
        tech.name ||
        tech.username ||
        "ไม่ระบุชื่อ"
    ).trim();
}

function getTechDetail(tech) {
    return (
        tech.specialty ||
        tech.skill ||
        tech.position ||
        tech.department ||
        tech.phone ||
        "ช่างซ่อมคอมพิวเตอร์"
    );
}

function isTechnicianActive(tech) {
    const status = String(tech.status || "")
        .trim()
        .toLowerCase();

    if (tech.isActive === false || tech.active === false) {
        return false;
    }

    if (tech.enabled === false) {
        return false;
    }

    return [
        "active",
        "กำลังปฏิบัติงาน",
        "พร้อมปฏิบัติงาน",
        "ใช้งาน",
        "เปิดใช้งาน"
    ].includes(status) ||
    (
        !status &&
        tech.isActive === true
    );
}

// =====================================================
// สถิติ
// =====================================================

function updateStatistics() {
    const assigned = allRequests.filter(isAssigned).length;
    const waiting = allRequests.length - assigned;

    setText("totalJobs", allRequests.length);
    setText("waitingJobs", waiting);
    setText("assignedJobs", assigned);

    const activeTechnicians = allTechnicians.filter(
        isTechnicianActive
    );

    setText("totalTechnicians", activeTechnicians.length);
}

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value ?? "";
    }
}

// =====================================================
// ตารางงาน
// =====================================================

function renderTable() {
    const tbody = document.getElementById("assignmentTable");

    if (!tbody) return;

    if (!storageReady) {
        renderStorageError();
        return;
    }

    const keyword = (
        document.getElementById("searchInput")?.value || ""
    ).toLowerCase().trim();

    const filter =
        document.getElementById("statusFilter")?.value || "all";

    const filtered = allRequests.filter(item => {
        const assigned = isAssigned(item);

        if (filter === "waiting" && assigned) return false;
        if (filter === "assigned" && !assigned) return false;

        const searchText = [
            getJobDisplayCode(item),
            getCustomer(item),
            getDevice(item),
            getProblem(item),
            getAssignedName(item),
            getAssignedUsername(item)
        ].join(" ").toLowerCase();

        return searchText.includes(keyword);
    });

    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="empty-cell">
                    <i class="fa-solid fa-folder-open"></i>
                    <br><br>
                    ไม่พบรายการแจ้งซ่อม
                </td>
            </tr>
        `;
    } else {
        tbody.innerHTML = filtered.map(item => {
            const index = allRequests.indexOf(item);
            const assigned = isAssigned(item);
            const techName = getAssignedName(item);
            const techUsername = getAssignedUsername(item);

            return `
                <tr>
                    <td class="job-id">
                        ${escapeHTML(getJobDisplayCode(item, index))}
                    </td>

                    <td class="customer-name">
                        ${escapeHTML(getCustomer(item))}
                    </td>

                    <td class="device-name">
                        ${escapeHTML(getDevice(item))}
                    </td>

                    <td>
                        <div class="problem-text"
                            title="${escapeHTML(getProblem(item))}">
                            ${escapeHTML(getProblem(item))}
                        </div>
                    </td>

                    <td>${escapeHTML(getDate(item))}</td>

                    <td>
                        ${
                            assigned
                            ? `
                                <span class="tech-name">
                                    ${escapeHTML(techName || "มอบหมายแล้ว")}
                                </span>
                                ${
                                    techUsername
                                    ? `<small style="display:block;color:#8995a8;">
                                        @${escapeHTML(techUsername)}
                                       </small>`
                                    : ""
                                }
                            `
                            : `<span style="color:#a0aaba;">ยังไม่ได้มอบหมาย</span>`
                        }
                    </td>

                    <td>
                        <span class="status-pill ${
                            assigned ? "status-assigned" : "status-waiting"
                        }">
                            ${assigned ? "มอบหมายแล้ว" : "รอมอบหมาย"}
                        </span>
                    </td>

                    <td>
                        <button class="action-btn"
                            data-action="assign"
                            data-job-id="${escapeHTML(getJobId(item))}">
                            <i class="fa-solid ${
                                assigned
                                ? "fa-pen-to-square"
                                : "fa-user-plus"
                            }"></i>
                            ${assigned ? "เปลี่ยนช่าง" : "มอบหมาย"}
                        </button>
                    </td>
                </tr>
            `;
        }).join("");
    }

    setText(
        "resultCount",
        `แสดง ${filtered.length} จาก ${allRequests.length} รายการ`
    );
}

// =====================================================
// ค้นหางานจาก ID จริง
// =====================================================

function findRequestById(id) {
    return allRequests.find(item => getJobId(item) === String(id));
}

// =====================================================
// เปิด Modal
// =====================================================

function openAssignment(jobId) {
    const item = findRequestById(jobId);

    if (!item) {
        alert("ไม่พบรายการแจ้งซ่อมนี้ กรุณารีเฟรชข้อมูล");
        loadData();
        return;
    }

    selectedRequestId = getJobId(item);

    setText("modalJobId", getJobDisplayCode(item));
    setText("modalCustomer", getCustomer(item));
    setText("modalDevice", getDevice(item));
    setText("modalProblem", getProblem(item));

    renderTechnicianOptions(item);

    const select = document.getElementById("technicianSelect");

    if (!select) return;

    const currentId = getAssignedId(item);
    const currentUsername = getAssignedUsername(item);

    let matched = null;

    // หากมี ID ทั้งสองฝั่ง ต้องตรงกันเท่านั้น
    if (currentId) {
        matched = allTechnicians.find(tech =>
            getTechId(tech) === currentId
        );
    } else if (currentUsername) {
        matched = allTechnicians.find(tech =>
            getTechUsername(tech).toLowerCase() ===
            currentUsername.toLowerCase()
        );
    }

    select.value = matched ? getTechId(matched) : "";

    updateSelectedTechnician();

    document.getElementById("assignmentModal")
        ?.classList.add("show");
}

// =====================================================
// รายชื่อช่างใน Dropdown
// =====================================================

function renderTechnicianOptions(currentItem = null) {
    const select = document.getElementById("technicianSelect");
    const hint = document.getElementById("technicianHint");

    if (!select) return;

    const currentId = currentItem
        ? getAssignedId(currentItem)
        : "";

    const currentUsername = currentItem
        ? getAssignedUsername(currentItem)
        : "";

    const available = allTechnicians.filter(tech => {
        const isCurrent =
            (currentId && getTechId(tech) === currentId) ||
            (
                !currentId &&
                currentUsername &&
                getTechUsername(tech).toLowerCase() ===
                currentUsername.toLowerCase()
            );

        return isTechnicianActive(tech) || isCurrent;
    });

    if (available.length === 0) {
        select.innerHTML = `
            <option value="">ยังไม่มีช่างที่พร้อมปฏิบัติงาน</option>
        `;

        if (hint) {
            hint.textContent =
                "กรุณาตรวจสอบบัญชีช่างและสถานะการใช้งาน";
        }

        return;
    }

    select.innerHTML = `
        <option value="">-- เลือกช่างผู้รับผิดชอบ --</option>
        ${available.map(tech => {
            const id = getTechId(tech);
            const username = getTechUsername(tech);
            const inactive = !isTechnicianActive(tech);

            return `
                <option value="${escapeHTML(id)}"
                    ${inactive ? "disabled" : ""}>
                    ${escapeHTML(getTechName(tech))}
                    (@${escapeHTML(username)})
                    - ${escapeHTML(getTechDetail(tech))}
                    ${inactive ? "(ไม่พร้อมปฏิบัติงาน)" : ""}
                </option>
            `;
        }).join("")}
    `;

    if (hint) {
        hint.textContent =
            `มีช่างที่พร้อมปฏิบัติงาน ${
                allTechnicians.filter(isTechnicianActive).length
            } คน`;
    }
}

// =====================================================
// แสดงช่างที่เลือก
// =====================================================

function updateSelectedTechnician() {
    const select = document.getElementById("technicianSelect");
    const box = document.getElementById("selectedTechnician");

    if (!select || !box) return;

    const techId = select.value;

    if (!techId) {
        box.hidden = true;
        return;
    }

    const tech = allTechnicians.find(item =>
        getTechId(item) === techId
    );

    if (!tech) {
        box.hidden = true;
        return;
    }

    setText("selectedTechName", getTechName(tech));
    setText(
        "selectedTechInfo",
        `${getTechDetail(tech)} | Username: ${getTechUsername(tech)}`
    );

    box.hidden = false;
}

// =====================================================
// ยืนยันมอบหมายงาน
// =====================================================

function confirmAssignment() {
    if (!selectedRequestId) return;

    // อ่านข้อมูลล่าสุดอีกครั้ง ป้องกันข้อมูลเก่าทับข้อมูลใหม่
    const requestResult = readArray(STORAGE_KEY);
    const technicianResult = readArray(TECHNICIAN_KEY);

    if (!requestResult.ok || !technicianResult.ok) {
        alert("อ่านข้อมูลระบบไม่สำเร็จ จึงยังไม่สามารถมอบหมายงานได้");
        return;
    }

    const latestRequests = requestResult.data;
    const latestTechnicians = technicianResult.data;

    const requestIndex = latestRequests.findIndex(
        item => getJobId(item) === selectedRequestId
    );

    if (requestIndex === -1) {
        alert("ไม่พบงานนี้ในข้อมูลล่าสุด กรุณารีเฟรชหน้า");
        loadData();
        return;
    }

    const select = document.getElementById("technicianSelect");
    const techId = select?.value || "";

    if (!techId) {
        alert("กรุณาเลือกช่างผู้รับผิดชอบ");
        select?.focus();
        return;
    }

    const technician = latestTechnicians.find(tech =>
        getTechId(tech) === techId
    );

    if (!technician) {
        alert("ไม่พบข้อมูลช่างที่เลือก กรุณารีเฟรชข้อมูล");
        return;
    }

    if (!isTechnicianActive(technician)) {
        alert("ช่างคนนี้ไม่พร้อมปฏิบัติงาน กรุณาเลือกช่างคนอื่น");
        return;
    }

    const technicianId = getTechId(technician);
    const technicianUsername = getTechUsername(technician);
    const technicianName = getTechName(technician);

    if (!technicianId || !technicianUsername) {
        alert("บัญชีช่างไม่มี ID หรือ Username กรุณาตรวจสอบหน้าจัดการช่าง");
        return;
    }

    const oldJob = latestRequests[requestIndex];

    const previousTechnician = {
        technicianId: getAssignedId(oldJob),
        technicianUsername: getAssignedUsername(oldJob),
        technicianName: getAssignedName(oldJob)
    };

    const now = new Date().toISOString();

    const assignmentRecord = {
        assignedAt: now,
        assignedBy: getCurrentStaffName(),
        assignedById: currentStaff.id || currentStaff.userId || "",
        assignedByUsername: currentStaff.username || "",
        technicianId,
        technicianUsername,
        technicianName,
        previousTechnicianId: previousTechnician.technicianId,
        previousTechnicianUsername: previousTechnician.technicianUsername,
        previousTechnicianName: previousTechnician.technicianName
    };

    const oldHistory = Array.isArray(oldJob.assignmentHistory)
        ? oldJob.assignmentHistory
        : [];

    latestRequests[requestIndex] = {
        ...oldJob,

        // ฟิลด์หลัก
        technicianId,
        technicianUsername,
        technicianName,

        // ฟิลด์รองรับหน้าเดิม
        assignedTechnicianId: technicianId,
        assignedTechnicianUsername: technicianUsername,
        assignedTechnicianName: technicianName,

        assignedToId: technicianId,
        assignedToUsername: technicianUsername,
        assignedToName: technicianName,

        techId: technicianId,
        techUsername: technicianUsername,
        techName: technicianName,

        // ฟิลด์เก่าเพื่อรองรับระบบเดิม
        technician: technicianName,
        assignedTo: technicianUsername,

        // ข้อมูลการมอบหมายล่าสุด
        assignedAt: now,
        assignedBy: getCurrentStaffName(),
        assignedById: currentStaff.id || currentStaff.userId || "",
        assignedByUsername: currentStaff.username || "",

        // ประวัติการมอบหมาย
        assignmentHistory: [
            ...oldHistory,
            assignmentRecord
        ]
    };

    if (!saveArray(STORAGE_KEY, latestRequests)) {
        alert("บันทึกการมอบหมายไม่สำเร็จ กรุณาตรวจสอบพื้นที่จัดเก็บข้อมูล");
        return;
    }

    alert(
        `มอบหมายงานให้ ${technicianName} (@${technicianUsername}) เรียบร้อยแล้ว`
    );

    closeModal();
    loadData();
}

// =====================================================
// ปิด Modal
// =====================================================

function closeModal() {
    document.getElementById("assignmentModal")
        ?.classList.remove("show");

    selectedRequestId = null;
}

// =====================================================
// Badge คำขอแจ้งซ่อมใหม่
// =====================================================

function updateNewRequestBadge() {
    const newStatuses = [
        "รับเครื่องแล้ว",
        "กำลังตรวจสอบ",
        "รอตรวจสอบ",
        "แจ้งซ่อมใหม่",
        "รอดำเนินการ"
    ];

    const count = allRequests.filter(item =>
        newStatuses.includes(getStatus(item))
    ).length;

    setText("newRequestCount", count);
}

// =====================================================
// Events
// =====================================================

function setupEvents() {
    document.getElementById("searchInput")
        ?.addEventListener("input", renderTable);

    document.getElementById("statusFilter")
        ?.addEventListener("change", renderTable);

    document.getElementById("refreshBtn")
        ?.addEventListener("click", loadData);

    document.getElementById("assignmentTable")
        ?.addEventListener("click", event => {
            const button = event.target.closest(
                '[data-action="assign"]'
            );

            if (!button) return;

            openAssignment(button.dataset.jobId);
        });

    document.getElementById("technicianSelect")
        ?.addEventListener("change", updateSelectedTechnician);

    document.getElementById("confirmAssignBtn")
        ?.addEventListener("click", confirmAssignment);

    document.getElementById("closeModal")
        ?.addEventListener("click", closeModal);

    document.getElementById("cancelBtn")
        ?.addEventListener("click", closeModal);

    document.getElementById("assignmentModal")
        ?.addEventListener("click", event => {
            if (event.target.id === "assignmentModal") {
                closeModal();
            }
        });

    document.getElementById("logoutBtn")
        ?.addEventListener("click", logout);

    document.getElementById("profileBtn")
        ?.addEventListener("click", openProfile);

    document.getElementById("profileBtnTop")
        ?.addEventListener("click", openProfile);
}

function openProfile() {
    window.location.href = "profile-staff.html";
}

// =====================================================
// Sidebar
// =====================================================

function setupSidebar() {
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("overlay");
    const toggle = document.getElementById("menuToggle");

    toggle?.addEventListener("click", () => {
        sidebar?.classList.toggle("open");
        overlay?.classList.toggle("show");
    });

    overlay?.addEventListener("click", closeSidebar);

    function closeSidebar() {
        sidebar?.classList.remove("open");
        overlay?.classList.remove("show");
    }
}

// =====================================================
// วันที่
// =====================================================

function updateDate() {
    const dateElement = document.getElementById("currentDate");

    if (!dateElement) return;

    dateElement.textContent = new Date().toLocaleDateString("th-TH", {
        weekday: "short",
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

// =====================================================
// Logout
// =====================================================

function logout() {
    if (confirm("คุณต้องการออกจากระบบหรือไม่?")) {
        localStorage.removeItem(SESSION_KEY);
        window.location.href = "login.html";
    }
}

// =====================================================
// ป้องกัน HTML Injection
// =====================================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}
