
/* =====================================================
   REPAIR-DETAIL TECHNICIAN.JS
   หน้ารายละเอียดงานซ่อม | RepairSystem
   เชื่อม repairRequests + repairWithdrawals
   แยกข้อมูลตามบัญชีช่างแต่ละคน
   ===================================================== */

// =====================================
// CONFIG
// =====================================

const STORAGE_KEY = "repairRequests";
const SESSION_KEY = "repairUser";
const TECHNICIAN_KEY = "repairTechnicians";
const WITHDRAWAL_KEY = "repairWithdrawals";

let currentUser = null;
let currentTechnician = null;

let allRequests = [];
let allWithdrawals = [];
let myJobs = [];
let currentJob = null;


// =====================================
// INITIALIZE
// =====================================

document.addEventListener("DOMContentLoaded", () => {
    if (!checkLogin()) return;

    setupTopbar();
    setupSidebar();
    setupLogout();

    refreshPageData();

    window.addEventListener("focus", refreshPageData);
    window.addEventListener("pageshow", refreshPageData);

    window.addEventListener("storage", event => {
        if (
            event.key === STORAGE_KEY ||
            event.key === TECHNICIAN_KEY ||
            event.key === SESSION_KEY ||
            event.key === WITHDRAWAL_KEY
        ) {
            refreshPageData();
        }
    });
});


// =====================================
// LOCAL STORAGE
// =====================================

function safeParse(value, fallback) {
    try {
        return value !== null && value !== undefined
            ? JSON.parse(value)
            : fallback;
    } catch (error) {
        console.error("อ่าน LocalStorage ไม่สำเร็จ:", error);
        return fallback;
    }
}

function readStorage(key, fallback = []) {
    return safeParse(localStorage.getItem(key), fallback);
}

function writeStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (error) {
        console.error("บันทึก LocalStorage ไม่สำเร็จ:", error);
        return false;
    }
}

function refreshPageData() {
    const session = readStorage(SESSION_KEY, null);

    if (
        !session ||
        !["technician", "tech"].includes(
            String(session.role || "").trim().toLowerCase()
        )
    ) {
        window.location.href = "login.html";
        return;
    }

    currentUser = session;
    currentTechnician = findCurrentTechnician();

    loadData();
    setupTopbar();
    loadJobDetail();
}


// =====================================
// VALUE HELPERS
// =====================================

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

function normalizeUsername(value) {
    return String(value || "").trim().toLowerCase();
}


// =====================================
// ID / USERNAME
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

function getUsernames(user) {
    return getNonEmptyValues([
        user?.username,
        user?.technicianUsername,
        user?.techUsername
    ]).map(normalizeUsername);
}

function getTechnicianIds(tech) {
    return getNonEmptyValues([
        tech?.technicianId,
        tech?.assignedTechnicianId,
        tech?.techId,
        tech?.id,
        tech?.userId
    ]);
}

function getTechnicianUsernames(tech) {
    return getNonEmptyValues([
        tech?.username,
        tech?.technicianUsername,
        tech?.techUsername
    ]).map(normalizeUsername);
}


// =====================================
// LOGIN
// =====================================

function checkLogin() {
    currentUser = readStorage(SESSION_KEY, null);

    const role = String(currentUser?.role || "")
        .trim()
        .toLowerCase();

    if (!currentUser || !["technician", "tech"].includes(role)) {
        alert("กรุณาเข้าสู่ระบบในฐานะช่างเทคนิค");
        window.location.href = "login.html";
        return false;
    }

    currentTechnician = findCurrentTechnician();

    if (!currentTechnician) {
        console.warn(
            "ไม่พบข้อมูลช่างใน repairTechnicians",
            currentUser
        );
    }

    return true;
}


// =====================================
// FIND CURRENT TECHNICIAN
// ID FIRST
// USERNAME เฉพาะ SESSION เก่าที่ไม่มี ID
// =====================================

function findCurrentTechnician() {
    const technicians = readStorage(TECHNICIAN_KEY, []);
    return window.FixItResolveTechnician(currentUser, technicians);
}


// =====================================
// TECHNICIAN INFORMATION
// =====================================

function getTechnicianName(technician) {
    return firstValue(
        technician?.fullName,
        technician?.fullname,
        technician?.technicianName,
        technician?.name,
        currentUser?.fullName,
        currentUser?.fullname,
        currentUser?.technicianName,
        currentUser?.name,
        currentUser?.username
    ) || "ช่างเทคนิค";
}

function getMyIdentity() {
    // ใช้ ID จากข้อมูลช่างที่ค้นพบเป็นหลัก
    const technicianIds = getTechnicianIds(currentTechnician);

    const ids = technicianIds.length > 0
        ? technicianIds
        : getUserIds(currentUser);

    return {
        ids: [...new Set(ids)],

        usernames: [
            ...new Set([
                ...getUsernames(currentUser),
                ...getTechnicianUsernames(currentTechnician)
            ])
        ]
    };
}


// =====================================
// TOPBAR
// =====================================

function setupTopbar() {
    const name = getTechnicianName(currentTechnician);

    setText("staffName", name);
    setText("userAvatar", name.charAt(0).toUpperCase());

    setText(
        "currentDate",
        new Date().toLocaleDateString("th-TH", {
            day: "numeric",
            month: "long",
            year: "numeric"
        })
    );
}


// =====================================
// LOAD DATA
// =====================================

function loadData() {
    const requests = readStorage(STORAGE_KEY, []);
    const withdrawals = readStorage(WITHDRAWAL_KEY, []);

    allRequests = Array.isArray(requests) ? requests : [];
    allWithdrawals = Array.isArray(withdrawals) ? withdrawals : [];

    myJobs = getMyJobs();

    updateSidebarCount();
}


// =====================================
// CHECK JOB ASSIGNMENT
// ใช้ ID เป็นหลัก
// ถ้ามี ID แล้วต้องตรงกันเท่านั้น
// =====================================

function isMyJob(job) {
    if (!job || !currentUser) return false;

    const identity = getMyIdentity();

    const assignedObjects = [
        job.technician,
        job.assignedTechnician,
        job.assignedTo,
        job.repairTechnician
    ].filter(value =>
        value && typeof value === "object"
    );

    const assignedIds = getNonEmptyValues([
        job.technicianId,
        job.assignedTechnicianId,
        job.assignedToId,
        job.techId
    ]);

    const assignedUsernames = getNonEmptyValues([
        job.technicianUsername,
        job.assignedTechnicianUsername,
        job.assignedToUsername,
        job.techUsername,
        typeof job.assignedTo === "string" ? job.assignedTo : ""
    ]).map(normalizeUsername);

    assignedObjects.forEach(tech => {
        assignedIds.push(...getTechnicianIds(tech));
        assignedUsernames.push(...getTechnicianUsernames(tech));
    });

    const uniqueIds = [...new Set(assignedIds)];
    const uniqueUsernames = [...new Set(assignedUsernames)];

    // ถ้างานมี ID ผู้รับผิดชอบ ให้ตรวจด้วย ID เท่านั้น
    if (uniqueIds.length > 0) {
        return identity.ids.some(id =>
            uniqueIds.includes(id)
        );
    }

    // ใช้ Username เฉพาะงานเก่าที่ไม่มี ID
    if (uniqueUsernames.length > 0) {
        return identity.usernames.some(username =>
            uniqueUsernames.includes(username)
        );
    }

    return false;
}


// =====================================
// MY JOBS
// =====================================

function getMyJobs() {
    if (!currentUser) return [];

    return allRequests.filter(job => isMyJob(job));
}

function updateSidebarCount() {
    setText("sidebarJobCount", myJobs.length);
}


// =====================================
// JOB STATUS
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

function normalizeStatus(status) {
    return String(status || "").trim().toLowerCase();
}

function isCompleted(status) {
    return [
        "ซ่อมเสร็จ",
        "ซ่อมเสร็จแล้ว",
        "ชำระเงินแล้ว",
        "ส่งมอบแล้ว",
        "เสร็จสิ้น",
        "เสร็จสิ้นแล้ว",
        "completed",
        "complete",
        "success",
        "done"
    ].includes(normalizeStatus(status));
}

function isRejected(status) {
    return [
        "ไม่รับซ่อม",
        "ยกเลิก",
        "ยกเลิกงาน",
        "rejected",
        "cancelled",
        "canceled"
    ].includes(normalizeStatus(status));
}


// =====================================
// JOB IDENTIFIERS
// =====================================

// ID จริงของรายการใน repairRequests
function getActualJobId(job) {
    return firstValue(
        job?.id,
        job?.requestId,
        job?.jobId
    );
}

// รหัสใบแจ้งซ่อมสำหรับแสดงผล
function getJobId(job) {
    return firstValue(
        job?.repairCode,
        job?.repairId,
        job?.jobNumber,
        job?.repairNumber,
        job?.ticketNumber,
        job?.requestNumber,
        job?.requestId,
        job?.jobId,
        job?.id
    );
}


// =====================================
// LOAD JOB DETAIL FROM URL
// =====================================

function loadJobDetail() {
    const params = new URLSearchParams(window.location.search);
    const requestedId = params.get("id");

    if (!requestedId) {
        currentJob = null;
        showEmptyState();
        return;
    }

    currentJob = myJobs.find(job => {
        const actualId = getActualJobId(job);

        // มี ID จริง ให้ตรวจ ID จริงก่อน
        if (actualId) {
            return String(actualId) === String(requestedId);
        }

        // รองรับงานเก่าที่ไม่มี ID จริง
        return String(getJobId(job)) === String(requestedId);
    }) || null;

    if (!currentJob) {
        console.warn(
            "ไม่พบงาน หรือไม่มีสิทธิ์เข้าถึงงานนี้",
            requestedId
        );

        showEmptyState();
        return;
    }

    renderJobDetail(currentJob);
}


// =====================================
// RENDER JOB DETAIL
// =====================================

function renderJobDetail(job) {
    const jobNumber = getJobId(job) || "-";

    const reporter = firstValue(
        job.reporterName,
        typeof job.reporter === "string" ? job.reporter : "",
        job.fullname,
        job.fullName,
        job.customerName,
        job.userName,
        job.name,
        job.username
    ) || "-";

    const technicianName = firstValue(
        job.technicianName,
        job.assignedTechnicianName,
        job.assignedToName,
        job.techName,
        typeof job.technician === "string" ? job.technician : "",
        getTechnicianName(currentTechnician)
    );

    const device = firstValue(
        job.deviceType,
        job.deviceName,
        job.device,
        job.equipment,
        job.computerType
    ) || "-";

    const reportDate = firstValue(
        job.createdAt,
        job.date,
        job.reportDate,
        job.requestDate,
        job.createdDate
    );

    const status = getJobStatus(job);

    // ส่วนหัว
    setText("jobNumber", jobNumber);
    setText("detailJobNumber", jobNumber);
    setText("jobDate", "วันที่แจ้งซ่อม: " + formatDate(reportDate));
    setText("jobStatus", status);

    // สรุปข้อมูล
    setText("summaryDevice", device);
    setText("summaryReporter", reporter);
    setText("summaryTechnician", technicianName);

    // ข้อมูลผู้แจ้ง
    setText("detailDate", formatDate(reportDate));
    setText("detailReporter", reporter);
    setText("detailRole", getReporterRole(job));

    setText(
        "detailPhone",
        firstValue(job.phone, job.phoneNumber, job.tel) || "-"
    );

    setText(
        "detailLocation",
        firstValue(
            job.location,
            job.room,
            job.department,
            job.building
        ) || "-"
    );

    // ข้อมูลอุปกรณ์
    setText("detailDevice", device);

    setText(
        "detailDeviceName",
        firstValue(
            job.deviceName,
            job.equipmentName,
            job.computerName
        ) || "-"
    );

    setText(
        "detailModel",
        firstValue(
            job.brandModel,
            job.model,
            job.brand
        ) || "-"
    );

    setText(
        "detailAsset",
        firstValue(
            job.assetNumber,
            job.assetCode,
            job.serialNumber
        ) || "-"
    );

    // ปัญหาที่แจ้ง
    setText(
        "detailProblem",
        firstValue(
            job.problemDetail,
            job.description,
            job.problem,
            job.issue,
            job.problemTitle
        ) || "-"
    );

    setText(
        "detailAdditional",
        firstValue(
            job.additionalDetail,
            job.additional,
            job.note,
            job.remark
        ) || "ไม่มีข้อมูลเพิ่มเติม"
    );

    // การมอบหมายงาน
    setText("assignedTechnician", technicianName);

    setText(
        "technicianAvatar",
        technicianName.charAt(0).toUpperCase()
    );

    setText(
        "assignedDate",
        formatDate(
            firstValue(
                job.assignedDate,
                job.assignmentDate,
                job.assignedAt
            )
        )
    );

    setText("sideStatus", status);

    // สีสถานะ
    const statusElement = document.getElementById("jobStatus");

    if (statusElement) {
        statusElement.className =
            "status-badge " + getStatusClass(status);
    }

    // ส่ง ID จริงไปหน้าติดตามงาน
    const updateButton = document.getElementById("updateStatusBtn");
    const actualJobId = getActualJobId(job) || getJobId(job);

    if (updateButton) {
        updateButton.href =
            "tracking-technician.html?id=" +
            encodeURIComponent(actualJobId);
    }

    renderPartsUsed(job);

    const detailContent = document.getElementById("detailContent");
    const emptyState = document.getElementById("emptyState");

    if (detailContent) detailContent.style.display = "block";
    if (emptyState) emptyState.style.display = "none";
}


// =====================================
// WITHDRAWAL IDENTITY
// =====================================

function isMyWithdrawal(item) {
    if (!item || typeof item !== "object") return false;

    const identity = getMyIdentity();

    const withdrawalIds = getNonEmptyValues([
        item.technicianId,
        item.assignedTechnicianId,
        item.techId
    ]);

    const withdrawalUsernames = getNonEmptyValues([
        item.technicianUsername,
        item.assignedTechnicianUsername,
        item.techUsername
    ]).map(normalizeUsername);

    // ถ้ามี ID ให้ตรวจด้วย ID เท่านั้น
    if (withdrawalIds.length > 0) {
        return identity.ids.some(id =>
            withdrawalIds.includes(id)
        );
    }

    // ข้อมูลเก่าที่ไม่มี ID ใช้ Username
    if (withdrawalUsernames.length > 0) {
        return identity.usernames.some(username =>
            withdrawalUsernames.includes(username)
        );
    }

    // ไม่มีข้อมูลผู้เบิก ไม่อนุญาตให้ดึงจากรายการส่วนกลาง
    return false;
}


// =====================================
// GET WITHDRAWALS FOR THIS JOB
// =====================================

function getJobWithdrawals(job) {
    if (!job) return [];

    const requestId = String(getActualJobId(job) || "").trim();
    const repairId = String(getJobId(job) || "").trim();

    // รายการที่ฝังอยู่ในใบแจ้งซ่อม
    const embedded = [
        ...(Array.isArray(job.partsUsed) ? job.partsUsed : []),
        ...(Array.isArray(job.partsHistory) ? job.partsHistory : [])
    ].filter(item => {
        if (!item || typeof item !== "object") return false;

        const hasIdentity = [
            item.technicianId,
            item.assignedTechnicianId,
            item.techId,
            item.technicianUsername,
            item.assignedTechnicianUsername,
            item.techUsername
        ].some(value =>
            value !== null &&
            value !== undefined &&
            String(value).trim() !== ""
        );

        // ถ้ามีข้อมูลผู้เบิก ต้องตรงกับช่างคนปัจจุบัน
        // ถ้าไม่มีข้อมูลผู้เบิก ใช้ความสัมพันธ์กับงานที่เปิดอยู่
        return hasIdentity ? isMyWithdrawal(item) : true;
    });

    // รายการจาก repairWithdrawals ส่วนกลาง
    const central = allWithdrawals.filter(item => {
        if (!item || typeof item !== "object") return false;

        const withdrawalRequestId = String(
            item.repairRequestId || ""
        ).trim();

        const withdrawalJobId = String(
            item.repairJobId ||
            item.repairId ||
            item.jobId ||
            item.ticketNumber ||
            ""
        ).trim();

        // ใช้ Request ID เป็นหลัก
        if (withdrawalRequestId) {
            return (
                requestId &&
                withdrawalRequestId === requestId &&
                isMyWithdrawal(item)
            );
        }

        // รองรับข้อมูลเก่าที่ไม่มี repairRequestId
        return (
            repairId &&
            withdrawalJobId === repairId &&
            isMyWithdrawal(item)
        );
    });

    // รวมรายการและป้องกันข้อมูลซ้ำ
    const combined = [...embedded, ...central];
    const unique = new Map();

    combined.forEach((item, index) => {
        if (!item || typeof item !== "object") return;

        const key = firstValue(
            item.id,
            [
                item.partId,
                item.partCode,
                item.quantity,
                item.createdAt || item.date,
                item.reason,
                index
            ].join("-")
        );

        if (!unique.has(key)) {
            unique.set(key, item);
        }
    });

    return [...unique.values()].sort((a, b) => {
        const dateA = new Date(
            a.createdAt || a.date || 0
        ).getTime() || 0;

        const dateB = new Date(
            b.createdAt || b.date || 0
        ).getTime() || 0;

        return dateB - dateA;
    });
}


// =====================================
// RENDER PARTS USED
// =====================================

function renderPartsUsed(job) {
    const detailContent = document.getElementById("detailContent");

    if (!detailContent) return;

    let container = document.getElementById("jobPartsUsed");

    if (!container) {
        container = document.createElement("section");
        container.id = "jobPartsUsed";
        container.className = "job-parts-used";
        detailContent.appendChild(container);
    }

    const withdrawals = getJobWithdrawals(job);

    if (withdrawals.length === 0) {
        container.innerHTML = `
            <div class="parts-used-heading">
                <div>
                    <h3>
                        <i class="fa-solid fa-box-open"></i>
                        อะไหล่ที่ใช้ในงานซ่อม
                    </h3>
                    <p>รายการอะไหล่ที่ช่างเบิกใช้กับงานนี้</p>
                </div>
                <span class="parts-used-count">0 รายการ</span>
            </div>

            <div class="parts-used-empty">
                <i class="fa-solid fa-box-open"></i>
                <p>ยังไม่มีการเบิกอะไหล่สำหรับงานนี้</p>
            </div>
        `;

        return;
    }

    const totalQuantity = withdrawals.reduce(
        (sum, item) => sum + (Number(item.quantity) || 0),
        0
    );

    container.innerHTML = `
        <div class="parts-used-heading">
            <div>
                <h3>
                    <i class="fa-solid fa-box-open"></i>
                    อะไหล่ที่ใช้ในงานซ่อม
                </h3>
                <p>รายการอะไหล่ที่ช่างเบิกใช้กับงานนี้</p>
            </div>

            <span class="parts-used-count">
                ${withdrawals.length} รายการ
            </span>
        </div>

        <div class="parts-used-summary">
            <div class="parts-used-summary-item">
                <span>จำนวนรายการเบิก</span>
                <strong>${withdrawals.length} รายการ</strong>
            </div>

            <div class="parts-used-summary-item">
                <span>จำนวนอะไหล่รวม</span>
                <strong>${totalQuantity.toLocaleString("th-TH")} ชิ้น</strong>
            </div>
        </div>

        <div class="parts-used-list">
            ${withdrawals.map(item => `
                <div class="parts-used-item">
                    <div class="parts-used-icon">
                        <i class="fa-solid fa-microchip"></i>
                    </div>

                    <div class="parts-used-info">
                        <strong>${escapeHTML(item.partName || "ไม่ระบุชื่ออะไหล่")}</strong>

                        <span>
                            รหัสอะไหล่: ${escapeHTML(item.partCode || "-")}
                        </span>

                        <span>
                            ผู้เบิก: ${escapeHTML(
                                item.technicianName ||
                                getTechnicianName(currentTechnician)
                            )}
                        </span>

                        <span>
                            วันที่เบิก: ${escapeHTML(
                                formatDate(item.createdAt || item.date)
                            )}
                        </span>

                        ${
                            item.reason
                                ? `<span>เหตุผล: ${escapeHTML(item.reason)}</span>`
                                : ""
                        }

                        <span>
                            สถานะ: ${escapeHTML(item.status || "เบิกสำเร็จ")}
                        </span>
                    </div>

                    <div class="parts-used-quantity">
                        <strong>${Number(item.quantity) || 0}</strong>
                        <span>ชิ้น</span>
                    </div>
                </div>
            `).join("")}
        </div>
    `;
}


// =====================================
// ESCAPE HTML
// =====================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}


// =====================================
// REPORTER ROLE
// =====================================

function getReporterRole(job) {
    const role = String(
        job.reporterRole ||
        job.reporterType ||
        job.userType ||
        job.userRole ||
        job.role ||
        ""
    ).toLowerCase();

    if (role === "teacher" || role === "staff") {
        return "ครู / บุคลากร";
    }

    if (
        role === "student" ||
        role === "user" ||
        role === "customer"
    ) {
        return "นักเรียน / นักศึกษา";
    }

    if (role === "admin") {
        return "ผู้ดูแลระบบ";
    }

    return role || "-";
}


// =====================================
// STATUS CLASS
// =====================================

function getStatusClass(status) {
    const value = normalizeStatus(status);

    if (isCompleted(status)) return "status-done";
    if (isRejected(status)) return "status-cancel";

    if (
        value.includes("กำลังซ่อม") ||
        value.includes("กำลังตรวจสอบ") ||
        value.includes("รออะไหล่") ||
        value.includes("รอลูกค้าอนุมัติ") ||
        value.includes("working") ||
        value.includes("in progress")
    ) {
        return "status-working";
    }

    return "status-waiting";
}


// =====================================
// EMPTY STATE
// =====================================

function showEmptyState() {
    const emptyState = document.getElementById("emptyState");
    const detailContent = document.getElementById("detailContent");

    if (emptyState) emptyState.style.display = "block";
    if (detailContent) detailContent.style.display = "none";
}


// =====================================
// SIDEBAR
// =====================================

function setupSidebar() {
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("sidebarOverlay");
    const menuToggle = document.getElementById("menuToggle");

    if (!sidebar || !overlay || !menuToggle) return;

    menuToggle.addEventListener("click", () => {
        sidebar.classList.toggle("open");
        overlay.classList.toggle("show");
    });

    overlay.addEventListener("click", closeSidebar);

    document.querySelectorAll(".nav-link, .bottom-link").forEach(link => {
        link.addEventListener("click", closeSidebar);
    });

    function closeSidebar() {
        sidebar.classList.remove("open");
        overlay.classList.remove("show");
    }
}


// =====================================
// LOGOUT
// =====================================

function setupLogout() {
    const logoutBtn = document.getElementById("logoutBtn");

    if (!logoutBtn) return;

    logoutBtn.addEventListener("click", event => {
        event.preventDefault();

        if (!confirm("คุณต้องการออกจากระบบใช่หรือไม่?")) {
            return;
        }

        localStorage.removeItem(SESSION_KEY);
        window.location.href = "login.html";
    });
}


// =====================================
// FORMAT DATE
// รองรับ ISO / DD/MM/YYYY / DD-MM-YYYY
// =====================================

function formatDate(value) {
    if (!value || value === "-") return "-";

    const rawValue = String(value).trim();

    if (!rawValue) return "-";

    const dateMatch = rawValue.match(
        /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/
    );

    if (dateMatch) {
        const day = Number(dateMatch[1]);
        const month = Number(dateMatch[2]) - 1;
        let year = Number(dateMatch[3]);

        if (year > 2400) year -= 543;

        const date = new Date(year, month, day);

        if (
            date.getFullYear() !== year ||
            date.getMonth() !== month ||
            date.getDate() !== day
        ) {
            return rawValue;
        }

        return formatDateObject(date);
    }

    const date = new Date(rawValue);

    if (Number.isNaN(date.getTime())) {
        return rawValue;
    }

    return formatDateObject(date);
}

function formatDateObject(date) {
    return date.toLocaleDateString("th-TH", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}


// =====================================
// SET TEXT
// =====================================

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent =
            value !== undefined &&
            value !== null &&
            value !== ""
                ? value
                : "-";
    }
}
