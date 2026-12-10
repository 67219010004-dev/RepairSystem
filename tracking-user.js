
/* =====================================================
   RepairSystem - TRACKING USER
   ติดตามสถานะงานซ่อมสำหรับลูกค้า

   Shared Storage:
   - repairRequests
   - repairUser
   - selectedRepairId

   เชื่อมต่อ:
   - Request User
   - Staff
   - Technician
   - History User
===================================================== */

document.addEventListener("DOMContentLoaded", () => {

    // =================================================
    // CONFIG
    // =================================================

    const REQUEST_KEY = "repairRequests";
    const SESSION_KEY = "repairUser";
    const SELECTED_KEY = "selectedRepairId";

    const $ = id => document.getElementById(id);

    const user = (() => {
        try {
            return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
        } catch (error) {
            console.error("[RepairSystem] Session ไม่ถูกต้อง", error);
            return null;
        }
    })();

    if (!user) {
        alert("กรุณาเข้าสู่ระบบก่อนใช้งาน");
        location.href = "login.html";
        return;
    }

    let allRepairs = [];
    let selectedRepairId = localStorage.getItem(SELECTED_KEY) || "";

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

    // =================================================
    // COMMON HELPERS
    // =================================================

    function clean(value) {
        if (value === null || value === undefined) return "";
        if (typeof value === "object") return "";
        return String(value).trim();
    }

    function setText(id, value) {
        const element = $(id);
        if (element) element.textContent = value ?? "-";
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    // =================================================
    // USER INFORMATION
    // =================================================

    const displayName =
        clean(user.fullname) ||
        clean(user.fullName) ||
        clean(user.name) ||
        clean(user.username) ||
        "ผู้ใช้งาน";

    setText("headerName", displayName);

    setText(
        "currentDate",
        new Date().toLocaleDateString("th-TH", {
            day: "numeric",
            month: "long",
            year: "numeric"
        })
    );

    // =================================================
    // SIDEBAR
    // =================================================

    const sidebar = $("sidebar");
    const overlay = $("sidebarOverlay");

    $("menuToggle")?.addEventListener("click", () => {
        sidebar?.classList.toggle("open");
        overlay?.classList.toggle("show");
    });

    overlay?.addEventListener("click", closeSidebar);

    document.querySelectorAll(".nav-link").forEach(link => {
        link.addEventListener("click", closeSidebar);
    });

    function closeSidebar() {
        sidebar?.classList.remove("open");
        overlay?.classList.remove("show");
    }

    // =================================================
    // LOGOUT
    // =================================================

    $("logoutBtn")?.addEventListener("click", () => {
        if (!confirm("คุณต้องการออกจากระบบใช่หรือไม่?")) return;

        localStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(SELECTED_KEY);

        location.href = "login.html";
    });

    // =================================================
    // STORAGE
    // =================================================

    function getStoredRepairs() {
        try {
            const raw = localStorage.getItem(REQUEST_KEY);

            if (!raw) return [];

            const data = JSON.parse(raw);

            if (!Array.isArray(data)) {
                console.error("[RepairSystem] repairRequests ไม่ใช่ Array");
                return [];
            }

            return data;

        } catch (error) {
            console.error("[RepairSystem] อ่าน repairRequests ไม่สำเร็จ", error);
            return [];
        }
    }

    // =================================================
    // USER OWNERSHIP
    // =================================================

    function getUserRepairs() {
        const userId = clean(user.userId || user.id || user.accountId);
        const username = clean(user.username).toLowerCase();
        const email = clean(user.email).toLowerCase();

        return getStoredRepairs()
            .filter(repair => {

                const repairUserId = clean(repair.userId);
                const repairUsername = clean(repair.username).toLowerCase();
                const repairEmail = clean(repair.email).toLowerCase();

                // มี User ID ให้ตรวจด้วย ID เท่านั้น
                if (userId) {
                    return repairUserId === userId;
                }

                // ไม่มี ID จึงใช้ Username
                if (username) {
                    return repairUsername === username;
                }

                // ไม่มีทั้ง ID และ Username จึงใช้ Email
                if (email) {
                    return repairEmail === email;
                }

                return false;
            })
            .sort((a, b) => getDateValue(b) - getDateValue(a));
    }

    // =================================================
    // REPAIR DATA HELPERS
    // =================================================

    // ID จริง ใช้ค้นหาและอ้างอิงรายการ
    function getActualRepairId(repair) {
        return clean(
            repair.id ||
            repair.requestId ||
            repair.jobId ||
            repair.repairId
        );
    }

    // เลขงาน ใช้แสดงให้ลูกค้าเห็น
    function getDisplayRepairCode(repair) {
        return clean(
            repair.repairCode ||
            repair.repairId ||
            repair.jobNumber ||
            repair.id ||
            "-"
        );
    }

    function getRepairStatus(repair) {
        return clean(
            repair.status ||
            repair.repairStatus ||
            repair.currentStatus ||
            repair.workStatus ||
            repair.statusName
        ) || "รอดำเนินการ";
    }

    function getDeviceName(repair) {
        return clean(
            repair.deviceName ||
            repair.device ||
            repair.deviceType
        ) || "ไม่ระบุอุปกรณ์";
    }

    function getProblem(repair) {
        return clean(
            repair.problemDetail ||
            repair.problem ||
            repair.description
        ) || "ไม่มีรายละเอียด";
    }

    function getTechnicianName(repair) {
        return clean(
            repair.technicianName ||
            repair.assignedTechnicianName ||
            repair.assignedToName ||
            repair.techName ||
            repair.technician
        ) || "รอมอบหมาย";
    }

    function getDateValue(repair) {
        const value = repair.createdAt || repair.date || "";
        const time = new Date(value).getTime();

        return Number.isNaN(time) ? 0 : time;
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

    // =================================================
    // STATUS STYLE
    // =================================================

    function getStatusClass(status) {
        if (status === "ไม่รับซ่อม" || status === "ยกเลิก") {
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

        if (processingStatuses.includes(status)) {
            return "status-progress";
        }

        return "status-pending";
    }

    // =================================================
    // SUMMARY
    // =================================================

    function renderSummary() {
        setText("totalCount", allRepairs.length);

        setText(
            "processingCount",
            allRepairs.filter(repair =>
                processingStatuses.includes(getRepairStatus(repair))
            ).length
        );

        setText(
            "completedCount",
            allRepairs.filter(repair =>
                completedStatuses.includes(getRepairStatus(repair))
            ).length
        );
    }

    // =================================================
    // REPAIR LIST
    // =================================================

    function renderRepairList() {
        const list = $("repairList");

        if (!list) return;

        const keyword = clean($("searchRepair")?.value).toLowerCase();
        const filterStatus = $("statusFilter")?.value || "all";

        const filtered = allRepairs.filter(repair => {
            const status = getRepairStatus(repair);

            const searchText = [
                getDisplayRepairCode(repair),
                getDeviceName(repair),
                repair.problemTitle,
                getProblem(repair),
                repair.assetNumber,
                repair.location
            ].join(" ").toLowerCase();

            return (
                searchText.includes(keyword) &&
                (filterStatus === "all" || status === filterStatus)
            );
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
            const actualId = getActualRepairId(repair);
            const status = getRepairStatus(repair);
            const displayCode = getDisplayRepairCode(repair);
            const selected = selectedRepairId === actualId;

            return `
                <div class="repair-card ${selected ? "selected" : ""}"
                     data-id="${escapeHTML(actualId)}">

                    <div class="repair-card-top">
                        <span class="repair-number">
                            <i class="fa-solid fa-hashtag"></i>
                            ${escapeHTML(displayCode)}
                        </span>

                        <span class="repair-date">
                            <i class="fa-regular fa-calendar"></i>
                            ${escapeHTML(formatDate(repair.createdAt || repair.date))}
                        </span>
                    </div>

                    <div class="repair-device">
                        <div class="repair-device-icon">
                            <i class="fa-solid fa-computer"></i>
                        </div>

                        <div class="repair-device-info">
                            <strong>${escapeHTML(getDeviceName(repair))}</strong>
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
                const actualId = card.dataset.id;

                const repair = allRepairs.find(item =>
                    getActualRepairId(item) === actualId
                );

                if (!repair) return;

                selectedRepairId = actualId;

                localStorage.setItem(SELECTED_KEY, actualId);

                renderRepairList();
                renderDetail(repair);
            });
        });
    }

    // =================================================
    // REPAIR DETAIL
    // =================================================

    function renderDetail(repair) {
        if ($("detailEmpty")) $("detailEmpty").hidden = true;
        if ($("detailContent")) $("detailContent").hidden = false;

        const status = getRepairStatus(repair);

        setText("detailRepairId", getDisplayRepairCode(repair));
        setText("detailStatus", status);

        if ($("detailStatus")) {
            $("detailStatus").className =
                `status-badge ${getStatusClass(status)}`;
        }

        setText("detailDevice", getDeviceName(repair));

        setText(
            "detailAsset",
            "หมายเลขครุภัณฑ์: " + (repair.assetNumber || "ไม่ระบุ")
        );

        setText(
            "detailDate",
            formatDate(repair.createdAt || repair.date)
        );

        setText("detailLocation", repair.location || "ไม่ระบุ");
        setText("detailTechnician", getTechnicianName(repair));
        setText("detailPriority", repair.priority || "ปกติ");
        setText("detailProblemTitle", repair.problemTitle || "ไม่ได้ระบุหัวข้อปัญหา");
        setText("detailProblem", getProblem(repair));

        setText(
            "detailUpdated",
            formatDateTime(repair.updatedAt || repair.createdAt || repair.date)
        );

        // อะไหล่ที่ช่างใช้ซ่อมอุปกรณ์ของคุณ (ไม่แสดงราคา)
        if (window.FixItParts) window.FixItParts.mountUsed($("detailContent"), repair, {});

        renderTimeline(repair);
    }

    // =================================================
    // TIMELINE
    // =================================================

    function renderTimeline(repair) {
        const timeline = $("repairTimeline");

        if (!timeline) return;

        const status = getRepairStatus(repair);

        if (status === "ไม่รับซ่อม" || status === "ยกเลิก") {
            const history = Array.isArray(repair.statusHistory)
                ? repair.statusHistory
                : [];

            const lastEvent = history[history.length - 1] || {};

            timeline.innerHTML = `
                <div class="timeline-item rejected">
                    <div class="timeline-dot">
                        <i class="fa-solid fa-xmark"></i>
                    </div>

                    <div class="timeline-text">
                        <strong>${escapeHTML(status)}</strong>
                        <small>${escapeHTML(
                            lastEvent.note ||
                            repair.statusNote ||
                            "คำขอแจ้งซ่อมนี้ไม่ได้รับการดำเนินการ"
                        )}</small>
                        <small>${escapeHTML(formatDateTime(
                            lastEvent.updatedAt || repair.updatedAt
                        ))}</small>
                    </div>
                </div>
            `;
            return;
        }

        const currentIndex = statusSteps.indexOf(status);

        // งานยังไม่เริ่มดำเนินการ
        if (currentIndex === -1) {
            timeline.innerHTML = `
                <div class="timeline-item current">
                    <div class="timeline-dot">
                        <i class="fa-solid fa-hourglass-half"></i>
                    </div>

                    <div class="timeline-text">
                        <strong>${escapeHTML(status)}</strong>
                        <small>${escapeHTML(
                            repair.statusNote ||
                            repair.latestNote ||
                            "ระบบได้รับคำขอแจ้งซ่อมแล้ว"
                        )}</small>
                        <small>${escapeHTML(formatDateTime(
                            repair.createdAt || repair.date
                        ))}</small>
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

        const history = Array.isArray(repair.statusHistory)
            ? repair.statusHistory
            : [];

        timeline.innerHTML = statusSteps.map((step, index) => {
            const isDone = index < currentIndex;
            const isCurrent = index === currentIndex;

            const historyEntry = [...history].reverse().find(entry =>
                entry &&
                typeof entry === "object" &&
                (
                    entry.status === step ||
                    entry.newStatus === step
                )
            );

            let icon = "fa-circle";
            if (isDone) icon = "fa-check";
            if (isCurrent) icon = "fa-circle-dot";

            let className = "";
            if (isDone) className = "done";
            if (isCurrent) className = "current";

            let description = "";

            if (historyEntry) {
                description = [
                    historyEntry.note || "",
                    formatDateTime(historyEntry.updatedAt || historyEntry.date)
                ].filter(Boolean).join(" • ");
            } else if (isCurrent) {
                description = repair.statusNote ||
                    repair.latestNote ||
                    "สถานะปัจจุบันของงานซ่อม";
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
                        ${description
                            ? `<small>${escapeHTML(description)}</small>`
                            : ""}
                    </div>
                </div>
            `;
        }).join("");
    }

    // =================================================
    // REFRESH
    // =================================================

    function refreshPage() {
        allRepairs = getUserRepairs();

        renderSummary();
        renderRepairList();

        let selectedRepair = allRepairs.find(repair =>
            getActualRepairId(repair) === selectedRepairId
        );

        if (!selectedRepair && allRepairs.length > 0) {
            selectedRepair = allRepairs[0];

            selectedRepairId = getActualRepairId(selectedRepair);

            localStorage.setItem(SELECTED_KEY, selectedRepairId);

            renderRepairList();
        }

        if (selectedRepair) {
            renderDetail(selectedRepair);
        } else {
            selectedRepairId = "";
            localStorage.removeItem(SELECTED_KEY);

            if ($("detailEmpty")) $("detailEmpty").hidden = false;
            if ($("detailContent")) $("detailContent").hidden = true;
        }
    }

    // =================================================
    // EVENTS
    // =================================================

    $("searchRepair")?.addEventListener("input", renderRepairList);
    $("statusFilter")?.addEventListener("change", renderRepairList);

    // รับข้อมูลเมื่อหน้าอื่นแก้ไข repairRequests
    window.addEventListener("storage", event => {
        if (event.key === REQUEST_KEY || event.key === null) {
            refreshPage();
        }

        if (event.key === SELECTED_KEY) {
            selectedRepairId = localStorage.getItem(SELECTED_KEY) || "";
            refreshPage();
        }
    });

    // กลับมาหน้านี้แล้วอ่านข้อมูลล่าสุด
    window.addEventListener("focus", refreshPage);
    window.addEventListener("pageshow", refreshPage);

    // เริ่มต้น
    refreshPage();

    console.log("[RepairSystem] Tracking User connected to repairRequests");
});
