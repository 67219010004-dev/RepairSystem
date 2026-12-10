
const REPAIR_KEY = "repairRequests";
const USER_KEY = "registeredUsers";
const TECHNICIAN_KEY = "repairTechnicians";
const PART_KEY = "repairParts";
const SESSION_KEY = "repairUser";

const COMPLETED_STATUSES = [
    "ซ่อมเสร็จ",
    "ชำระเงินแล้ว",
    "ส่งมอบแล้ว",
    "เสร็จสิ้น",
    "เสร็จสิ้นแล้ว"
];

const WORKING_STATUSES = [
    "กำลังตรวจสอบ",
    "รอลูกค้าอนุมัติ",
    "กำลังซ่อม",
    "รออะไหล่"
];

const PENDING_STATUSES = [
    "แจ้งซ่อมใหม่",
    "รอตรวจสอบ",
    "รอดำเนินการ",
    "รับเครื่องแล้ว"
];

const STATUS_COLORS = {
    "แจ้งซ่อมใหม่": "#f2ad51",
    "รอตรวจสอบ": "#f2ad51",
    "รอดำเนินการ": "#f2ad51",
    "รับเครื่องแล้ว": "#f2ad51",
    "กำลังตรวจสอบ": "#3985e8",
    "รอลูกค้าอนุมัติ": "#8868dc",
    "กำลังซ่อม": "#8065d6",
    "รออะไหล่": "#e99a37",
    "ซ่อมเสร็จ": "#35ae77",
    "ชำระเงินแล้ว": "#269b83",
    "ส่งมอบแล้ว": "#27945d",
    "เสร็จสิ้น": "#27945d",
    "เสร็จสิ้นแล้ว": "#27945d",
    "ไม่รับซ่อม": "#dc6268"
};

let allRepairs = [];
let filteredRepairs = [];

let statusChart = null;
let monthlyChart = null;
let deviceChart = null;

const $ = id => document.getElementById(id);

function readStorage(key) {
    try {
        const data = JSON.parse(localStorage.getItem(key) || "[]");
        return Array.isArray(data) ? data : [];
    } catch (error) {
        console.error("อ่านข้อมูลไม่สำเร็จ:", key, error);
        return [];
    }
}

function getSession() {
    try {
        return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    } catch {
        return null;
    }
}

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

function getRepairStatus(repair) {
    return String(getValue(repair, [
        "status",
        "repairStatus",
        "สถานะ"
    ], "รอดำเนินการ"));
}

function getRepairDate(repair) {
    const value = getValue(repair, [
        "date",
        "repairDate",
        "createdAt",
        "created_at",
        "requestDate",
        "แจ้งวันที่"
    ], "");

    if (!value) return null;

    // รองรับวันที่แบบ DD/MM/YYYY
    const thaiDate = String(value).match(
        /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/
    );

    if (thaiDate) {
        let year = Number(thaiDate[3]);

        if (year > 2400) year -= 543;

        return new Date(
            year,
            Number(thaiDate[2]) - 1,
            Number(thaiDate[1])
        );
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? null : date;
}

function getRepairId(repair) {
    return getValue(repair, [
        "jobId",
        "repairId",
        "requestId",
        "id",
        "jobNo",
        "เลขที่งาน"
    ]);
}

function getDevice(repair) {
    return getValue(repair, [
        "deviceName",
        "equipmentName",
        "device",
        "equipment",
        "computerName",
        "deviceType",
        "ประเภทอุปกรณ์"
    ]);
}

function getReporter(repair) {
    return getValue(repair, [
        "reporterName",
        "fullname",
        "fullName",
        "userName",
        "username",
        "customerName",
        "name",
        "reportedBy",
        "ผู้แจ้ง"
    ]);
}

function getTechnician(repair) {
    return getValue(repair, [
        "assignedTechnicianName",
        "technicianName",
        "technician",
        "assignedTechnician",
        "ช่างผู้รับผิดชอบ"
    ]);
}

function formatDate(value) {
    if (!value) return "-";

    return value.toLocaleDateString("th-TH", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

function escapeHTML(value) {
    return String(value ?? "-").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function isCompleted(status) {
    return COMPLETED_STATUSES.includes(status);
}

function isWorking(status) {
    return WORKING_STATUSES.includes(status);
}

function isPending(status) {
    return PENDING_STATUSES.includes(status);
}

function getStatusClass(status) {
    if (isCompleted(status)) return "status status-completed";
    if (isWorking(status)) return "status status-working";
    if (isPending(status)) return "status status-pending";

    return "status status-other";
}

/* =====================================
   INITIALIZE
===================================== */

function initializePage() {
    const session = getSession();

    if (!session || String(session.role || "").toLowerCase() !== "admin") {
        window.location.href = "login.html";
        return;
    }

    const adminName =
        session.fullname ||
        session.fullName ||
        session.name ||
        session.username ||
        "Administrator";

    $("adminName").textContent = adminName;
    $("userAvatar").textContent = adminName.charAt(0).toUpperCase();

    $("currentDate").textContent = new Date().toLocaleDateString("th-TH", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });

    loadSystemSummary();
    loadRepairData();
    setupEvents();
}

/* =====================================
   SYSTEM SUMMARY
===================================== */

function loadSystemSummary() {
    const users = readStorage(USER_KEY);
    const technicians = readStorage(TECHNICIAN_KEY);
    const parts = readStorage(PART_KEY);

    $("userCount").textContent = users.length;
    $("technicianCount").textContent = technicians.length;
    $("partsCount").textContent = parts.length;

    const lowStock = parts.filter(part => {
        const quantity = Number(part.quantity ?? part.stock ?? 0);
        const minimum = Number(part.minStock ?? 0);

        return quantity <= minimum;
    });

    $("lowStockCount").textContent = lowStock.length;
}

/* =====================================
   REPAIR DATA
===================================== */

function loadRepairData() {
    allRepairs = readStorage(REPAIR_KEY);
    applyFilters();
}

function applyFilters() {
    const startValue = $("startDate").value;
    const endValue = $("endDate").value;
    const statusValue = $("statusFilter").value;

    const startDate = startValue
        ? new Date(`${startValue}T00:00:00`)
        : null;

    const endDate = endValue
        ? new Date(`${endValue}T23:59:59`)
        : null;

    filteredRepairs = allRepairs.filter(repair => {
        const date = getRepairDate(repair);
        const status = getRepairStatus(repair);

        if (startDate && (!date || date < startDate)) return false;
        if (endDate && (!date || date > endDate)) return false;
        if (statusValue && status !== statusValue) return false;

        return true;
    });

    updateStatistics();
    renderStatusChart();
    renderMonthlyChart();
    renderDeviceChart();
    renderTable();
}

/* =====================================
   STATISTICS
===================================== */

function updateStatistics() {
    const total = filteredRepairs.length;

    const pending = filteredRepairs.filter(repair =>
        isPending(getRepairStatus(repair))
    ).length;

    const working = filteredRepairs.filter(repair =>
        isWorking(getRepairStatus(repair))
    ).length;

    const completed = filteredRepairs.filter(repair =>
        isCompleted(getRepairStatus(repair))
    ).length;

    $("totalJobs").textContent = total.toLocaleString("th-TH");
    $("pendingJobs").textContent = pending.toLocaleString("th-TH");
    $("workingJobs").textContent = working.toLocaleString("th-TH");
    $("completedJobs").textContent = completed.toLocaleString("th-TH");

    $("pendingLegend").textContent = pending;
    $("workingLegend").textContent = working;
    $("completedLegend").textContent = completed;
}

/* =====================================
   STATUS CHART
===================================== */

function renderStatusChart() {
    const pending = filteredRepairs.filter(repair =>
        isPending(getRepairStatus(repair))
    ).length;

    const working = filteredRepairs.filter(repair =>
        isWorking(getRepairStatus(repair))
    ).length;

    const completed = filteredRepairs.filter(repair =>
        isCompleted(getRepairStatus(repair))
    ).length;

    if (statusChart) statusChart.destroy();

    statusChart = new Chart($("statusChart"), {
        type: "doughnut",
        data: {
            labels: [
                "รอดำเนินการ",
                "กำลังดำเนินการ",
                "เสร็จสิ้น"
            ],
            datasets: [{
                data: [pending, working, completed],
                backgroundColor: [
                    "#f2ad51",
                    "#8868dc",
                    "#35ae77"
                ],
                borderWidth: 4,
                borderColor: "#ffffff",
                hoverOffset: 5
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "68%",
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: context =>
                            `${context.label}: ${context.raw} รายการ`
                    }
                }
            }
        }
    });
}

/* =====================================
   MONTHLY CHART
===================================== */

function renderMonthlyChart() {
    const now = new Date();
    const labels = [];
    const values = [];

    for (let i = 5; i >= 0; i--) {
        const date = new Date(
            now.getFullYear(),
            now.getMonth() - i,
            1
        );

        const year = date.getFullYear();
        const month = date.getMonth();

        labels.push(date.toLocaleDateString("th-TH", {
            month: "short",
            year: "2-digit"
        }));

        const count = filteredRepairs.filter(repair => {
            const repairDate = getRepairDate(repair);

            return repairDate &&
                repairDate.getFullYear() === year &&
                repairDate.getMonth() === month;
        }).length;

        values.push(count);
    }

    if (monthlyChart) monthlyChart.destroy();

    monthlyChart = new Chart($("monthlyChart"), {
        type: "bar",
        data: {
            labels,
            datasets: [{
                label: "จำนวนงานแจ้งซ่อม",
                data: values,
                backgroundColor: "#3985e8",
                hoverBackgroundColor: "#1746a2",
                borderRadius: 6,
                maxBarThickness: 45
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: context =>
                            `${context.raw} รายการ`
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0,
                        font: {
                            family: "Prompt",
                            size: 10
                        }
                    },
                    grid: {
                        color: "#f0f2f6"
                    }
                },
                x: {
                    ticks: {
                        font: {
                            family: "Prompt",
                            size: 10
                        }
                    },
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

/* =====================================
   DEVICE CHART
===================================== */

function renderDeviceChart() {
    const deviceCounts = {};

    filteredRepairs.forEach(repair => {
        const device = getDevice(repair);

        deviceCounts[device] = (deviceCounts[device] || 0) + 1;
    });

    const sorted = Object.entries(deviceCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8);

    if (deviceChart) deviceChart.destroy();

    deviceChart = new Chart($("deviceChart"), {
        type: "bar",
        data: {
            labels: sorted.map(item => item[0]),
            datasets: [{
                label: "จำนวนงาน",
                data: sorted.map(item => item[1]),
                backgroundColor: [
                    "#3985e8",
                    "#5798ed",
                    "#76aaf1",
                    "#93bdf5",
                    "#3475d0",
                    "#4a9bd8",
                    "#8065d6",
                    "#a18be7"
                ],
                borderRadius: 5,
                maxBarThickness: 35
            }]
        },
        options: {
            indexAxis: "y",
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: context =>
                            `${context.raw} รายการ`
                    }
                }
            },
            scales: {
                x: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0,
                        font: {
                            family: "Prompt",
                            size: 9
                        }
                    },
                    grid: {
                        color: "#f0f2f6"
                    }
                },
                y: {
                    ticks: {
                        font: {
                            family: "Prompt",
                            size: 10
                        }
                    },
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

/* =====================================
   REPORT TABLE
===================================== */

function renderTable() {
    const keyword = $("searchInput").value.trim().toLowerCase();

    const rows = filteredRepairs.filter(repair => {
        const text = [
            getRepairId(repair),
            getDevice(repair),
            getReporter(repair),
            getTechnician(repair),
            getRepairStatus(repair)
        ].join(" ").toLowerCase();

        return text.includes(keyword);
    });

    const sortedRows = [...rows].sort((a, b) => {
        const dateA = getRepairDate(a)?.getTime() || 0;
        const dateB = getRepairDate(b)?.getTime() || 0;

        return dateB - dateA;
    });

    if (sortedRows.length === 0) {
        $("reportTable").innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    <i class="fa-regular fa-folder-open report-empty-icon"></i>
                    <br>
                    ไม่พบรายการแจ้งซ่อม
                </td>
            </tr>
        `;
    } else {
        $("reportTable").innerHTML = sortedRows.map((repair, index) => {
            const status = getRepairStatus(repair);
            const date = getRepairDate(repair);

            return `
                <tr>
                    <td>${index + 1}</td>
                    <td>${escapeHTML(getRepairId(repair))}</td>
                    <td>${escapeHTML(getDevice(repair))}</td>
                    <td>${escapeHTML(getReporter(repair))}</td>
                    <td>${escapeHTML(getTechnician(repair))}</td>
                    <td>${escapeHTML(formatDate(date))}</td>
                    <td>
                        <span class="${getStatusClass(status)}">
                            ${escapeHTML(status)}
                        </span>
                    </td>
                </tr>
            `;
        }).join("");
    }

    $("resultCount").textContent =
        `แสดง ${sortedRows.length} จาก ${filteredRepairs.length} รายการ`;

    $("tableSummary").textContent =
        `ข้อมูลแจ้งซ่อมทั้งหมด ${allRepairs.length} รายการ`;
}

/* =====================================
   EXPORT CSV
===================================== */

function exportCSV() {
    const keyword = $("searchInput").value.trim().toLowerCase();

    const rows = filteredRepairs.filter(repair => {
        const text = [
            getRepairId(repair),
            getDevice(repair),
            getReporter(repair),
            getTechnician(repair),
            getRepairStatus(repair)
        ].join(" ").toLowerCase();

        return text.includes(keyword);
    });

    const headers = [
        "ลำดับ",
        "รหัสงาน",
        "อุปกรณ์",
        "ผู้แจ้งซ่อม",
        "ช่างผู้รับผิดชอบ",
        "วันที่แจ้ง",
        "สถานะ"
    ];

    const data = rows.map((repair, index) => [
        index + 1,
        getRepairId(repair),
        getDevice(repair),
        getReporter(repair),
        getTechnician(repair),
        formatDate(getRepairDate(repair)),
        getRepairStatus(repair)
    ]);

    const csv = [headers, ...data]
        .map(row =>
            row.map(value =>
                `"${String(value ?? "").replace(/"/g, '""')}"`
            ).join(",")
        )
        .join("\r\n");

    const blob = new Blob(
        ["\uFEFF" + csv],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download =
        `รายงานแจ้งซ่อม_${new Date().toISOString().slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
}

/* =====================================
   EVENTS
===================================== */

function setupEvents() {

    $("applyFilter").addEventListener("click", () => {
        const start = $("startDate").value;
        const end = $("endDate").value;

        if (start && end && start > end) {
            alert("กรุณาตรวจสอบช่วงวันที่อีกครั้ง");
            return;
        }

        applyFilters();
    });

    $("resetFilter").addEventListener("click", () => {
        $("startDate").value = "";
        $("endDate").value = "";
        $("statusFilter").value = "";
        $("searchInput").value = "";

        applyFilters();
    });

    $("searchInput").addEventListener("input", renderTable);

    $("exportBtn").addEventListener("click", exportCSV);

    $("logoutBtn").addEventListener("click", event => {
        event.preventDefault();

        if (confirm("ต้องการออกจากระบบหรือไม่?")) {
            localStorage.removeItem(SESSION_KEY);
            window.location.href = "login.html";
        }
    });

    $("profileBtn").addEventListener("click", event => {
        event.preventDefault();

        alert(
            "ผู้ดูแลระบบ: " + $("adminName").textContent
        );
    });

    $("menuToggle").addEventListener("click", () => {
        $("sidebar").classList.toggle("open");
        $("sidebarOverlay").classList.toggle("show");
    });

    $("sidebarOverlay").addEventListener("click", () => {
        $("sidebar").classList.remove("open");
        $("sidebarOverlay").classList.remove("show");
    });

    window.addEventListener("storage", event => {
        if ([
            REPAIR_KEY,
            USER_KEY,
            TECHNICIAN_KEY,
            PART_KEY
        ].includes(event.key)) {
            loadSystemSummary();
            loadRepairData();
        }
    });
}

document.addEventListener("DOMContentLoaded", initializePage);
