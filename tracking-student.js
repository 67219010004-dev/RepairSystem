
document.addEventListener("DOMContentLoaded", () => {
    const user = JSON.parse(localStorage.getItem("repairUser") || "null");

    if (!user) {
        alert("กรุณาเข้าสู่ระบบก่อนใช้งาน");
        window.location.href = "login.html";
        return;
    }

    // ตรวจสอบสิทธิ์นักเรียน
    if (user.role !== "student" && user.userType !== "student") {
        alert("หน้านี้สำหรับนักเรียน / นักศึกษาเท่านั้น");
        window.location.href = "login.html";
        return;
    }

    const $ = (id) => document.getElementById(id);

    const sidebar = $("sidebar");
    const overlay = $("sidebarOverlay");

    let allRepairs = [];
    let selectedRepairId = localStorage.getItem("selectedRepairId") || "";

    const statusSteps = [
        "รับเครื่องแล้ว",
        "กำลังตรวจสอบ",
        "รอลูกค้าอนุมัติ",
        "กำลังซ่อม",
        "รออะไหล่",
        "ซ่อมเสร็จ",
        "ชำระเงินแล้ว",
        "ส่งมอบแล้ว"
    ];

    const completedStatuses = [
        "ซ่อมเสร็จ",
        "ชำระเงินแล้ว",
        "ส่งมอบแล้ว"
    ];

    const processingStatuses = [
        "รับเครื่องแล้ว",
        "กำลังตรวจสอบ",
        "รอลูกค้าอนุมัติ",
        "กำลังซ่อม",
        "รออะไหล่"
    ];

    // -------------------------
    // USER INFORMATION
    // -------------------------

    const displayName =
        user.fullname ||
        user.fullName ||
        user.name ||
        user.username ||
        "ผู้ใช้งาน";

    $("headerName").textContent = "นักเรียน / นักศึกษา";

    $("currentDate").textContent = new Date().toLocaleDateString("th-TH", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });

    // -------------------------
    // SIDEBAR MOBILE
    // -------------------------

    $("menuToggle").addEventListener("click", () => {
        sidebar.classList.toggle("open");
        overlay.classList.toggle("show");
    });

    overlay.addEventListener("click", closeSidebar);

    function closeSidebar() {
        sidebar.classList.remove("open");
        overlay.classList.remove("show");
    }

    // -------------------------
    // LOGOUT
    // -------------------------

    $("logoutBtn").addEventListener("click", () => {
        if (confirm("คุณต้องการออกจากระบบใช่หรือไม่?")) {
            localStorage.removeItem("repairUser");
            localStorage.removeItem("selectedRepairId");
            window.location.href = "login.html";
        }
    });

    // -------------------------
    // STORAGE
    // -------------------------

    function getStoredRepairs() {
        try {
            const data = JSON.parse(
                localStorage.getItem("repairRequests") || "[]"
            );

            return Array.isArray(data) ? data : [];

        } catch (error) {
            console.error("ไม่สามารถอ่านข้อมูลรายการแจ้งซ่อมได้", error);
            return [];
        }
    }

    // ตรวจสอบว่าเป็นรายการของนักเรียนที่ล็อกอินอยู่หรือไม่
    function getUserRepairs() {
        const username = String(user.username || "").toLowerCase();
        const email = String(user.email || "").toLowerCase();
        const userId = String(user.id || user.userId || "");
        const studentId = String(
            user.studentId ||
            user.studentCode ||
            user.studentID ||
            ""
        ).toLowerCase();

        return getStoredRepairs()
            .filter(repair => {
                const repairUsername = String(
                    repair.username || ""
                ).toLowerCase();

                const repairEmail = String(
                    repair.email || ""
                ).toLowerCase();

                const repairUserId = String(
                    repair.userId || ""
                );

                const repairStudentId = String(
                    repair.studentId ||
                    repair.studentCode ||
                    ""
                ).toLowerCase();

                const reporterRole = String(
                    repair.reporterRole || ""
                ).toLowerCase();

                // ถ้าระบุ Role ไว้ ต้องเป็นรายการของนักเรียนเท่านั้น
                if (reporterRole && reporterRole !== "student") {
                    return false;
                }

                const isOwner =
                    (userId && repairUserId && repairUserId === userId) ||
                    (username && repairUsername && repairUsername === username) ||
                    (email && repairEmail && repairEmail === email) ||
                    (studentId && repairStudentId && repairStudentId === studentId);

                return isOwner;
            })
            .sort((a, b) => {
                return new Date(b.createdAt || b.date || 0) -
                       new Date(a.createdAt || a.date || 0);
            });
    }

    function getRepairId(repair) {
        return String(repair.id || repair.repairId || "");
    }

    function getRepairStatus(repair) {
        return repair.status || "รอดำเนินการ";
    }

    function getDeviceName(repair) {
        return repair.deviceName ||
               repair.device ||
               repair.deviceType ||
               "ไม่ระบุอุปกรณ์";
    }

    function getProblem(repair) {
        return repair.problemDetail ||
               repair.problem ||
               repair.description ||
               "ไม่มีรายละเอียด";
    }

    function formatDate(value) {
        if (!value) return "-";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return String(value);
        }

        return date.toLocaleDateString("th-TH", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    function formatDateTime(value) {
        if (!value) return "-";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return String(value);
        }

        return date.toLocaleString("th-TH", {
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        }) + " น.";
    }

    // -------------------------
    // STATUS STYLE
    // -------------------------

    function getStatusClass(status) {
        if (status === "ไม่รับซ่อม") {
            return "status-rejected";
        }

        if (completedStatuses.includes(status)) {
            return "status-completed";
        }

        if (
            status === "รอลูกค้าอนุมัติ" ||
            status === "รออะไหล่"
        ) {
            return "status-waiting";
        }

        if (
            status === "กำลังตรวจสอบ" ||
            status === "กำลังซ่อม" ||
            status === "รับเครื่องแล้ว"
        ) {
            return "status-progress";
        }

        return "status-pending";
    }

    // -------------------------
    // SUMMARY
    // -------------------------

    function renderSummary() {
        $("totalCount").textContent = allRepairs.length;

        $("processingCount").textContent = allRepairs.filter(repair =>
            processingStatuses.includes(getRepairStatus(repair))
        ).length;

        $("completedCount").textContent = allRepairs.filter(repair =>
            completedStatuses.includes(getRepairStatus(repair))
        ).length;
    }

    // -------------------------
    // REPAIR LIST
    // -------------------------

    function renderRepairList() {
        const list = $("repairList");
        const keyword = $("searchRepair").value.trim().toLowerCase();
        const filterStatus = $("statusFilter").value;

        const filtered = allRepairs.filter(repair => {
            const status = getRepairStatus(repair);

            const searchText = [
                repair.repairId,
                repair.id,
                getDeviceName(repair),
                repair.problemTitle,
                repair.assetNumber
            ].join(" ").toLowerCase();

            const matchesKeyword = searchText.includes(keyword);

            const matchesStatus =
                filterStatus === "all" || status === filterStatus;

            return matchesKeyword && matchesStatus;
        });

        if (filtered.length === 0) {
            list.innerHTML = `
                <div class="list-empty">
                    <i class="fa-regular fa-folder-open"></i>
                    <h3>ไม่พบรายการแจ้งซ่อม</h3>
                    <p>ยังไม่มีรายการที่ตรงกับเงื่อนไขการค้นหา</p>
                </div>
            `;
            return;
        }

        list.innerHTML = filtered.map(repair => {
            const id = getRepairId(repair);
            const status = getRepairStatus(repair);
            const displayId = repair.repairId || repair.id || "-";
            const device = getDeviceName(repair);
            const date = formatDate(repair.createdAt || repair.date);
            const selected = String(selectedRepairId) === id;

            return `
                <div class="repair-card ${selected ? "selected" : ""}"
                     data-id="${escapeHTML(id)}">

                    <div class="repair-card-top">
                        <span class="repair-number">
                            <i class="fa-solid fa-hashtag"></i>
                            ${escapeHTML(displayId)}
                        </span>
                        <span class="repair-date">
                            <i class="fa-regular fa-calendar"></i>
                            ${escapeHTML(date)}
                        </span>
                    </div>

                    <div class="repair-device">
                        <div class="repair-device-icon">
                            <i class="fa-solid fa-computer"></i>
                        </div>
                        <div class="repair-device-info">
                            <strong>${escapeHTML(device)}</strong>
                            <span>${escapeHTML(repair.problemTitle || "ไม่ได้ระบุหัวข้อปัญหา")}</span>
                        </div>
                    </div>

                    <div class="repair-card-bottom">
                        <small>
                            <i class="fa-solid fa-location-dot"></i>
                            ${escapeHTML(repair.location || "ไม่ระบุสถานที่")}
                        </small>
                        <span class="status-badge ${getStatusClass(status)}">
                            ${escapeHTML(status)}
                        </span>
                    </div>
                </div>
            `;
        }).join("");

        list.querySelectorAll(".repair-card").forEach(card => {
            card.addEventListener("click", () => {
                const repair = allRepairs.find(item =>
                    getRepairId(item) === card.dataset.id
                );

                if (repair) {
                    selectedRepairId = getRepairId(repair);

                    localStorage.setItem(
                        "selectedRepairId",
                        selectedRepairId
                    );

                    renderRepairList();
                    renderDetail(repair);
                }
            });
        });
    }

    // -------------------------
    // REPAIR DETAIL
    // -------------------------

    function renderDetail(repair) {
        $("detailEmpty").hidden = true;
        $("detailContent").hidden = false;

        const status = getRepairStatus(repair);

        $("detailRepairId").textContent =
            repair.repairId || repair.id || "-";

        $("detailStatus").textContent = status;

        $("detailStatus").className =
            `status-badge ${getStatusClass(status)}`;

        $("detailDevice").textContent = getDeviceName(repair);

        $("detailAsset").textContent =
            "หมายเลขครุภัณฑ์: " + (repair.assetNumber || "ไม่ระบุ");

        $("detailDate").textContent =
            formatDate(repair.createdAt || repair.date);

        $("detailLocation").textContent =
            repair.location || "ไม่ระบุ";

        $("detailTechnician").textContent =
            repair.technician || "รอมอบหมาย";

        $("detailPriority").textContent =
            repair.priority || "ปกติ";

        $("detailProblemTitle").textContent =
            repair.problemTitle || "ไม่ได้ระบุหัวข้อปัญหา";

        $("detailProblem").textContent = getProblem(repair);

        $("detailUpdated").textContent =
            formatDateTime(
                repair.updatedAt ||
                repair.createdAt ||
                repair.date
            );

        // อะไหล่ที่ช่างใช้ซ่อมอุปกรณ์ของคุณ (ไม่แสดงราคา)
        if (window.FixItParts) window.FixItParts.mountUsed($("detailContent"), repair, {});

        renderTimeline(repair);
    }

    // -------------------------
    // TIMELINE
    // -------------------------

    function renderTimeline(repair) {
        const timeline = $("repairTimeline");
        const status = getRepairStatus(repair);

        if (status === "ไม่รับซ่อม") {
            timeline.innerHTML = `
                <div class="timeline-item rejected">
                    <div class="timeline-dot">
                        <i class="fa-solid fa-xmark"></i>
                    </div>
                    <div class="timeline-text">
                        <strong>ไม่รับซ่อม</strong>
                        <small>คำขอแจ้งซ่อมนี้ไม่ได้รับการดำเนินการ</small>
                    </div>
                </div>
            `;
            return;
        }

        const currentIndex = statusSteps.indexOf(status);

        if (currentIndex === -1) {
            timeline.innerHTML = `
                <div class="timeline-item current">
                    <div class="timeline-dot">
                        <i class="fa-solid fa-hourglass-half"></i>
                    </div>
                    <div class="timeline-text">
                        <strong>รอดำเนินการ</strong>
                        <small>ระบบได้รับคำขอแจ้งซ่อมแล้ว</small>
                    </div>
                </div>

                ${statusSteps.map(step => `
                    <div class="timeline-item">
                        <div class="timeline-dot">
                            <i class="fa-solid fa-circle"></i>
                        </div>
                        <div class="timeline-text">
                            <strong>${escapeHTML(step)}</strong>
                        </div>
                    </div>
                `).join("")}
            `;
            return;
        }

        timeline.innerHTML = statusSteps.map((step, index) => {
            const isDone = index < currentIndex;
            const isCurrent = index === currentIndex;

            let icon = "fa-circle";

            if (isDone) icon = "fa-check";
            if (isCurrent) icon = "fa-circle-dot";

            let className = "";

            if (isDone) className = "done";
            if (isCurrent) className = "current";

            let description = "";

            if (isCurrent) {
                description = "สถานะปัจจุบันของงานซ่อม";
            } else if (isDone) {
                description = "ดำเนินการผ่านขั้นตอนนี้แล้ว";
            }

            return `
                <div class="timeline-item ${className}">
                    <div class="timeline-dot">
                        <i class="fa-solid ${icon}"></i>
                    </div>
                    <div class="timeline-text">
                        <strong>${escapeHTML(step)}</strong>
                        ${description ? `<small>${description}</small>` : ""}
                    </div>
                </div>
            `;
        }).join("");
    }

    // -------------------------
    // HTML ESCAPE
    // -------------------------

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    // -------------------------
    // REFRESH
    // -------------------------

    function refreshPage() {
        allRepairs = getUserRepairs();

        renderSummary();
        renderRepairList();

        const selectedRepair = allRepairs.find(repair =>
            getRepairId(repair) === String(selectedRepairId)
        );

        if (selectedRepair) {
            renderDetail(selectedRepair);

        } else if (allRepairs.length > 0) {
            selectedRepairId = getRepairId(allRepairs[0]);

            localStorage.setItem(
                "selectedRepairId",
                selectedRepairId
            );

            renderRepairList();
            renderDetail(allRepairs[0]);

        } else {
            selectedRepairId = "";

            localStorage.removeItem("selectedRepairId");

            $("detailEmpty").hidden = false;
            $("detailContent").hidden = true;
        }
    }

    $("searchRepair").addEventListener("input", renderRepairList);
    $("statusFilter").addEventListener("change", renderRepairList);

    // อัปเดตเมื่อข้อมูลเปลี่ยนจากหน้าอื่น
    window.addEventListener("storage", event => {
        if (event.key === "repairRequests") {
            refreshPage();
        }
    });

    refreshPage();
});
