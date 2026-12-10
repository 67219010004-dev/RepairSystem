
/* =====================================================
   DASHBOARD STAFF.JS
   RepairSystem - Dashboard เจ้าหน้าที่

   ใช้ข้อมูลกลางร่วมกันทั้งระบบ:
   - repairRequests
   - repairUser

   อ่านข้อมูลจาก LocalStorage เท่านั้น
   ไม่ลบและไม่เขียนทับข้อมูลแจ้งซ่อม
   ===================================================== */

document.addEventListener("DOMContentLoaded", () => {

    // =====================================
    // CONFIGURATION
    // =====================================

    const STORAGE_KEY = "repairRequests";
    const SESSION_KEY = "repairUser";

    const $ = id => document.getElementById(id);

    let currentUser = null;
    let statusChart = null;

    // =====================================
    // สถานะงานซ่อม
    // =====================================

    // สถานะงานที่ยังอยู่ระหว่างดำเนินการช่วงต้น
    const STATUS = {
        pending: [
            "รอตรวจสอบ",
            "แจ้งซ่อมใหม่",
            "รอดำเนินการ",
            "รับเครื่องแล้ว",
            "กำลังตรวจสอบ"
        ],

        // สถานะที่นับเป็นคำขอแจ้งซ่อมใหม่
        // ให้ตรงกับเกณฑ์ใน repairs-staff.js
        newRequest: [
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

    // =====================================
    // HELPER
    // =====================================

    function text(value) {
        if (
            value === null ||
            value === undefined ||
            typeof value === "object"
        ) {
            return "";
        }

        return String(value).trim();
    }

    function firstValue(...values) {
        for (const value of values) {
            const result = text(value);

            if (result) return result;
        }

        return "";
    }

    function setText(id, value) {
        const element = $(id);

        if (element) {
            element.textContent = text(value) || "0";
        }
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

    // =====================================
    // อ่าน LocalStorage อย่างปลอดภัย
    // =====================================

    function readStorage(key, fallback = null) {
        try {
            const raw = localStorage.getItem(key);

            if (raw === null) return fallback;

            return JSON.parse(raw);

        } catch (error) {
            console.error(`อ่านข้อมูล ${key} ไม่สำเร็จ`, error);
            return fallback;
        }
    }

    // =====================================
    // ตรวจสอบสิทธิ์ Staff
    // =====================================

    function checkLogin() {
        const user = readStorage(SESSION_KEY);

        if (
            !user ||
            typeof user !== "object" ||
            String(user.role || "").toLowerCase() !== "staff"
        ) {
            alert("คุณไม่มีสิทธิ์เข้าถึงหน้านี้");
            window.location.href = "login.html";
            return false;
        }

        currentUser = user;

        const name = firstValue(
            user.fullname,
            user.fullName,
            user.name,
            user.username
        ) || "Staff";

        setText("staffName", name);
        setText("welcomeName", name);

        const avatar = $("userAvatar");

        if (avatar) {
            avatar.textContent = name.charAt(0).toUpperCase();
        }

        return true;
    }

    // =====================================
    // อ่านข้อมูลแจ้งซ่อมกลาง
    // =====================================

    function getRepairs() {
        const data = readStorage(STORAGE_KEY, []);

        if (!Array.isArray(data)) {
            console.error(
                "ข้อมูล repairRequests ไม่ถูกต้อง ไม่สามารถนำมาแสดงได้"
            );

            return [];
        }

        return data.filter(job =>
            job && typeof job === "object"
        );
    }

    // =====================================
    // อ่านสถานะงาน
    // =====================================

    function getStatus(job) {
        return firstValue(
            job.status,
            job.repairStatus,
            job.currentStatus,
            job.workStatus,
            job.statusName
        ) || "รอดำเนินการ";
    }

    // =====================================
    // ตรวจสอบประเภทสถานะ
    // =====================================

    function isPending(status) {
        return STATUS.pending.includes(status);
    }

    function isNewRequest(status) {
        return STATUS.newRequest.includes(status);
    }

    function isWorking(status) {
        return STATUS.working.includes(status);
    }

    function isCompleted(status) {
        return STATUS.completed.includes(status);
    }

    function isRejected(status) {
        return STATUS.rejected.includes(status);
    }

    // =====================================
    // อ่านข้อมูลแต่ละรายการ
    // =====================================

    // เลขที่แจ้งซ่อมสำหรับแสดงผล
    function getJobID(job) {
        return firstValue(
            job.repairCode,
            job.repairId,
            job.code,
            job.requestId,
            job.id
        ) || "-";
    }

    // ชื่ออุปกรณ์
    function getDevice(job) {
        return firstValue(
            job.deviceName,
            job.deviceType,
            job.equipment,
            job.device,
            job.computerName,
            job.equipmentName,
            job.itemName
        ) || "-";
    }

    // ชื่อผู้แจ้ง
    function getCustomer(job) {
        return firstValue(
            job.reporterName,
            job.reporter,
            job.customerName,
            job.requesterName,
            job.studentName,
            job.fullname,
            job.fullName,
            job.name,
            job.username
        ) || "-";
    }

    // วันที่แจ้งซ่อม
    // ใช้ createdAt ก่อน updatedAt เพื่อให้เรียงตามวันที่แจ้งจริง
    function getDate(job) {
        return firstValue(
            job.createdAt,
            job.requestDate,
            job.repairDate,
            job.createdDate,
            job.date,
            job.updatedAt
        ) || "";
    }

    // =====================================
    // จัดรูปแบบวันที่
    // =====================================

    function formatDate(value) {
        if (!value) return "-";

        const raw = String(value).trim();

        // รองรับวันที่รูปแบบ DD/MM/YYYY หรือ DD-MM-YYYY
        function matchThaiDate(input) {
            return input.match(
                /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/
            );
        }

        const match = matchThaiDate(raw);

        if (match) {
            const day = Number(match[1]);
            const month = Number(match[2]);
            let year = Number(match[3]);

            if (year > 2400) {
                year -= 543;
            }

            const date = new Date(
                year,
                month - 1,
                day,
                Number(match[4] || 0),
                Number(match[5] || 0)
            );

            if (
                date.getFullYear() !== year ||
                date.getMonth() !== month - 1 ||
                date.getDate() !== day
            ) {
                return raw;
            }

            return date.toLocaleDateString("th-TH", {
                day: "2-digit",
                month: "short",
                year: "numeric"
            });
        }

        const date = new Date(raw);

        if (Number.isNaN(date.getTime())) {
            return raw;
        }

        return date.toLocaleDateString("th-TH", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }

    // =====================================
    // เรียงงานล่าสุด
    // =====================================

    function getDateTimestamp(job) {
        const value = getDate(job);

        if (!value) return 0;

        const raw = String(value).trim();

        // รองรับวันที่ DD/MM/YYYY และ DD-MM-YYYY
        const match = raw.match(
            /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/
        );

        if (match) {
            let year = Number(match[3]);

            if (year > 2400) {
                year -= 543;
            }

            const date = new Date(
                year,
                Number(match[2]) - 1,
                Number(match[1]),
                Number(match[4] || 0),
                Number(match[5] || 0)
            );

            return Number.isNaN(date.getTime())
                ? 0
                : date.getTime();
        }

        const date = new Date(raw);

        return Number.isNaN(date.getTime())
            ? 0
            : date.getTime();
    }

    function sortNewestFirst(data) {
        return [...data].sort((a, b) =>
            getDateTimestamp(b) - getDateTimestamp(a)
        );
    }

    // =====================================
    // อัปเดตข้อมูล Dashboard
    // =====================================

    function updateDashboard() {

        const repairs = getRepairs();

        const pending = repairs.filter(job =>
            isPending(getStatus(job))
        );

        const newRequests = repairs.filter(job =>
            isNewRequest(getStatus(job))
        );

        const working = repairs.filter(job =>
            isWorking(getStatus(job))
        );

        const completed = repairs.filter(job =>
            isCompleted(getStatus(job))
        );

        const rejected = repairs.filter(job =>
            isRejected(getStatus(job))
        );

        // =====================================
        // สถิติหลัก
        // =====================================

        setText("totalJobs", repairs.length);
        setText("pendingJobs", pending.length);
        setText("workingJobs", working.length);
        setText("completedJobs", completed.length);

        // =====================================
        // จำนวนคำขอแจ้งซ่อมใหม่ใน Sidebar
        // นับเฉพาะ 3 สถานะใหม่เท่านั้น
        // =====================================

        setText("requestCount", newRequests.length);
        setText("newRequestCount", newRequests.length);
        setText("sidebarJobCount", newRequests.length);

        // ซ่อน Badge เมื่อไม่มีคำขอใหม่
        [
            "requestCount",
            "newRequestCount",
            "sidebarJobCount"
        ].forEach(id => {
            const element = $(id);

            if (element) {
                element.style.display =
                    newRequests.length > 0 ? "inline-flex" : "none";
            }
        });

        // =====================================
        // รายการแจ้งซ่อมล่าสุด
        // =====================================

        renderRecentJobs(repairs);

        // =====================================
        // กราฟสรุปสถานะ
        // =====================================

        renderChart(
            pending.length,
            working.length,
            completed.length
        );

        console.log("Staff Dashboard อัปเดตแล้ว", {
            total: repairs.length,
            pending: pending.length,
            newRequests: newRequests.length,
            working: working.length,
            completed: completed.length,
            rejected: rejected.length
        });
    }

    // =====================================
    // แสดงรายการแจ้งซ่อมล่าสุด
    // =====================================

    function renderRecentJobs(repairs) {

        const tbody = $("recentJobs");

        if (!tbody) return;

        const recent = sortNewestFirst(repairs).slice(0, 5);

        if (recent.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="4" class="empty-state">
                        <i class="fa-regular fa-folder-open"></i>
                        <br><br>
                        ยังไม่มีข้อมูลการแจ้งซ่อม
                    </td>
                </tr>
            `;

            return;
        }

        tbody.innerHTML = recent.map(job => {

            const status = getStatus(job);

            let statusClass = "status-other";

            if (isPending(status)) {
                statusClass = "status-pending";

            } else if (isWorking(status)) {
                statusClass = "status-working";

            } else if (isCompleted(status)) {
                statusClass = "status-completed";

            } else if (isRejected(status)) {
                statusClass = "status-rejected";
            }

            return `
                <tr>
                    <td>
                        <strong>${escapeHTML(getJobID(job))}</strong>
                    </td>

                    <td>
                        ${escapeHTML(getDevice(job))}
                    </td>

                    <td>
                        ${escapeHTML(getCustomer(job))}
                    </td>

                    <td>
                        <span class="status ${statusClass}">
                            ${escapeHTML(status)}
                        </span>
                    </td>
                </tr>
            `;

        }).join("");
    }

    // =====================================
    // กราฟสรุปสถานะงานซ่อม
    // =====================================

    function renderChart(pending, working, completed) {

        const canvas = $("statusChart");

        if (!canvas || typeof Chart === "undefined") {
            return;
        }

        if (statusChart) {
            statusChart.destroy();
            statusChart = null;
        }

        statusChart = new Chart(canvas, {
            type: "doughnut",

            data: {
                labels: [
                    "รอตรวจสอบ",
                    "กำลังดำเนินการ",
                    "เสร็จสิ้น"
                ],

                datasets: [{
                    data: [
                        pending,
                        working,
                        completed
                    ],

                    backgroundColor: [
                        "#f2ad51",
                        "#8868dc",
                        "#35ae77"
                    ],

                    borderWidth: 0,
                    hoverOffset: 6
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
                        backgroundColor: "#14294d",
                        padding: 12
                    }
                }
            }
        });
    }

    // =====================================
    // แสดงวันที่ปัจจุบัน
    // =====================================

    function showDate() {

        const dateElement = $("currentDate");

        if (!dateElement) return;

        dateElement.textContent = new Date().toLocaleDateString(
            "th-TH",
            {
                day: "numeric",
                month: "long",
                year: "numeric"
            }
        );
    }

    // =====================================
    // Sidebar สำหรับมือถือ
    // =====================================

    function setupSidebar() {

        const menuToggle = $("menuToggle");
        const sidebar = $("sidebar");
        const overlay = $("sidebarOverlay");

        if (!menuToggle || !sidebar || !overlay) {
            return;
        }

        function closeSidebar() {
            sidebar.classList.remove("open");
            overlay.classList.remove("show");
        }

        menuToggle.addEventListener("click", () => {
            sidebar.classList.toggle("open");
            overlay.classList.toggle("show");
        });

        overlay.addEventListener("click", closeSidebar);

        document.querySelectorAll(".nav-link, .bottom-link").forEach(link => {
            link.addEventListener("click", closeSidebar);
        });
    }

    // =====================================
    // ข้อมูลส่วนตัว
    // =====================================

    function setupProfile() {

        const profileBtn = $("profileBtn");

        if (!profileBtn) return;

        profileBtn.addEventListener("click", event => {
            event.preventDefault();

            window.location.href = "profile-staff.html";
        });
    }

    // =====================================
    // ออกจากระบบ
    // =====================================

    function setupLogout() {

        const logoutBtn = $("logoutBtn");

        if (!logoutBtn) return;

        logoutBtn.addEventListener("click", event => {

            event.preventDefault();

            if (!confirm("คุณต้องการออกจากระบบหรือไม่?")) {
                return;
            }

            // ลบเฉพาะ Session
            // ไม่ลบข้อมูลแจ้งซ่อม
            localStorage.removeItem(SESSION_KEY);

            window.location.href = "login.html";
        });
    }

    // =====================================
    // อัปเดตข้อมูลเมื่อ LocalStorage เปลี่ยน
    // =====================================

    window.addEventListener("storage", event => {

        if (event.key === STORAGE_KEY || event.key === null) {
            updateDashboard();
        }

        if (event.key === SESSION_KEY || event.key === null) {
            const user = readStorage(SESSION_KEY);

            if (
                !user ||
                String(user.role || "").toLowerCase() !== "staff"
            ) {
                window.location.href = "login.html";
            }
        }
    });

    // เมื่อกลับมาที่หน้า Dashboard
    window.addEventListener("focus", updateDashboard);
    window.addEventListener("pageshow", updateDashboard);

    // =====================================
    // เริ่มต้นระบบ
    // =====================================

    if (!checkLogin()) return;

    showDate();
    setupSidebar();
    setupProfile();
    setupLogout();
    updateDashboard();

});
