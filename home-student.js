document.addEventListener("DOMContentLoaded", () => {

    const user = JSON.parse(localStorage.getItem("repairUser") || "null");

    if (!user) {
        window.location.href = "login.html";
        return;
    }

    const $ = (id) => document.getElementById(id);

    // =====================================
    // ข้อมูลผู้ใช้งาน
    // =====================================
    // แสดง "นักเรียน / นักศึกษา" แทนชื่อ "นักเรียนทดสอบ"
    // ข้อมูลบัญชีจริงยังคงใช้สำหรับค้นหารายการแจ้งซ่อม
    // =====================================

    const displayName = "นักเรียน / นักศึกษา";

    if ($("headerName")) {
        $("headerName").textContent = displayName;
    }

    if ($("welcomeName")) {
        $("welcomeName").textContent = displayName;
    }

    // =====================================
    // วันที่ปัจจุบัน
    // =====================================

    if ($("currentDate")) {
        $("currentDate").textContent = new Date().toLocaleDateString("th-TH", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    // =====================================
    // ระบุตัวตนเจ้าของรายการแจ้งซ่อม
    // =====================================

    function normalize(value) {
        if (value === undefined || value === null || value === "") {
            return null;
        }

        return String(value).trim().toLowerCase();
    }

    function getUserIdentifiers() {

        return [
            user.id,
            user.username,
            user.email,
            user.studentId,
            user.studentCode,
            user.studentID,
            user.code
        ]
        .map(normalize)
        .filter(Boolean);
    }

    // =====================================
    // ดึงรายการแจ้งซ่อมของผู้ใช้งาน
    // =====================================

    function getUserRepairs() {

        const requests = JSON.parse(
            localStorage.getItem("repairRequests") || "[]"
        );

        const userIdentifiers = getUserIdentifiers();

        return requests.filter(repair => {

            const ownerIdentifiers = [
                repair.userId,
                repair.user_id,
                repair.username,
                repair.userName,
                repair.email,
                repair.reporterId,
                repair.reporterUsername,
                repair.createdBy,
                repair.studentId,
                repair.studentCode,
                repair.studentID
            ]
            .map(normalize)
            .filter(Boolean);

            return ownerIdentifiers.some(value =>
                userIdentifiers.includes(value)
            );
        });
    }

    // =====================================
    // ตรวจสอบสถานะงานซ่อม
    // =====================================

    function getStatus(repair) {
        return repair.status ||
               repair.repairStatus ||
               "รอดำเนินการ";
    }

    function isCompleted(status) {

        return [
            "ซ่อมเสร็จ",
            "ชำระเงินแล้ว",
            "ส่งมอบแล้ว",
            "เสร็จสิ้น"
        ].includes(status);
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

    // =====================================
    // อัปเดตข้อมูลภาพรวม
    // =====================================

    function updateDashboard() {

        const repairs = getUserRepairs();

        const completed = repairs.filter(repair =>
            isCompleted(getStatus(repair))
        ).length;

        const processing = repairs.filter(repair =>
            isProcessing(getStatus(repair))
        ).length;

        if ($("totalCount")) {
            $("totalCount").textContent = repairs.length;
        }

        if ($("processingCount")) {
            $("processingCount").textContent = processing;
        }

        if ($("completedCount")) {
            $("completedCount").textContent = completed;
        }

        renderRecentRepairs(repairs);
    }

    // =====================================
    // แสดงรายการแจ้งซ่อมล่าสุด
    // =====================================

    function renderRecentRepairs(repairs) {

        const table = $("recentRepairTable");

        if (!table) return;

        const recent = [...repairs]
            .sort((a, b) => {

                const dateA = new Date(
                    a.createdAt || a.date || a.requestDate || 0
                );

                const dateB = new Date(
                    b.createdAt || b.date || b.requestDate || 0
                );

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

            const parsedDate = dateValue
                ? new Date(dateValue)
                : null;

            const date = parsedDate &&
                !Number.isNaN(parsedDate.getTime())
                ? parsedDate.toLocaleDateString("th-TH")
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
                    <td>
                        <strong>${escapeHTML(jobId)}</strong>
                    </td>

                    <td>${escapeHTML(device)}</td>

                    <td>${escapeHTML(date)}</td>

                    <td>
                        <span class="status ${statusClass}">
                            ${escapeHTML(status)}
                        </span>
                    </td>

                    <td>
                        <button
                            class="detail-btn"
                            data-repair-id="${escapeHTML(repair.id ?? jobId)}">

                            <i class="fa-regular fa-eye"></i>
                            ดูรายละเอียด
                        </button>
                    </td>
                </tr>
            `;

        }).join("");

        // ปุ่มดูรายละเอียด
        table.querySelectorAll(".detail-btn").forEach(button => {

            button.addEventListener("click", () => {

                const repairId = button.dataset.repairId;

                localStorage.setItem("selectedRepairId", repairId);

                window.location.href = "tracking-student.html";
            });

        });
    }

    // =====================================
    // ป้องกัน HTML Injection
    // =====================================

    function escapeHTML(value) {

        return String(value).replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    // =====================================
    // Sidebar สำหรับมือถือ
    // =====================================

    const sidebar = $("sidebar");
    const overlay = $("sidebarOverlay");
    const menuToggle = $("menuToggle");

    function closeSidebar() {

        if (sidebar) {
            sidebar.classList.remove("open");
        }

        if (overlay) {
            overlay.classList.remove("show");
        }
    }

    if (menuToggle && sidebar && overlay) {

        menuToggle.addEventListener("click", () => {

            sidebar.classList.toggle("open");
            overlay.classList.toggle("show");

        });

        overlay.addEventListener("click", closeSidebar);
    }

    document.querySelectorAll(".nav-link").forEach(link => {

        link.addEventListener("click", closeSidebar);

    });

    // =====================================
    // ออกจากระบบ
    // =====================================

    const logoutBtn = $("logoutBtn");

    if (logoutBtn) {

        logoutBtn.addEventListener("click", () => {

            if (confirm("คุณต้องการออกจากระบบใช่หรือไม่?")) {

                localStorage.removeItem("repairUser");

                window.location.href = "login.html";
            }

        });
    }

    // =====================================
    // อัปเดตเมื่อรายการแจ้งซ่อมเปลี่ยนแปลง
    // =====================================

    window.addEventListener("storage", event => {

        if (event.key === "repairRequests") {
            updateDashboard();
        }

    });

    // =====================================
    // โหลดข้อมูลครั้งแรก
    // =====================================

    updateDashboard();

});