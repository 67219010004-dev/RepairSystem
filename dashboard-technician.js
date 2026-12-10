
/* =====================================================
   RepairSystem - TECHNICIAN DASHBOARD
   Dashboard ช่างเทคนิค
   เชื่อมข้อมูลกลาง repairRequests
   แยกงานตามบัญชีช่างแต่ละคน
===================================================== */

const STORAGE_KEY = "repairRequests";
const SESSION_KEY = "repairUser";
const TECHNICIAN_KEY = "repairTechnicians";
const WITHDRAWAL_KEY = "repairWithdrawals";

let currentUser = null;
let currentTechnician = null;
let myJobs = [];
let allWithdrawals = [];
let statusChart = null;

// =====================================================
// INITIALIZE
// =====================================================

document.addEventListener("DOMContentLoaded", () => {
    if (!checkLogin()) return;

    setCurrentDate();
    setupEvents();
    loadDashboard();

    window.addEventListener("storage", event => {
        const watchedKeys = [
            STORAGE_KEY,
            SESSION_KEY,
            TECHNICIAN_KEY,
            WITHDRAWAL_KEY
        ];

        if (watchedKeys.includes(event.key) || event.key === null) {
            if (!checkLogin()) return;
            loadDashboard();
        }
    });

    window.addEventListener("focus", refreshDashboard);
    window.addEventListener("pageshow", refreshDashboard);
});

// =====================================================
// STORAGE
// =====================================================

function getStorage(key) {
    try {
        const data = JSON.parse(localStorage.getItem(key));
        return Array.isArray(data) ? data : [];
    } catch (error) {
        console.error(`อ่านข้อมูล ${key} ไม่สำเร็จ`, error);
        return [];
    }
}

function validValue(value) {
    return value !== undefined &&
        value !== null &&
        String(value).trim() !== "";
}

function clean(value) {
    if (value === undefined || value === null) return "";
    if (typeof value === "object") return "";
    return String(value).trim();
}

function firstValue(...values) {
    for (const value of values) {
        const result = clean(value);
        if (result) return result;
    }
    return "";
}

function normalize(value) {
    return clean(value).toLowerCase();
}

// =====================================================
// LOGIN
// =====================================================

function checkLogin() {
    const session = localStorage.getItem(SESSION_KEY);

    if (!session) {
        currentUser = null;
        currentTechnician = null;
        window.location.href = "login.html";
        return false;
    }

    try {
        currentUser = JSON.parse(session);
    } catch (error) {
        localStorage.removeItem(SESSION_KEY);
        currentUser = null;
        currentTechnician = null;
        window.location.href = "login.html";
        return false;
    }

    const role = normalize(currentUser?.role);

    if (!["technician", "tech"].includes(role)) {
        currentUser = null;
        currentTechnician = null;
        window.location.href = "login.html";
        return false;
    }

    const technicians = getStorage(TECHNICIAN_KEY);

    const sessionUsernames = [
        currentUser.username,
        currentUser.technicianUsername
    ].filter(validValue).map(normalize);

    const sessionIds = [
        currentUser.technicianId,
        currentUser.techId,
        currentUser.userId,
        currentUser.id
    ].filter(validValue).map(String);

    // ค้นหาจาก Username ก่อน เพื่อรองรับกรณี ID
    // ของบัญชีผู้ใช้ไม่ตรงกับ ID ในทะเบียนช่าง
    currentTechnician = technicians.find(tech => {
        const usernames = [
            tech.username,
            tech.technicianUsername,
            tech.techUsername
        ].filter(validValue).map(normalize);

        return sessionUsernames.some(username =>
            usernames.includes(username)
        );
    }) || null;

    // หากไม่พบด้วย Username จึงค้นหาด้วย ID
    if (!currentTechnician) {
        currentTechnician = technicians.find(tech => {
            const ids = [
                tech.technicianId,
                tech.techId,
                tech.id,
                tech.userId,
                tech.code
            ].filter(validValue).map(String);

            return sessionIds.some(id => ids.includes(id));
        }) || null;
    }

    updateProfile();
    return true;
}

function refreshDashboard() {
    if (!currentUser) return;
    if (!checkLogin()) return;

    loadDashboard();
}

// =====================================================
// TECHNICIAN IDENTITY
// =====================================================

function getTechnicianId() {
    return firstValue(
        currentTechnician?.technicianId,
        currentTechnician?.techId,
        currentTechnician?.id,
        currentTechnician?.userId,
        currentTechnician?.code,
        currentUser?.technicianId,
        currentUser?.techId
    );
}

function getTechnicianUsername() {
    return firstValue(
        currentTechnician?.username,
        currentTechnician?.technicianUsername,
        currentTechnician?.techUsername,
        currentUser?.username,
        currentUser?.technicianUsername
    );
}

function getTechnicianName() {
    return firstValue(
        currentTechnician?.fullName,
        currentTechnician?.fullname,
        currentTechnician?.technicianName,
        currentTechnician?.name,
        currentUser?.fullName,
        currentUser?.fullname,
        currentUser?.username
    ) || "ช่างเทคนิค";
}

// =====================================================
// PROFILE
// =====================================================

function updateProfile() {
    const name = getTechnicianName();

    setText("staffName", name);
    setText("welcomeName", name);

    const avatar = document.getElementById("userAvatar");

    if (avatar) {
        avatar.textContent = name.charAt(0).toUpperCase();
    }
}

// =====================================================
// DATE
// =====================================================

function setCurrentDate() {
    const now = new Date();

    const dateText = now.toLocaleDateString("th-TH", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });

    setText("currentDate", dateText);
    setText("welcomeDate", dateText);
}

// =====================================================
// ASSIGNMENT IDENTITY
// =====================================================

function getAssignedIdentity(job) {
    const technicianObject =
        job.technician && typeof job.technician === "object"
            ? job.technician : {};

    const assignedTechnicianObject =
        job.assignedTechnician &&
        typeof job.assignedTechnician === "object"
            ? job.assignedTechnician : {};

    const assignedToObject =
        job.assignedTo && typeof job.assignedTo === "object"
            ? job.assignedTo : {};

    const repairTechnicianObject =
        job.repairTechnician &&
        typeof job.repairTechnician === "object"
            ? job.repairTechnician : {};

    const ids = [
        job.technicianId,
        job.assignedTechnicianId,
        job.assignedToId,
        job.techId,

        technicianObject.technicianId,
        technicianObject.techId,
        technicianObject.id,
        technicianObject.userId,

        assignedTechnicianObject.technicianId,
        assignedTechnicianObject.techId,
        assignedTechnicianObject.id,
        assignedTechnicianObject.userId,

        assignedToObject.technicianId,
        assignedToObject.techId,
        assignedToObject.id,
        assignedToObject.userId,

        repairTechnicianObject.technicianId,
        repairTechnicianObject.techId,
        repairTechnicianObject.id,
        repairTechnicianObject.userId
    ].filter(validValue).map(String);

    const usernames = [
        job.technicianUsername,
        job.assignedTechnicianUsername,
        job.assignedToUsername,
        job.techUsername,

        technicianObject.username,
        technicianObject.technicianUsername,

        assignedTechnicianObject.username,
        assignedTechnicianObject.technicianUsername,

        assignedToObject.username,
        assignedToObject.technicianUsername,

        repairTechnicianObject.username,
        repairTechnicianObject.technicianUsername,

        // Staff รุ่นปัจจุบันบันทึก assignedTo เป็น Username
        typeof job.assignedTo === "string" ? job.assignedTo : ""
    ].filter(validValue).map(normalize);

    return { ids, usernames };
}

// =====================================================
// CHECK ASSIGNED JOB
// =====================================================

function isMyJob(job) {
    if (!job || !currentUser) return false;

    const myId = getTechnicianId();
    const myUsername = normalize(getTechnicianUsername());

    const assigned = getAssignedIdentity(job);

    // ถ้ามีรหัสช่างในงาน ต้องตรงกับรหัสช่างปัจจุบัน
    // ไม่ใช้ Username มาลบล้างกรณี ID ไม่ตรงกัน
    if (assigned.ids.length > 0) {
        return Boolean(
            myId && assigned.ids.includes(String(myId))
        );
    }

    // ใช้ Username เฉพาะกรณีไม่มี ID การมอบหมาย
    if (assigned.usernames.length > 0) {
        return Boolean(
            myUsername && assigned.usernames.includes(myUsername)
        );
    }

    // ไม่จับคู่ด้วยชื่อช่าง เพราะชื่ออาจซ้ำกันได้
    return false;
}

// =====================================================
// LOAD DASHBOARD
// =====================================================

function loadDashboard() {
    const requests = getStorage(STORAGE_KEY);

    allWithdrawals = getStorage(WITHDRAWAL_KEY);

    // ใช้เฉพาะงานที่มอบหมายให้ช่างบัญชีปัจจุบัน
    myJobs = requests.filter(isMyJob);

    updateStatistics();
    updateSidebarCount();
    updatePriorityTasks();
    updateStatusChart();
    updateRecentJobs();
    updatePerformance();
    updateNotifications();
    updateActivities();
    updateTodayJobs();
    updatePartsAlert();
}

// =====================================================
// JOB INFORMATION
// =====================================================

function getStatus(job) {
    return firstValue(
        job.status,
        job.repairStatus,
        job.currentStatus,
        job.workStatus,
        job.statusName
    ) || "รอดำเนินการ";
}

function getJobId(job) {
    return firstValue(
        job.repairCode,
        job.repairId,
        job.jobNo,
        job.repairNo,
        job.requestNo,
        job.jobNumber,
        job.ticketNumber,
        job.id
    ) || "-";
}

function getDevice(job) {
    return firstValue(
        job.deviceType,
        job.deviceName,
        job.device,
        job.equipment,
        job.computerName,
        job.productName,
        job.equipmentName
    ) || "-";
}

function getProblem(job) {
    return firstValue(
        job.problemTitle,
        job.problem,
        job.problemDetail,
        job.description,
        job.issue,
        job.repairDetail,
        job.detail
    ) || "-";
}

function getReporter(job) {
    return firstValue(
        job.reporterName,
        job.reporter,
        job.customerName,
        job.requesterName,
        job.studentName,
        job.fullname,
        job.fullName,
        job.username
    ) || "-";
}

function getJobDate(job) {
    return firstValue(
        job.createdAt,
        job.date,
        job.requestDate,
        job.createdDate,
        job.timestamp,
        job.assignedAt
    );
}

function getLastUpdated(job) {
    return firstValue(
        job.updatedAt,
        job.lastUpdated,
        job.statusUpdatedAt,
        job.assignmentUpdatedAt,
        job.assignedAt,
        getJobDate(job)
    );
}

// =====================================================
// STATUS NORMALIZATION
// =====================================================

function normalizeStatus(status) {
    const value = normalize(status);

    if ([
        "ซ่อมเสร็จ",
        "ซ่อมเสร็จแล้ว",
        "เสร็จสิ้น",
        "เสร็จสิ้นแล้ว",
        "completed",
        "complete",
        "done",
        "closed",
        "ชำระเงินแล้ว",
        "ส่งมอบแล้ว",
        "ปิดงาน"
    ].includes(value)) {
        return "completed";
    }

    if ([
        "ไม่รับซ่อม",
        "ยกเลิก",
        "ยกเลิกงาน",
        "rejected",
        "cancelled",
        "canceled"
    ].includes(value)) {
        return "rejected";
    }

    if ([
        "กำลังซ่อม",
        "กำลังตรวจสอบ",
        "รอลูกค้าอนุมัติ",
        "รออะไหล่",
        "working",
        "in progress",
        "in_progress",
        "waiting parts",
        "waiting for parts",
        "parts pending"
    ].includes(value)) {
        return "working";
    }

    if ([
        "รอตรวจสอบ",
        "แจ้งซ่อมใหม่",
        "รอดำเนินการ",
        "รับเครื่องแล้ว",
        "pending",
        "waiting",
        "new"
    ].includes(value)) {
        return "pending";
    }

    return "other";
}

function isCompleted(status) {
    return normalizeStatus(status) === "completed";
}

function isRejected(status) {
    return normalizeStatus(status) === "rejected";
}

function isWorking(status) {
    return normalizeStatus(status) === "working";
}

function isWaitingParts(status) {
    const value = normalize(status);

    return [
        "รออะไหล่",
        "waiting parts",
        "waiting for parts",
        "parts pending"
    ].includes(value);
}

function isWaiting(status) {
    return normalizeStatus(status) === "pending";
}

function isUnfinished(job) {
    const type = normalizeStatus(getStatus(job));
    return type !== "completed" && type !== "rejected";
}

// =====================================================
// STATISTICS
// =====================================================

function updateStatistics() {
    const total = myJobs.length;

    const pending = myJobs.filter(job =>
        normalizeStatus(getStatus(job)) === "pending"
    ).length;

    const working = myJobs.filter(job =>
        normalizeStatus(getStatus(job)) === "working"
    ).length;

    const completed = myJobs.filter(job =>
        normalizeStatus(getStatus(job)) === "completed"
    ).length;

    setText("totalJobs", total);
    setText("pendingJobs", pending);
    setText("workingJobs", working);
    setText("completedJobs", completed);
}

// =====================================================
// SIDEBAR COUNT
// =====================================================

function updateSidebarCount() {
    setText("sidebarJobCount", myJobs.length);
}

// =====================================================
// PRIORITY TASKS
// =====================================================

function updatePriorityTasks() {
    const container = document.getElementById("priorityTasks");
    if (!container) return;

    const jobs = myJobs
        .filter(isUnfinished)
        .sort((a, b) => getTime(getLastUpdated(b)) - getTime(getLastUpdated(a)))
        .slice(0, 5);

    if (jobs.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fa-regular fa-circle-check"></i>
                <p>ไม่มีงานที่ต้องดำเนินการ</p>
            </div>
        `;
        return;
    }

    container.innerHTML = jobs.map(job => `
        <div class="priority-item">
            <div class="priority-mark">
                <i class="fa-solid fa-screwdriver-wrench"></i>
            </div>

            <div class="priority-info">
                <strong>${escapeHTML(getDevice(job))}</strong>
                <span>
                    ${escapeHTML(getJobId(job))}
                    · ${escapeHTML(getProblem(job))}
                </span>
            </div>

            <span class="priority-status">
                ${escapeHTML(getStatus(job))}
            </span>
        </div>
    `).join("");
}

// =====================================================
// STATUS CHART
// =====================================================

function updateStatusChart() {
    const canvas = document.getElementById("statusChart");

    const pending = myJobs.filter(job =>
        normalizeStatus(getStatus(job)) === "pending"
    ).length;

    const working = myJobs.filter(job =>
        normalizeStatus(getStatus(job)) === "working"
    ).length;

    const completed = myJobs.filter(job =>
        normalizeStatus(getStatus(job)) === "completed"
    ).length;

    const rejected = myJobs.filter(job =>
        normalizeStatus(getStatus(job)) === "rejected"
    ).length;

    const other = myJobs.filter(job =>
        normalizeStatus(getStatus(job)) === "other"
    ).length;

    setText("chartTotal", myJobs.length);
    setText("chartPending", pending);
    setText("chartWorking", working);
    setText("chartCompleted", completed);

    if (!canvas || typeof Chart === "undefined") return;

    if (statusChart) {
        statusChart.destroy();
        statusChart = null;
    }

    statusChart = new Chart(canvas, {
        type: "doughnut",

        data: {
            labels: [
                "รอดำเนินการ",
                "กำลังดำเนินการ",
                "ซ่อมเสร็จแล้ว",
                "ไม่รับซ่อม / ยกเลิก",
                "สถานะอื่น ๆ"
            ],

            datasets: [{
                data: [
                    pending,
                    working,
                    completed,
                    rejected,
                    other
                ],

                backgroundColor: [
                    "#F2A43A",
                    "#3478DF",
                    "#20AD78",
                    "#E45B66",
                    "#A3ADBC"
                ],

                borderWidth: 0,
                hoverOffset: 5,
                spacing: 2
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "72%",

            plugins: {
                legend: {
                    display: false
                },

                tooltip: {
                    enabled: true,
                    backgroundColor: "#24334b",
                    padding: 10,

                    titleFont: {
                        family: "Prompt"
                    },

                    bodyFont: {
                        family: "Prompt"
                    },

                    callbacks: {
                        label: function(context) {
                            return ` ${context.label}: ${context.raw} งาน`;
                        }
                    }
                }
            },

            layout: {
                padding: 5
            }
        }
    });
}

// =====================================================
// RECENT JOBS
// =====================================================

function updateRecentJobs() {
    const tbody = document.getElementById("recentJobs");
    if (!tbody) return;

    const jobs = [...myJobs]
        .sort((a, b) =>
            getTime(getJobDate(b)) - getTime(getJobDate(a))
        )
        .slice(0, 5);

    if (jobs.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="empty-cell">
                    ยังไม่มีรายการงานซ่อม
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = jobs.map(job => {
        const status = getStatus(job);

        return `
            <tr>
                <td class="job-id">${escapeHTML(getJobId(job))}</td>
                <td>${escapeHTML(getDevice(job))}</td>
                <td>${escapeHTML(getProblem(job))}</td>
                <td>${formatDate(getJobDate(job))}</td>
                <td>
                    <span class="status-pill ${getStatusClass(status)}">
                        ${escapeHTML(status)}
                    </span>
                </td>
            </tr>
        `;
    }).join("");
}

// =====================================================
// STATUS CLASS
// =====================================================

function getStatusClass(status) {
    const type = normalizeStatus(status);

    if (type === "completed") return "status-completed";
    if (type === "working") return "status-working";
    if (type === "rejected") return "status-other";

    return "status-pending";
}

// =====================================================
// COMPLETION DATE
// =====================================================

function getCompletionDate(job) {
    const explicitDate = firstValue(
        job.completedAt,
        job.finishedAt,
        job.completionDate,
        job.deliveredAt
    );

    if (explicitDate) return explicitDate;

    // ตรวจสอบประวัติสถานะจากรายการล่าสุดย้อนหลัง
    if (Array.isArray(job.statusHistory)) {
        const history = [...job.statusHistory].reverse();

        const completedEvent = history.find(item =>
            isCompleted(
                firstValue(item.status, item.repairStatus, item.newStatus)
            )
        );

        if (completedEvent) {
            return firstValue(
                completedEvent.updatedAt,
                completedEvent.createdAt,
                completedEvent.date
            );
        }
    }

    // ใช้ updatedAt ได้เฉพาะงานที่สถานะปัจจุบันเสร็จแล้ว
    if (isCompleted(getStatus(job))) {
        return firstValue(job.updatedAt, job.lastUpdated);
    }

    return "";
}

// =====================================================
// PERFORMANCE
// =====================================================

function updatePerformance() {
    const completed = myJobs.filter(job =>
        isCompleted(getStatus(job))
    ).length;

    const unfinished = myJobs.filter(isUnfinished).length;

    const waitingParts = myJobs.filter(job =>
        isWaitingParts(getStatus(job))
    ).length;

    const now = new Date();

    const monthlyCompleted = myJobs.filter(job => {
        const completionDate = parseDate(getCompletionDate(job));

        return completionDate &&
            completionDate.getMonth() === now.getMonth() &&
            completionDate.getFullYear() === now.getFullYear();
    }).length;

    setText("monthlyCompleted", `${monthlyCompleted} งาน`);
    setText("unfinishedJobs", `${unfinished} งาน`);
    setText("waitingParts", `${waitingParts} งาน`);
}

// =====================================================
// NOTIFICATIONS
// =====================================================

function updateNotifications() {
    const container = document.getElementById("notificationList");
    if (!container) return;

    const notifications = [];

    myJobs.forEach(job => {
        const status = getStatus(job);

        if (isWaitingParts(status)) {
            notifications.push({
                icon: "fa-box-open",
                title: `งาน ${getJobId(job)} กำลังรออะไหล่`,
                detail: getDevice(job),
                date: getLastUpdated(job)
            });
        } else if (isWaiting(status)) {
            notifications.push({
                icon: "fa-clock",
                title: `งาน ${getJobId(job)} รอดำเนินการ`,
                detail: getDevice(job),
                date: getLastUpdated(job)
            });
        }
    });

    notifications.sort((a, b) =>
        getTime(b.date) - getTime(a.date)
    );

    if (notifications.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                ไม่มีการแจ้งเตือนในขณะนี้
            </div>
        `;
        return;
    }

    container.innerHTML = notifications.slice(0, 5).map(item => `
        <div class="notification-item">
            <div class="notification-icon">
                <i class="fa-solid ${item.icon}"></i>
            </div>

            <div class="notification-info">
                <strong>${escapeHTML(item.title)}</strong>
                <span>${escapeHTML(item.detail)}</span>
            </div>
        </div>
    `).join("");
}

// =====================================================
// ACTIVITIES
// =====================================================

function getLatestActivity(job) {
    if (Array.isArray(job.statusHistory) && job.statusHistory.length > 0) {
        const history = [...job.statusHistory].sort((a, b) =>
            getTime(b.updatedAt || b.createdAt || b.date) -
            getTime(a.updatedAt || a.createdAt || a.date)
        );

        const latest = history[0];

        return {
            status: firstValue(latest.status, latest.repairStatus, latest.newStatus)
                || getStatus(job),
            date: firstValue(latest.updatedAt, latest.createdAt, latest.date)
                || getLastUpdated(job)
        };
    }

    return {
        status: getStatus(job),
        date: getLastUpdated(job)
    };
}

function updateActivities() {
    const container = document.getElementById("activityList");
    if (!container) return;

    const activities = myJobs.map(job => {
        const activity = getLatestActivity(job);

        return {
            job,
            status: activity.status,
            date: activity.date
        };
    }).sort((a, b) =>
        getTime(b.date) - getTime(a.date)
    ).slice(0, 5);

    if (activities.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                ยังไม่มีกิจกรรม
            </div>
        `;
        return;
    }

    container.innerHTML = activities.map(item => `
        <div class="activity-item">
            <div class="activity-dot"></div>

            <div class="activity-info">
                <strong>
                    งาน ${escapeHTML(getJobId(item.job))}
                    ${escapeHTML(item.status)}
                </strong>

                <span>${formatDateTime(item.date)}</span>
            </div>
        </div>
    `).join("");
}

// =====================================================
// TODAY JOBS
// =====================================================

function isToday(value) {
    const date = parseDate(value);
    if (!date) return false;

    const today = new Date();

    return date.getDate() === today.getDate() &&
        date.getMonth() === today.getMonth() &&
        date.getFullYear() === today.getFullYear();
}

function updateTodayJobs() {
    const container = document.getElementById("todayJobs");
    if (!container) return;

    const jobs = myJobs.filter(job => {
        const dates = [
            getJobDate(job),
            job.updatedAt,
            job.lastUpdated,
            job.assignedAt,
            job.statusUpdatedAt
        ];

        return dates.some(isToday);
    });

    if (jobs.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fa-regular fa-calendar"></i>
                <p>ไม่มีงานที่มีความเคลื่อนไหววันนี้</p>
            </div>
        `;
        return;
    }

    container.innerHTML = jobs.map(job => `
        <div class="extra-job-item">
            <div class="extra-job-icon">
                <i class="fa-solid fa-laptop"></i>
            </div>

            <div class="extra-job-info">
                <strong>${escapeHTML(getDevice(job))}</strong>
                <span>
                    ${escapeHTML(getJobId(job))}
                    · ${escapeHTML(getStatus(job))}
                </span>
            </div>

            <span class="extra-job-status blue">วันนี้</span>
        </div>
    `).join("");
}

// =====================================================
// PARTS ALERT
// =====================================================

function updatePartsAlert() {
    const container = document.getElementById("partsAlertList");
    if (!container) return;

    const jobs = myJobs.filter(job =>
        isWaitingParts(getStatus(job))
    );

    if (jobs.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-box-open"></i>
                <p>ไม่มีงานที่รออะไหล่</p>
            </div>
        `;
        return;
    }

    container.innerHTML = jobs.map(job => `
        <div class="extra-job-item">
            <div class="extra-job-icon parts">
                <i class="fa-solid fa-box-open"></i>
            </div>

            <div class="extra-job-info">
                <strong>${escapeHTML(getDevice(job))}</strong>
                <span>
                    ${escapeHTML(getJobId(job))}
                    · ${escapeHTML(getProblem(job))}
                </span>
            </div>

            <span class="extra-job-status">รออะไหล่</span>
        </div>
    `).join("");
}

// =====================================================
// DATE PARSER
// =====================================================

function parseDate(value) {
    if (!value) return null;

    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : value;
    }

    const text = String(value).trim();
    if (!text) return null;

    // รองรับ DD/MM/YYYY และ DD-MM-YYYY
    const thaiDate = text.match(
        /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/
    );

    if (thaiDate) {
        let day = Number(thaiDate[1]);
        let month = Number(thaiDate[2]);
        let year = Number(thaiDate[3]);

        if (year > 2400) year -= 543;

        const date = new Date(
            year,
            month - 1,
            day,
            Number(thaiDate[4] || 0),
            Number(thaiDate[5] || 0),
            Number(thaiDate[6] || 0)
        );

        if (
            date.getFullYear() !== year ||
            date.getMonth() !== month - 1 ||
            date.getDate() !== day
        ) {
            return null;
        }

        return date;
    }

    const date = new Date(text);

    return Number.isNaN(date.getTime()) ? null : date;
}

function getTime(value) {
    const date = parseDate(value);
    return date ? date.getTime() : 0;
}

function formatDate(value) {
    const date = parseDate(value);
    if (!date) return "-";

    return date.toLocaleDateString("th-TH", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

function formatDateTime(value) {
    const date = parseDate(value);
    if (!date) return "-";

    return date.toLocaleString("th-TH", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

// =====================================================
// HTML SECURITY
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

// =====================================================
// SET TEXT
// =====================================================

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value ?? "";
    }
}

// =====================================================
// SIDEBAR
// =====================================================

function setupEvents() {
    document.getElementById("menuToggle")
        ?.addEventListener("click", openSidebar);

    document.getElementById("sidebarOverlay")
        ?.addEventListener("click", closeSidebar);

    document.getElementById("logoutBtn")
        ?.addEventListener("click", logout);

    document.querySelectorAll("#sidebar a").forEach(link => {
        link.addEventListener("click", closeSidebar);
    });
}

function openSidebar() {
    document.getElementById("sidebar")
        ?.classList.add("open");

    document.getElementById("sidebarOverlay")
        ?.classList.add("show");
}

function closeSidebar() {
    document.getElementById("sidebar")
        ?.classList.remove("open");

    document.getElementById("sidebarOverlay")
        ?.classList.remove("show");
}

// =====================================================
// LOGOUT
// =====================================================

function logout() {
    const confirmLogout = confirm(
        "คุณต้องการออกจากระบบใช่หรือไม่?"
    );

    if (!confirmLogout) return;

    localStorage.removeItem(SESSION_KEY);
    window.location.href = "login.html";
}
