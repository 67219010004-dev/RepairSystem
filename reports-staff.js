
const STORAGE_KEY = "repairRequests";
const SESSION_KEY = "repairUser";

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
        "รออะไหล่"
    ],

    completed: [
        "ซ่อมเสร็จ",
        "ชำระเงินแล้ว",
        "ส่งมอบแล้ว",
        "เสร็จสิ้น",
        "เสร็จสิ้นแล้ว"
    ],

    rejected: [
        "ไม่รับซ่อม"
    ]
};

let repairData = [];
let filteredData = [];
let monthlyChart = null;
let statusChart = null;

// =========================================
// ตรวจสอบผู้ใช้งาน
// =========================================

function getCurrentUser() {
    let user = null;

    try {
        user = JSON.parse(
            sessionStorage.getItem(SESSION_KEY) ||
            localStorage.getItem(SESSION_KEY) ||
            "null"
        );
    } catch (error) {
        user = null;
    }

    if (!user || user.role !== "staff") {
        window.location.href = "login.html";
        return null;
    }

    return user;
}

const currentUser = getCurrentUser();

// =========================================
// อ่านข้อมูลจาก LocalStorage
// =========================================

function getRepairData() {
    try {
        const data = JSON.parse(
            localStorage.getItem(STORAGE_KEY) || "[]"
        );

        return Array.isArray(data) ? data : [];
    } catch (error) {
        console.error("ไม่สามารถอ่านข้อมูลแจ้งซ่อมได้", error);
        return [];
    }
}

// =========================================
// ดึงสถานะงาน
// =========================================

function getStatus(item) {
    return String(
        item.status ||
        item.repairStatus ||
        item.statusName ||
        item.currentStatus ||
        "รอดำเนินการ"
    ).trim();
}

// =========================================
// จัดกลุ่มสถานะ
// =========================================

function getStatusType(status) {
    if (STATUS.pending.includes(status)) return "pending";
    if (STATUS.working.includes(status)) return "working";
    if (STATUS.completed.includes(status)) return "completed";
    if (STATUS.rejected.includes(status)) return "rejected";

    return "other";
}

// =========================================
// ดึงข้อมูลวันที่
// =========================================

function getDate(item) {
    return (
        item.date ||
        item.createdAt ||
        item.repairDate ||
        item.requestDate ||
        item.created_date ||
        ""
    );
}

function parseDate(value) {
    if (!value) return null;

    const date = new Date(value);

    if (!isNaN(date.getTime())) {
        return date;
    }

    return null;
}

function formatDate(value) {
    const date = parseDate(value);

    if (!date) return "-";

    return date.toLocaleDateString("th-TH", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

// =========================================
// ดึงข้อมูลอื่น ๆ
// =========================================

function getJobNumber(item) {
    return (
        item.jobNo ||
        item.repairNo ||
        item.requestNo ||
        item.repairCode ||
        item.repairId ||
        item.id ||
        "-"
    );
}

function getReporter(item) {
    return (
        item.reporterName ||
        item.fullname ||
        item.userName ||
        item.username ||
        item.name ||
        "-"
    );
}

function getDevice(item) {
    return (
        item.deviceName ||
        item.equipment ||
        item.device ||
        item.computerName ||
        item.type ||
        "-"
    );
}

function getProblem(item) {
    return (
        item.problem ||
        item.problemDetail ||
        item.description ||
        item.symptom ||
        item.detail ||
        "-"
    );
}

function getTechnician(item) {
    return (
        item.technicianName ||
        item.technician ||
        item.assignedTechnician ||
        item.repairBy ||
        "-"
    );
}

// =========================================
// แสดงวันที่ด้านบน
// =========================================

function updateDate() {
    const dateElement = document.getElementById("currentDate");

    if (!dateElement) return;

    dateElement.textContent = new Date().toLocaleDateString("th-TH", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

// =========================================
// แสดงข้อมูล Staff
// =========================================

function updateProfile() {
    if (!currentUser) return;

    const nameElement = document.getElementById("staffName");
    const avatarElement = document.getElementById("userAvatar");

    const name =
        currentUser.fullname ||
        currentUser.name ||
        currentUser.username ||
        "เจ้าหน้าที่";

    if (nameElement) {
        nameElement.textContent = name;
    }

    if (avatarElement) {
        avatarElement.textContent = name.charAt(0).toUpperCase();
    }
}

// =========================================
// จำนวนคำขอแจ้งซ่อมใหม่ใน Sidebar
// ใช้เงื่อนไขเดียวกับ Dashboard
// =========================================

function updateRequestCount() {
    const requests = getRepairData();

    const newStatuses = [
        "รับเครื่องแล้ว",
        "กำลังตรวจสอบ",
        "รอตรวจสอบ",
        "แจ้งซ่อมใหม่",
        "รอดำเนินการ"
    ];

    const count = requests.filter(item => {
        const status = String(
            item.status ||
            item.repairStatus ||
            item.statusName ||
            ""
        ).trim();

        return newStatuses.includes(status);
    }).length;

    const badge = document.getElementById("requestCount");

    if (badge) {
        badge.textContent = count;
        badge.style.display = "inline-block";
    }
}

// =========================================
// โหลดข้อมูลรายงาน
// =========================================

function loadReports() {
    repairData = getRepairData();
    applyFilters();
    updateRequestCount();
}

// =========================================
// ตัวกรองข้อมูล
// =========================================

function applyFilters() {
    const startDate = document.getElementById("startDate")?.value || "";
    const endDate = document.getElementById("endDate")?.value || "";
    const statusFilter = document.getElementById("statusFilter")?.value || "all";
    const keyword = (
        document.getElementById("searchReport")?.value || ""
    ).trim().toLowerCase();

    filteredData = repairData.filter(item => {
        const status = getStatus(item);
        const date = parseDate(getDate(item));

        // กรองวันที่เริ่มต้น
        if (startDate) {
            if (!date) return false;

            const start = new Date(startDate);
            start.setHours(0, 0, 0, 0);

            if (date < start) return false;
        }

        // กรองวันที่สิ้นสุด
        if (endDate) {
            if (!date) return false;

            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);

            if (date > end) return false;
        }

        // กรองสถานะ
        if (statusFilter !== "all") {
            const type = getStatusType(status);

            if (statusFilter !== type && statusFilter !== status) {
                return false;
            }
        }

        // ค้นหาข้อมูล
        if (keyword) {
            const searchable = [
                getJobNumber(item),
                getReporter(item),
                getDevice(item),
                getProblem(item),
                getTechnician(item),
                status
            ].join(" ").toLowerCase();

            if (!searchable.includes(keyword)) {
                return false;
            }
        }

        return true;
    });

    updateStatistics();
    renderTable();
    updateCharts();
}

// =========================================
// สถิติรายงาน
// =========================================

function updateStatistics() {
    const total = filteredData.length;

    const pending = filteredData.filter(item =>
        getStatusType(getStatus(item)) === "pending"
    ).length;

    const working = filteredData.filter(item =>
        getStatusType(getStatus(item)) === "working"
    ).length;

    const completed = filteredData.filter(item =>
        getStatusType(getStatus(item)) === "completed"
    ).length;

    setText("totalJobs", total);
    setText("pendingJobs", pending);
    setText("workingJobs", working);
    setText("completedJobs", completed);
}

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value;
    }
}

// =========================================
// แสดงตารางรายงาน
// =========================================

function renderTable() {
    const tableElement = document.getElementById("reportTable");

    if (!tableElement) return;

    const tbody = tableElement.tagName === "TBODY"
        ? tableElement
        : tableElement.querySelector("tbody");

    if (!tbody) return;

    setText("resultCount", filteredData.length);

    if (filteredData.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="empty-state">
                    <i class="fa-solid fa-folder-open"></i>
                    <p>ไม่พบข้อมูลรายงาน</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = filteredData.map((item, index) => {
        const status = getStatus(item);
        const statusType = getStatusType(status);

        return `
            <tr>
                <td>${index + 1}</td>
                <td>${escapeHTML(getJobNumber(item))}</td>
                <td>${escapeHTML(formatDate(getDate(item)))}</td>
                <td>${escapeHTML(getReporter(item))}</td>
                <td>${escapeHTML(getDevice(item))}</td>
                <td>${escapeHTML(getTechnician(item))}</td>
                <td>
                    <span class="status-label status-${statusType}">
                        ${escapeHTML(status)}
                    </span>
                </td>
                <td>${escapeHTML(getProblem(item))}</td>
            </tr>
        `;
    }).join("");
}

// =========================================
// ป้องกัน HTML แปลกปลอมในข้อมูล
// =========================================

function escapeHTML(value) {
    return String(value ?? "-").replace(/[&<>"']/g, char => {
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

// =========================================
// กราฟรายงานรายเดือน
// =========================================

function updateCharts() {
    if (typeof Chart === "undefined") return;

    updateMonthlyChart();
    updateStatusChart();
}

function updateMonthlyChart() {
    const canvas = document.getElementById("monthlyChart");

    if (!canvas) return;

    const months = [
        "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.",
        "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.",
        "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."
    ];

    const now = new Date();
    const labels = [];
    const values = [];

    for (let i = 5; i >= 0; i--) {
        const date = new Date(
            now.getFullYear(),
            now.getMonth() - i,
            1
        );

        labels.push(months[date.getMonth()]);

        const count = filteredData.filter(item => {
            const itemDate = parseDate(getDate(item));

            return itemDate &&
                itemDate.getMonth() === date.getMonth() &&
                itemDate.getFullYear() === date.getFullYear();
        }).length;

        values.push(count);
    }

    if (monthlyChart) {
        monthlyChart.destroy();
    }

    monthlyChart = new Chart(canvas, {
        type: "bar",
        data: {
            labels,
            datasets: [{
                label: "จำนวนงานแจ้งซ่อม",
                data: values,
                backgroundColor: "#3978e8",
                borderRadius: 7,
                maxBarThickness: 38
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0
                    }
                }
            }
        }
    });
}

// =========================================
// กราฟแสดงสถานะงาน
// =========================================

function updateStatusChart() {
    const canvas = document.getElementById("statusChart");

    if (!canvas) return;

    const pending = filteredData.filter(item =>
        getStatusType(getStatus(item)) === "pending"
    ).length;

    const working = filteredData.filter(item =>
        getStatusType(getStatus(item)) === "working"
    ).length;

    const completed = filteredData.filter(item =>
        getStatusType(getStatus(item)) === "completed"
    ).length;

    const rejected = filteredData.filter(item =>
        getStatusType(getStatus(item)) === "rejected"
    ).length;

    if (statusChart) {
        statusChart.destroy();
    }

    statusChart = new Chart(canvas, {
        type: "doughnut",
        data: {
            labels: [
                "รอดำเนินการ",
                "กำลังดำเนินการ",
                "เสร็จสิ้น",
                "ไม่รับซ่อม"
            ],
            datasets: [{
                data: [pending, working, completed, rejected],
                backgroundColor: [
                    "#f4a340",
                    "#3978e8",
                    "#26a269",
                    "#e05252"
                ],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: "bottom"
                }
            }
        }
    });
}

// =========================================
// ล้างตัวกรอง
// =========================================

function resetFilters() {
    const startDate = document.getElementById("startDate");
    const endDate = document.getElementById("endDate");
    const statusFilter = document.getElementById("statusFilter");
    const searchReport = document.getElementById("searchReport");

    if (startDate) startDate.value = "";
    if (endDate) endDate.value = "";
    if (statusFilter) statusFilter.value = "all";
    if (searchReport) searchReport.value = "";

    applyFilters();
}

// =========================================
// ปุ่มและตัวกรอง
// =========================================

document.getElementById("startDate")?.addEventListener("change", applyFilters);
document.getElementById("endDate")?.addEventListener("change", applyFilters);
document.getElementById("statusFilter")?.addEventListener("change", applyFilters);
document.getElementById("searchReport")?.addEventListener("input", applyFilters);

document.getElementById("resetFilter")?.addEventListener("click", resetFilters);

document.getElementById("printReport")?.addEventListener("click", () => {
    window.print();
});

// =========================================
// Sidebar สำหรับหน้าจอมือถือ
// =========================================

const sidebar = document.getElementById("sidebar");
const menuToggle = document.getElementById("menuToggle");
const sidebarOverlay = document.getElementById("sidebarOverlay");

menuToggle?.addEventListener("click", () => {
    sidebar?.classList.toggle("open");
    sidebarOverlay?.classList.toggle("show");
});

sidebarOverlay?.addEventListener("click", () => {
    sidebar?.classList.remove("open");
    sidebarOverlay?.classList.remove("show");
});

// =========================================
// ปุ่มโปรไฟล์
// =========================================

document.getElementById("profileBtn")?.addEventListener("click", () => {
    window.location.href = "profile-staff.html";
});

// =========================================
// ออกจากระบบ
// =========================================

document.getElementById("logoutBtn")?.addEventListener("click", () => {
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_KEY);

    window.location.href = "login.html";
});

// =========================================
// อัปเดตเมื่อข้อมูล LocalStorage เปลี่ยน
// =========================================

window.addEventListener("storage", event => {
    if (event.key === STORAGE_KEY) {
        loadReports();
    }
});

// =========================================
// เริ่มต้นระบบ
// =========================================

if (currentUser) {
    updateDate();
    updateProfile();
    loadReports();
}
