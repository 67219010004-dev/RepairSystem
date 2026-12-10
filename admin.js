
document.addEventListener("DOMContentLoaded", () => {

    // =====================================
    // CONFIG
    // =====================================

    const REPAIR_KEY = "repairRequests";
    const TECHNICIAN_KEY = "repairTechnicians";
    const SESSION_KEY = "repairUser";

    const TECHNICIAN_NAMES = ["ออย", "อาย", "นุ่น"];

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
            "ส่งมอบแล้ว"
        ],

        rejected: [
            "ไม่รับซ่อม"
        ]
    };

    const $ = id => document.getElementById(id);

    let statusChart = null;
    let monthlyChart = null;
    let technicianChart = null;

    // =====================================
    // ตรวจสอบ SESSION
    // =====================================

    let currentUser = null;

    try {
        currentUser = JSON.parse(
            localStorage.getItem(SESSION_KEY) || "null"
        );
    } catch (error) {
        currentUser = null;
    }

    if (!currentUser) {
        window.location.href = "login.html";
        return;
    }

    if (currentUser.role !== "admin") {
        window.location.href = "login.html";
        return;
    }

    const adminName =
        currentUser.fullname ||
        currentUser.fullName ||
        currentUser.name ||
        currentUser.username ||
        "Administrator";

    if ($("adminName")) {
        $("adminName").textContent = adminName;
    }

    if ($("welcomeName")) {
        $("welcomeName").textContent = adminName;
    }

    if ($("userAvatar")) {
        $("userAvatar").textContent =
            adminName.charAt(0).toUpperCase();
    }

    // =====================================
    // วันที่ปัจจุบัน
    // =====================================

    if ($("currentDate")) {
        $("currentDate").textContent =
            new Date().toLocaleDateString("th-TH", {
                day: "numeric",
                month: "long",
                year: "numeric"
            });
    }

    // =====================================
    // LOCAL STORAGE
    // =====================================

    function readStorage(key) {
        try {
            const data = JSON.parse(
                localStorage.getItem(key) || "[]"
            );

            return Array.isArray(data) ? data : [];

        } catch (error) {
            return [];
        }
    }

    function getRepairs() {
        return readStorage(REPAIR_KEY);
    }

    // =====================================
    // ข้อมูลรายการแจ้งซ่อม
    // =====================================

    function getStatus(repair) {
        return String(
            repair.status ||
            repair.repairStatus ||
            repair.statusName ||
            ""
        ).trim();
    }

    function getRepairId(repair) {
        return repair.repairId ||
            repair.repairCode ||
            repair.id ||
            "-";
    }

    function getDevice(repair) {
        return repair.deviceName ||
            repair.device ||
            repair.equipment ||
            repair.computerName ||
            "-";
    }

    function getReporter(repair) {
        return repair.reporter ||
            repair.customerName ||
            repair.fullname ||
            repair.fullName ||
            repair.name ||
            repair.username ||
            "-";
    }

    function getTechnician(repair) {

        let technician =
            repair.technician ||
            repair.technicianName ||
            repair.assignedTechnician ||
            repair.technicianFullname ||
            repair.assignedTo ||
            "";

        if (typeof technician === "object" && technician !== null) {
            technician =
                technician.name ||
                technician.fullname ||
                technician.fullName ||
                technician.username ||
                "";
        }

        return String(technician).trim();
    }

    function getRepairDate(repair) {
        return repair.repairDate ||
            repair.createdAt ||
            repair.date ||
            repair.requestDate ||
            repair.createdDate ||
            "";
    }

    // =====================================
    // จัดการวันที่
    // =====================================

    function parseDate(value) {

        if (!value) return null;

        // รองรับวันที่รูปแบบ DD/MM/YYYY
        const thaiDate = String(value).match(
            /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/
        );

        if (thaiDate) {

            let year = Number(thaiDate[3]);

            if (year > 2400) {
                year -= 543;
            }

            const date = new Date(
                year,
                Number(thaiDate[2]) - 1,
                Number(thaiDate[1])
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

        if (!date) return "-";

        return date.toLocaleDateString("th-TH", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }

    // =====================================
    // ป้องกัน HTML แปลกปลอม
    // =====================================

    function escapeHTML(value) {

        return String(value ?? "").replace(
            /[&<>"']/g,
            char => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            })[char]
        );
    }

    // =====================================
    // ตรวจสอบสถานะงาน
    // =====================================

    function isPending(repair) {
        return STATUS.pending.includes(getStatus(repair));
    }

    function isWorking(repair) {
        return STATUS.working.includes(getStatus(repair));
    }

    function isCompleted(repair) {
        return STATUS.completed.includes(getStatus(repair));
    }

    function isRejected(repair) {
        return STATUS.rejected.includes(getStatus(repair));
    }

    function getStatusClass(status) {

        if (STATUS.pending.includes(status)) {
            return "status-pending";
        }

        if (STATUS.working.includes(status)) {
            return "status-working";
        }

        if (STATUS.completed.includes(status)) {
            return "status-completed";
        }

        if (STATUS.rejected.includes(status)) {
            return "status-other";
        }

        return "status-other";
    }

    // =====================================
    // สรุปจำนวนงาน
    // =====================================

    function updateSummary(repairs) {

        const total = repairs.length;

        const pending = repairs.filter(isPending).length;

        const working = repairs.filter(isWorking).length;

        const completed = repairs.filter(isCompleted).length;

        if ($("totalJobs")) {
            $("totalJobs").textContent = total;
        }

        if ($("pendingJobs")) {
            $("pendingJobs").textContent = pending;
        }

        if ($("workingJobs")) {
            $("workingJobs").textContent = working;
        }

        if ($("completedJobs")) {
            $("completedJobs").textContent = completed;
        }

        // ตัวเลขใต้กราฟ
        if ($("pendingLegend")) {
            $("pendingLegend").textContent = pending;
        }

        if ($("workingLegend")) {
            $("workingLegend").textContent = working;
        }

        if ($("completedLegend")) {
            $("completedLegend").textContent = completed;
        }
    }

    // =====================================
    // รายการแจ้งซ่อมล่าสุด
    // =====================================

    function renderRecentRepairs(repairs) {

        const table = $("recentJobs");

        if (!table) return;

        const recent = [...repairs]
            .sort((a, b) => {

                const dateA =
                    parseDate(getRepairDate(a))?.getTime() || 0;

                const dateB =
                    parseDate(getRepairDate(b))?.getTime() || 0;

                return dateB - dateA;

            })
            .slice(0, 5);

        table.innerHTML = "";

        if (recent.length === 0) {

            table.innerHTML = `
                <tr>
                    <td colspan="6" class="empty-state">
                        ยังไม่มีรายการแจ้งซ่อม
                    </td>
                </tr>
            `;

            return;
        }

        recent.forEach(repair => {

            const status = getStatus(repair);

            const technician = getTechnician(repair);

            const row = document.createElement("tr");

            row.innerHTML = `
                <td>
                    ${escapeHTML(getRepairId(repair))}
                </td>

                <td>
                    ${escapeHTML(getDevice(repair))}
                </td>

                <td>
                    ${escapeHTML(getReporter(repair))}
                </td>

                <td>
                    ${escapeHTML(technician || "ยังไม่มอบหมาย")}
                </td>

                <td>
                    ${escapeHTML(formatDate(getRepairDate(repair)))}
                </td>

                <td>
                    <span class="status ${getStatusClass(status)}">
                        ${escapeHTML(status || "ไม่ระบุสถานะ")}
                    </span>
                </td>
            `;

            table.appendChild(row);
        });
    }

    // =====================================
    // กราฟสัดส่วนสถานะงานซ่อม
    // ใช้ canvas id="statusChart"
    // =====================================

    function renderStatusChart(repairs) {

        const canvas = $("statusChart");

        if (!canvas || typeof Chart === "undefined") return;

        const data = [
            repairs.filter(isPending).length,
            repairs.filter(isWorking).length,
            repairs.filter(isCompleted).length,
            repairs.filter(isRejected).length
        ];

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
                    data,

                    backgroundColor: [
                        "#F59E0B",
                        "#8868DC",
                        "#35AE77",
                        "#EF4444"
                    ],

                    borderWidth: 0,
                    hoverOffset: 7
                }]
            },

            options: {
                responsive: true,
                maintainAspectRatio: false,

                plugins: {

                    // ใช้คำอธิบายใต้กราฟจาก HTML แทน
                    legend: {
                        display: false
                    },

                    tooltip: {
                        callbacks: {
                            label: context =>
                                `${context.label}: ${context.raw} รายการ`
                        }
                    }
                },

                cutout: "68%"
            }
        });
    }

    // =====================================
    // กราฟแจ้งซ่อมรายเดือน
    // ใช้ canvas id="monthlyChart"
    // =====================================

    function renderMonthlyChart(repairs) {

        const canvas = $("monthlyChart");

        if (!canvas || typeof Chart === "undefined") return;

        const now = new Date();

        const months = [];

        // 6 เดือนล่าสุด
        for (let i = 5; i >= 0; i--) {

            const date = new Date(
                now.getFullYear(),
                now.getMonth() - i,
                1
            );

            months.push({
                year: date.getFullYear(),
                month: date.getMonth(),

                label: date.toLocaleDateString("th-TH", {
                    month: "short",
                    year: "2-digit"
                }),

                count: 0
            });
        }

        // นับจำนวนงานตามเดือน
        repairs.forEach(repair => {

            const date = parseDate(getRepairDate(repair));

            if (!date) return;

            const month = months.find(item =>
                item.year === date.getFullYear() &&
                item.month === date.getMonth()
            );

            if (month) {
                month.count++;
            }
        });

        if (monthlyChart) {
            monthlyChart.destroy();
        }

        monthlyChart = new Chart(canvas, {

            type: "bar",

            data: {

                labels: months.map(item => item.label),

                datasets: [{
                    label: "จำนวนงานแจ้งซ่อม",

                    data: months.map(item => item.count),

                    backgroundColor: "#3B82F6",

                    borderRadius: 7,

                    maxBarThickness: 42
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
                            precision: 0
                        }
                    },

                    x: {
                        grid: {
                            display: false
                        }
                    }
                }
            }
        });
    }

    // =====================================
    // กราฟภาระงานช่างเทคนิค
    // มีเพียง ออย อาย นุ่น
    // ใช้ canvas id="technicianChart"
    // =====================================

    function normalizeTechnicianName(value) {

        return String(value || "")
            .trim()
            .replace(/^ช่าง\s*/, "")
            .replace(/^นาย\s*/, "")
            .replace(/^นางสาว\s*/, "")
            .replace(/\s+/g, "");
    }

    function getTechnicianWorkload(repairs) {

        return TECHNICIAN_NAMES.map(name => {

            const assignedRepairs = repairs.filter(repair => {

                const assignedName = normalizeTechnicianName(
                    getTechnician(repair)
                );

                return assignedName === normalizeTechnicianName(name);
            });

            const completedRepairs =
                assignedRepairs.filter(isCompleted);

            return {
                name: name,
                assigned: assignedRepairs.length,
                completed: completedRepairs.length
            };
        });
    }

    function renderTechnicianChart(repairs) {

        const canvas = $("technicianChart");

        if (!canvas || typeof Chart === "undefined") return;

        const workload = getTechnicianWorkload(repairs);

        if (technicianChart) {
            technicianChart.destroy();
        }

        technicianChart = new Chart(canvas, {

            type: "bar",

            data: {

                labels: workload.map(item => item.name),

                datasets: [

                    {
                        label: "งานที่ได้รับมอบหมาย",

                        data: workload.map(item => item.assigned),

                        backgroundColor: "#3B82F6",

                        borderRadius: 6,

                        maxBarThickness: 28
                    },

                    {
                        label: "งานที่ซ่อมเสร็จ",

                        data: workload.map(item => item.completed),

                        backgroundColor: "#35AE77",

                        borderRadius: 6,

                        maxBarThickness: 28
                    }

                ]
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
                                `${context.dataset.label}: ${context.raw} งาน`
                        }
                    }
                },

                scales: {

                    x: {
                        beginAtZero: true,

                        ticks: {
                            precision: 0
                        }
                    },

                    y: {
                        grid: {
                            display: false
                        }
                    }
                }
            }
        });
    }

    // =====================================
    // รายการที่ต้องติดตาม
    // =====================================

    function renderNotifications(repairs) {

        const container = $("notificationList");

        if (!container) return;

        const pending = repairs.filter(isPending).length;

        const approval = repairs.filter(repair =>
            getStatus(repair) === "รอลูกค้าอนุมัติ"
        ).length;

        const parts = repairs.filter(repair =>
            getStatus(repair) === "รออะไหล่"
        ).length;

        const items = [
            {
                title: "งานรอดำเนินการ",
                detail: "รายการที่รอตรวจสอบหรือเริ่มดำเนินการ",
                count: pending,
                icon: "fa-clock",
                type: "warning"
            },
            {
                title: "งานรอลูกค้าอนุมัติ",
                detail: "รายการที่รอการยืนยันจากผู้แจ้งซ่อม",
                count: approval,
                icon: "fa-user-check",
                type: "info"
            },
            {
                title: "งานรออะไหล่",
                detail: "รายการที่ต้องติดตามการจัดหาอะไหล่",
                count: parts,
                icon: "fa-box-open",
                type: "danger"
            }
        ];

        const hasNotifications = items.some(item => item.count > 0);

        if (!hasNotifications) {

            container.innerHTML = `
                <div class="notification-empty">
                    <i class="fa-solid fa-circle-check"
                       style="color:#35AE77;margin-right:6px;"></i>
                    ไม่มีรายการที่ต้องติดตาม
                </div>
            `;

            return;
        }

        container.innerHTML = items
            .filter(item => item.count > 0)
            .map(item => `
                <div class="notification-item ${item.type}">

                    <i class="fa-solid ${item.icon}"></i>

                    <div class="notification-text">
                        <strong>${item.title}</strong>
                        <small>${item.detail}</small>
                    </div>

                    <span class="notification-count">
                        ${item.count}
                    </span>

                </div>
            `)
            .join("");
    }

    // =====================================
    // แสดง Dashboard ทั้งหมด
    // =====================================

    function renderDashboard() {

        const repairs = getRepairs();

        updateSummary(repairs);

        renderRecentRepairs(repairs);

        renderStatusChart(repairs);

        renderMonthlyChart(repairs);

        renderTechnicianChart(repairs);

        renderNotifications(repairs);
    }

    // =====================================
    // Sidebar สำหรับมือถือ
    // ต้องใช้ class ตาม CSS:
    // sidebar.open
    // sidebarOverlay.show
    // =====================================

    const menuToggle = $("menuToggle");

    const sidebar = $("sidebar");

    const sidebarOverlay = $("sidebarOverlay");

    function openSidebar() {

        sidebar?.classList.add("open");

        sidebarOverlay?.classList.add("show");
    }

    function closeSidebar() {

        sidebar?.classList.remove("open");

        sidebarOverlay?.classList.remove("show");
    }

    menuToggle?.addEventListener("click", openSidebar);

    sidebarOverlay?.addEventListener("click", closeSidebar);

    document.querySelectorAll(".sidebar a").forEach(link => {

        link.addEventListener("click", closeSidebar);
    });

    // =====================================
    // ข้อมูลผู้ดูแลระบบ
    // =====================================

    $("profileBtn")?.addEventListener("click", event => {

        event.preventDefault();

        window.location.href = "profile-admin.html";
    });

    // =====================================
    // ออกจากระบบ
    // =====================================

    $("logoutBtn")?.addEventListener("click", event => {

        event.preventDefault();

        if (!confirm("ต้องการออกจากระบบหรือไม่?")) {
            return;
        }

        localStorage.removeItem(SESSION_KEY);

        localStorage.removeItem("currentUser");

        localStorage.removeItem("user");

        localStorage.removeItem("session");

        window.location.href = "login.html";
    });

    // =====================================
    // อัปเดตเมื่อข้อมูลเปลี่ยน
    // =====================================

    window.addEventListener("storage", event => {

        if (
            event.key === REPAIR_KEY ||
            event.key === TECHNICIAN_KEY
        ) {
            renderDashboard();
        }
    });

    // =====================================
    // เริ่มต้น Dashboard
    // =====================================

    renderDashboard();

});
