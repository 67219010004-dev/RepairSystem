
document.addEventListener("DOMContentLoaded", () => {
    const user = JSON.parse(localStorage.getItem("repairUser") || "null");

    if (!user) {
        window.location.href = "login.html";
        return;
    }

    const $ = (id) => document.getElementById(id);

    // ชื่อผู้ใช้งาน
    const displayName =
        user.fullname ||
        user.fullName ||
        user.name ||
        user.username ||
        "ผู้ใช้งาน";

    $("headerName").textContent = displayName;
    $("welcomeName").textContent = displayName;

    // วันที่ปัจจุบัน
    $("currentDate").textContent = new Date().toLocaleDateString("th-TH", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });

    // อ่านรายการแจ้งซ่อม
    function getUserRepairs() {
        const requests = JSON.parse(localStorage.getItem("repairRequests") || "[]");

        const userIdentifiers = [
            user.id,
            user.username,
            user.email
        ]
        .filter(value => value !== undefined && value !== null)
        .map(value => String(value).toLowerCase());

        return requests.filter(repair => {
            const ownerIdentifiers = [
                repair.userId,
                repair.user_id,
                repair.username,
                repair.userName,
                repair.email,
                repair.reporterId,
                repair.reporterUsername,
                repair.createdBy
            ]
            .filter(value => value !== undefined && value !== null)
            .map(value => String(value).toLowerCase());

            return ownerIdentifiers.some(value => userIdentifiers.includes(value));
        });
    }

    // ตรวจสอบสถานะ
    function getStatus(repair) {
        return repair.status || repair.repairStatus || "รอดำเนินการ";
    }

    function isCompleted(status) {
        return ["ซ่อมเสร็จ", "ชำระเงินแล้ว", "ส่งมอบแล้ว", "เสร็จสิ้น"]
            .includes(status);
    }

    function isProcessing(status) {
        return [
            "รับเครื่องแล้ว",
            "กำลังตรวจสอบ",
            "รอลูกค้าอนุมัติ",
            "กำลังซ่อม",
            "รออะไหล่"
        ].includes(status);
    }

    function updateDashboard() {
        const repairs = getUserRepairs();

        const completed = repairs.filter(repair =>
            isCompleted(getStatus(repair))
        ).length;

        const processing = repairs.filter(repair =>
            isProcessing(getStatus(repair))
        ).length;

        $("totalCount").textContent = repairs.length;
        $("processingCount").textContent = processing;
        $("completedCount").textContent = completed;

        renderRecentRepairs(repairs);
    }

    // แสดงรายการแจ้งซ่อมล่าสุด
    function renderRecentRepairs(repairs) {
        const table = $("recentRepairTable");

        const recent = [...repairs]
            .sort((a, b) => {
                const dateA = new Date(a.createdAt || a.date || a.requestDate || 0);
                const dateB = new Date(b.createdAt || b.date || b.requestDate || 0);
                return dateB - dateA;
            })
            .slice(0, 5);

        if (recent.length === 0) {
            table.innerHTML = `
                <tr>
                    <td colspan="5" class="empty-message">
                        <i class="fa-solid fa-folder-open"></i>
                        <p>ยังไม่มีรายการแจ้งซ่อม</p>
                    </td>
                </tr>
            `;
            return;
        }

        table.innerHTML = recent.map((repair, index) => {
            const jobId =
                repair.repairId ||
                repair.jobId ||
                repair.id ||
                `รายการที่ ${index + 1}`;

            const device =
                repair.device ||
                repair.deviceName ||
                repair.equipment ||
                repair.computerName ||
                "-";

            const dateValue =
                repair.createdAt ||
                repair.date ||
                repair.requestDate;

            const date = dateValue
                ? new Date(dateValue).toLocaleDateString("th-TH")
                : "-";

            const status = getStatus(repair);

            let statusClass = "blue";

            if (isCompleted(status)) {
                statusClass = "green";
            } else if (isProcessing(status)) {
                statusClass = "orange";
            } else if (status === "ไม่รับซ่อม") {
                statusClass = "red";
            }

            return `
                <tr>
                    <td><strong>${escapeHTML(jobId)}</strong></td>
                    <td>${escapeHTML(device)}</td>
                    <td>${escapeHTML(date)}</td>
                    <td><span class="status ${statusClass}">${escapeHTML(status)}</span></td>
                    <td>
                        <button class="detail-btn" data-repair-id="${escapeHTML(repair.id ?? jobId)}">
                            <i class="fa-regular fa-eye"></i> ดูรายละเอียด
                        </button>
                    </td>
                </tr>
            `;
        }).join("");

        table.querySelectorAll(".detail-btn").forEach(button => {
            button.addEventListener("click", () => {
                const repairId = button.dataset.repairId;
                localStorage.setItem("selectedRepairId", repairId);
                window.location.href = "tracking-user.html";
            });
        });
    }

    // ป้องกัน HTML ที่มาจากข้อมูลผู้ใช้
    function escapeHTML(value) {
        return String(value).replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    // Sidebar สำหรับมือถือ
    const sidebar = $("sidebar");
    const overlay = $("sidebarOverlay");
    const menuToggle = $("menuToggle");

    function closeSidebar() {
        sidebar.classList.remove("open");
        overlay.classList.remove("show");
    }

    menuToggle.addEventListener("click", () => {
        sidebar.classList.toggle("open");
        overlay.classList.toggle("show");
    });

    overlay.addEventListener("click", closeSidebar);

    document.querySelectorAll(".nav-link").forEach(link => {
        link.addEventListener("click", closeSidebar);
    });

    // ออกจากระบบ
    $("logoutBtn").addEventListener("click", () => {
        if (confirm("คุณต้องการออกจากระบบใช่หรือไม่?")) {
            localStorage.removeItem("repairUser");
            window.location.href = "login.html";
        }
    });

    // โหลดข้อมูลใหม่เมื่อกลับมาหน้านี้
    window.addEventListener("storage", event => {
        if (event.key === "repairRequests") {
            updateDashboard();
        }
    });

    updateDashboard();
});
