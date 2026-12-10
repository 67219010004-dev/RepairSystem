
/* =====================================================
   RepairSystem - HISTORY USER
   ประวัติการแจ้งซ่อมของผู้ใช้งาน

   Shared Storage:
   - repairRequests
   - repairUser
   - selectedRepairId
===================================================== */

document.addEventListener("DOMContentLoaded", () => {

    // =================================================
    // CONFIG
    // =================================================

    const SESSION_KEY = "repairUser";
    const STORAGE_KEY = "repairRequests";
    const SELECTED_KEY = "selectedRepairId";
    const ITEMS_PER_PAGE = 8;

    const $ = id => document.getElementById(id);

    let currentPage = 1;
    let allRepairs = [];

    // =================================================
    // SESSION
    // =================================================

    function readSession() {
        try {
            return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
        } catch (error) {
            console.error("[RepairSystem] อ่าน Session ไม่สำเร็จ", error);
            return null;
        }
    }

    const user = readSession();

    if (!user) {
        alert("กรุณาเข้าสู่ระบบก่อนใช้งาน");
        location.href = "login.html";
        return;
    }

    function clean(value) {
        if (value === null || value === undefined) return "";
        if (typeof value === "object") return "";
        return String(value).trim();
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

    function setText(id, value) {
        const element = $(id);
        if (element) element.textContent = value ?? "-";
    }

    // =================================================
    // USER INFORMATION
    // =================================================

    const displayName =
        clean(user.fullname) ||
        clean(user.fullName) ||
        clean(user.displayName) ||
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

    function closeSidebar() {
        sidebar?.classList.remove("open");
        overlay?.classList.remove("show");
    }

    overlay?.addEventListener("click", closeSidebar);

    document.querySelectorAll(".nav-link").forEach(link => {
        link.addEventListener("click", closeSidebar);
    });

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
    // READ SHARED STORAGE
    // =================================================

    function getStoredRepairs() {
        const raw = localStorage.getItem(STORAGE_KEY);

        if (raw === null) return [];

        try {
            const data = JSON.parse(raw);

            if (!Array.isArray(data)) {
                throw new Error("repairRequests ไม่ใช่ Array");
            }

            return data;

        } catch (error) {
            console.error("[RepairSystem] อ่าน repairRequests ไม่สำเร็จ", error);

            // ห้ามเขียน [] ทับข้อมูลเดิมเมื่อ JSON ผิดพลาด
            return null;
        }
    }

    // =================================================
    // REPAIR ID
    // =================================================

    // ID จริงของรายการ ใช้ค้นหาและเปิดรายละเอียด
    // id เป็นรหัสหลัก ส่วนฟิลด์อื่นรองรับข้อมูลเก่า
    function getActualRepairId(repair) {
        return clean(
            repair.id ||
            repair.requestId ||
            repair.jobId ||
            repair.repairId ||
            repair.repairCode
        );
    }

    // เลขงานสำหรับแสดงให้ผู้ใช้งานเห็น
    function getDisplayRepairCode(repair) {
        return clean(
            repair.repairCode ||
            repair.repairId ||
            repair.jobNumber ||
            repair.id ||
            "-"
        );
    }

    // =================================================
    // USER OWNERSHIP
    // =================================================

    function getCurrentUserId() {
        return clean(
            user.userId ||
            user.id ||
            user.accountId
        );
    }

    function isMyRepair(repair) {
        const userId = getCurrentUserId();

        const username = clean(user.username).toLowerCase();
        const email = clean(user.email).toLowerCase();

        const repairUserId = clean(repair.userId);
        const repairUsername = clean(repair.username).toLowerCase();
        const repairEmail = clean(repair.email).toLowerCase();

        // ถ้าทั้งบัญชีและรายการมี userId
        // ต้องตรงกันเท่านั้น ห้ามใช้ username กลบ ID ที่ไม่ตรง
        if (userId && repairUserId) {
            return userId === repairUserId;
        }

        // รองรับข้อมูลเก่าที่ไม่มี userId ฝั่งใดฝั่งหนึ่ง
        if (username && repairUsername) {
            return username === repairUsername;
        }

        // ใช้ Email เป็นทางเลือกสำหรับข้อมูลเก่า
        if (email && repairEmail) {
            return email === repairEmail;
        }

        return false;
    }

    function getUserRepairs() {
        const repairs = getStoredRepairs();

        if (repairs === null) return null;

        return repairs
            .filter(isMyRepair)
            .sort((a, b) => getDateValue(b) - getDateValue(a));
    }

    // =================================================
    // REPAIR DATA HELPERS
    // =================================================

    function getStatus(repair) {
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

    function getProblemTitle(repair) {
        return clean(
            repair.problemTitle ||
            repair.problemName ||
            repair.issueTitle ||
            repair.problem ||
            repair.problemDetail ||
            repair.description
        ) || "ไม่ระบุ";
    }

    function getProblem(repair) {
        return clean(
            repair.problemDetail ||
            repair.problem ||
            repair.description ||
            repair.problemTitle
        ) || "ไม่มีรายละเอียด";
    }

    function getTechnicianName(repair) {
        return clean(
            repair.technicianName ||
            repair.assignedTechnicianName ||
            repair.assignedToName ||
            repair.techName ||
            repair.technician
        ) || "ยังไม่มอบหมาย";
    }

    function getDateValue(repair) {
        const value =
            repair.createdAt ||
            repair.date ||
            "";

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
    // STATUS GROUPS
    // =================================================

    const completedStatuses = [
        "ซ่อมเสร็จ",
        "ชำระเงินแล้ว",
        "ส่งมอบแล้ว",
        "เสร็จสิ้น",
        "เสร็จสิ้นแล้ว"
    ];

    const rejectedStatuses = [
        "ไม่รับซ่อม",
        "ยกเลิก"
    ];

    const waitingStatuses = [
        "รอลูกค้าอนุมัติ",
        "รออะไหล่"
    ];

    const processingStatuses = [
        "รับเครื่องแล้ว",
        "กำลังตรวจสอบ",
        "กำลังซ่อม"
    ];

    function getStatusClass(status) {
        if (rejectedStatuses.includes(status)) {
            return "status-rejected";
        }

        if (completedStatuses.includes(status)) {
            return "status-completed";
        }

        if (waitingStatuses.includes(status)) {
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
            "completedCount",
            allRepairs.filter(repair =>
                completedStatuses.includes(getStatus(repair))
            ).length
        );

        setText(
            "rejectedCount",
            allRepairs.filter(repair =>
                rejectedStatuses.includes(getStatus(repair))
            ).length
        );
    }

    // =================================================
    // FILTER
    // =================================================

    function getFilteredRepairs() {
        const keyword = clean($("searchInput")?.value).toLowerCase();
        const selectedStatus = $("statusFilter")?.value || "all";
        const sort = $("sortFilter")?.value || "newest";

        const result = allRepairs.filter(repair => {

            const searchText = [
                getDisplayRepairCode(repair),
                getActualRepairId(repair),
                repair.username,
                repair.reporterName,
                repair.reporter,
                repair.deviceType,
                getDeviceName(repair),
                getProblemTitle(repair),
                getProblem(repair),
                repair.assetNumber,
                repair.location,
                getTechnicianName(repair)
            ].map(clean).join(" ").toLowerCase();

            const matchesKeyword = searchText.includes(keyword);

            const matchesStatus =
                selectedStatus === "all" ||
                getStatus(repair) === selectedStatus;

            return matchesKeyword && matchesStatus;
        });

        result.sort((a, b) => {
            return sort === "oldest"
                ? getDateValue(a) - getDateValue(b)
                : getDateValue(b) - getDateValue(a);
        });

        return result;
    }

    // =================================================
    // RENDER TABLE
    // =================================================

    function renderTable() {
        const tbody = $("historyTableBody");
        if (!tbody) return;

        const filtered = getFilteredRepairs();
        const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);

        if (totalPages > 0 && currentPage > totalPages) {
            currentPage = totalPages;
        }

        if (currentPage < 1) currentPage = 1;

        if (filtered.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" class="empty-cell">
                        <i class="fa-regular fa-folder-open"></i>
                        ไม่พบประวัติการแจ้งซ่อม
                        <br>
                        <small>ลองเปลี่ยนคำค้นหาหรือเลือกสถานะอื่น</small>
                    </td>
                </tr>
            `;

            setText("resultCount", "แสดง 0 รายการ");
            setText("paginationInfo", "ไม่มีรายการ");

            if ($("pagination")) {
                $("pagination").innerHTML = "";
            }

            return;
        }

        const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;

        const pageItems = filtered.slice(
            startIndex,
            startIndex + ITEMS_PER_PAGE
        );

        tbody.innerHTML = pageItems.map(repair => {
            const status = getStatus(repair);
            const actualId = getActualRepairId(repair);

            return `
                <tr>
                    <td>
                        <span class="repair-id">
                            ${escapeHTML(getDisplayRepairCode(repair))}
                        </span>
                    </td>

                    <td>
                        <span class="device-name">
                            ${escapeHTML(getDeviceName(repair))}
                        </span>
                    </td>

                    <td>
                        <span class="problem-name"
                              title="${escapeHTML(getProblemTitle(repair))}">
                            ${escapeHTML(getProblemTitle(repair))}
                        </span>
                    </td>

                    <td class="date-cell">
                        ${escapeHTML(formatDate(repair.createdAt || repair.date))}
                    </td>

                    <td class="technician-cell">
                        ${escapeHTML(getTechnicianName(repair))}
                    </td>

                    <td>
                        <span class="status-badge ${getStatusClass(status)}">
                            ${escapeHTML(status)}
                        </span>
                    </td>

                    <td>
                        <button class="view-btn"
                                type="button"
                                data-id="${escapeHTML(actualId)}"
                                title="ดูรายละเอียด">
                            <i class="fa-solid fa-eye"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join("");

        tbody.querySelectorAll(".view-btn").forEach(button => {
            button.addEventListener("click", () => {
                const repair = allRepairs.find(item =>
                    getActualRepairId(item) === button.dataset.id
                );

                if (repair) openDetail(repair);
            });
        });

        const endIndex = Math.min(
            startIndex + ITEMS_PER_PAGE,
            filtered.length
        );

        setText(
            "resultCount",
            `แสดง ${startIndex + 1}-${endIndex} จาก ${filtered.length} รายการ`
        );

        setText(
            "paginationInfo",
            `หน้า ${currentPage} จาก ${totalPages}`
        );

        renderPagination(totalPages);
    }

    // =================================================
    // PAGINATION
    // =================================================

    function renderPagination(totalPages) {
        const pagination = $("pagination");
        if (!pagination) return;

        if (totalPages <= 1) {
            pagination.innerHTML = "";
            return;
        }

        let html = `
            <button class="page-btn"
                    data-page="prev"
                    ${currentPage === 1 ? "disabled" : ""}>
                <i class="fa-solid fa-chevron-left"></i>
            </button>
        `;

        for (let page = 1; page <= totalPages; page++) {
            html += `
                <button class="page-btn ${page === currentPage ? "active" : ""}"
                        data-page="${page}">
                    ${page}
                </button>
            `;
        }

        html += `
            <button class="page-btn"
                    data-page="next"
                    ${currentPage === totalPages ? "disabled" : ""}>
                <i class="fa-solid fa-chevron-right"></i>
            </button>
        `;

        pagination.innerHTML = html;

        pagination.querySelectorAll(".page-btn").forEach(button => {
            button.addEventListener("click", () => {
                const value = button.dataset.page;

                if (value === "prev") currentPage--;
                else if (value === "next") currentPage++;
                else currentPage = Number(value);

                renderTable();
            });
        });
    }

    // =================================================
    // DETAIL MODAL
    // =================================================

    function openDetail(repair) {
        const status = getStatus(repair);

        // เก็บ ID จริงไว้ให้หน้าอื่นใช้งานต่อได้
        const actualId = getActualRepairId(repair);

        if (actualId) {
            localStorage.setItem(SELECTED_KEY, actualId);
        }

        setText("modalRepairId", getDisplayRepairCode(repair));

        if ($("modalStatus")) {
            $("modalStatus").textContent = status;
            $("modalStatus").className =
                `status-badge ${getStatusClass(status)}`;
        }

        setText("modalDeviceType", repair.deviceType || "ไม่ระบุ");
        setText("modalDeviceName", getDeviceName(repair));
        setText("modalAsset", repair.assetNumber || "ไม่ระบุ");
        setText("modalLocation", repair.location || "ไม่ระบุ");
        setText("modalProblemTitle", getProblemTitle(repair));
        setText("modalProblem", getProblem(repair));
        setText("modalPriority", repair.priority || "ปกติ");

        setText(
            "modalDate",
            formatDateTime(repair.createdAt || repair.date)
        );

        setText("modalTechnician", getTechnicianName(repair));

        setText(
            "modalUpdated",
            formatDateTime(
                repair.updatedAt ||
                repair.createdAt ||
                repair.date
            )
        );

        const imageSection = $("modalImageSection");
        const image = $("modalImage");

        if (imageSection && image) {
            if (repair.image) {
                image.src = repair.image;
                imageSection.hidden = false;
            } else {
                image.removeAttribute("src");
                imageSection.hidden = true;
            }
        }

        $("detailModal")?.classList.add("show");
        document.body.style.overflow = "hidden";
    }

    function closeDetail() {
        $("detailModal")?.classList.remove("show");
        document.body.style.overflow = "";
    }

    $("closeModal")?.addEventListener("click", closeDetail);
    $("closeModalBottom")?.addEventListener("click", closeDetail);

    $("detailModal")?.addEventListener("click", event => {
        if (event.target === $("detailModal")) {
            closeDetail();
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeDetail();
    });

    // =================================================
    // FILTER EVENTS
    // =================================================

    $("searchInput")?.addEventListener("input", () => {
        currentPage = 1;
        renderTable();
    });

    $("statusFilter")?.addEventListener("change", () => {
        currentPage = 1;
        renderTable();
    });

    $("sortFilter")?.addEventListener("change", () => {
        currentPage = 1;
        renderTable();
    });

    // =================================================
    // REFRESH DATA
    // =================================================

    function refreshPage() {
        const repairs = getUserRepairs();

        // ถ้าอ่านข้อมูลไม่ได้ ห้ามแสดงว่าไม่มีประวัติ
        if (repairs === null) {
            console.error("[RepairSystem] ไม่สามารถโหลดประวัติได้");
            return;
        }

        allRepairs = repairs;

        renderSummary();
        renderTable();
    }

    window.addEventListener("storage", event => {
        if (event.key === STORAGE_KEY || event.key === null) {
            refreshPage();
        }
    });

    window.addEventListener("focus", refreshPage);
    window.addEventListener("pageshow", refreshPage);

    // =================================================
    // INITIALIZE
    // =================================================

    refreshPage();

    console.log("[RepairSystem] History User connected to repairRequests");
});
