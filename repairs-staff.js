
/* =====================================================
   REPAIRS STAFF.JS
   RepairSystem - รายการแจ้งซ่อมของเจ้าหน้าที่

   ใช้ข้อมูลกลางร่วมกันทั้งระบบ:
   - repairRequests
   - repairUser
   - repairTechnicians

   Student -> Staff -> Technician
   ===================================================== */

document.addEventListener("DOMContentLoaded", () => {

    // =====================================
    // CONFIG
    // =====================================

    const STORAGE_KEY = "repairRequests";
    const SESSION_KEY = "repairUser";
    const TECHNICIAN_KEY = "repairTechnicians";
    const ITEMS_PER_PAGE = 8;

    // สถานะคำขอใหม่ที่ยังรอเจ้าหน้าที่ดำเนินการ
    const NEW_REQUEST_STATUSES = [
        "รอตรวจสอบ",
        "แจ้งซ่อมใหม่",
        "รอดำเนินการ"
    ];

    const PENDING_STATUSES = [
        ...NEW_REQUEST_STATUSES,
        "รับเครื่องแล้ว",
        "กำลังตรวจสอบ"
    ];

    const WORKING_STATUSES = [
        "รอลูกค้าอนุมัติ",
        "กำลังซ่อม",
        "รออะไหล่"
    ];

    const COMPLETED_STATUSES = [
        "ซ่อมเสร็จ",
        "ชำระเงินแล้ว",
        "ส่งมอบแล้ว",
        "เสร็จสิ้น",
        "เสร็จสิ้นแล้ว"
    ];

    const REJECTED_STATUSES = [
        "ไม่รับซ่อม"
    ];

    let repairs = [];
    let technicians = [];
    let filteredRepairs = [];
    let currentPage = 1;
    let currentUser = null;

    const $ = id => document.getElementById(id);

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

    function escapeHTML(value) {
        return String(value ?? "-").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    function setText(id, value) {
        const element = $(id);

        if (element) {
            element.textContent = text(value) || "-";
        }
    }

    function normalize(value) {
        return text(value).toLowerCase();
    }

    function normalizeStatus(value) {
        return text(value).replace(/\s+/g, "");
    }

    // =====================================
    // LOCAL STORAGE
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
    // ตรวจสอบสิทธิ์ STAFF
    // =====================================

    function checkLogin() {
        const user = readStorage(SESSION_KEY);

        if (
            !user ||
            typeof user !== "object" ||
            normalize(user.role) !== "staff"
        ) {
            alert("กรุณาเข้าสู่ระบบเจ้าหน้าที่");
            window.location.href = "login.html";
            return null;
        }

        currentUser = user;

        const name = firstValue(
            user.fullname,
            user.fullName,
            user.name,
            user.username
        ) || "เจ้าหน้าที่";

        setText("staffName", name);

        const avatar = $("userAvatar");

        if (avatar) {
            avatar.textContent = name.charAt(0).toUpperCase();
        }

        return user;
    }

    // =====================================
    // โหลดข้อมูลแจ้งซ่อมและข้อมูลช่าง
    // =====================================

    function getRepairs() {
        const data = readStorage(STORAGE_KEY, []);

        if (!Array.isArray(data)) {
            console.error("ข้อมูล repairRequests ไม่ใช่ Array");
            return [];
        }

        return data.filter(item =>
            item && typeof item === "object"
        );
    }

    function getTechnicians() {
        const data = readStorage(TECHNICIAN_KEY, []);

        if (!Array.isArray(data)) {
            console.error("ข้อมูล repairTechnicians ไม่ใช่ Array");
            return [];
        }

        return data.filter(item =>
            item && typeof item === "object"
        );
    }

    // =====================================
    // ID งานซ่อม
    // =====================================

    // ID ภายในใช้สำหรับค้นหางาน
    // repairCode ใช้แสดงผลเท่านั้น
    function getActualRepairID(item) {
        return firstValue(
            item.id,
            item.requestId,
            item.jobId,
            item.repairId,
            item.repairCode,
            item.code
        );
    }

    // เลขที่แจ้งซ่อมสำหรับแสดงบนหน้าจอ
    function getRepairID(item) {
        return firstValue(
            item.repairCode,
            item.repairId,
            item.code,
            item.requestId,
            item.id
        ) || "-";
    }

    function findRepairByID(id) {
        const targetID = text(id);

        return repairs.find(item =>
            getActualRepairID(item) === targetID
        );
    }

    // =====================================
    // ข้อมูลผู้แจ้งซ่อม
    // =====================================

    function getCustomer(item) {
        const reporter = item.reporter;

        if (reporter && typeof reporter === "object") {
            return firstValue(
                reporter.fullname,
                reporter.fullName,
                reporter.name,
                reporter.username
            ) || firstValue(
                item.reporterName,
                item.customerName,
                item.requesterName,
                item.studentName,
                item.userFullname,
                item.fullname,
                item.fullName,
                item.name,
                item.username
            ) || "-";
        }

        return firstValue(
            item.reporterName,
            reporter,
            item.customerName,
            item.requesterName,
            item.studentName,
            item.userFullname,
            item.fullname,
            item.fullName,
            item.name,
            item.username
        ) || "-";
    }

    function getReporterRole(item) {
        const reporter = (
            item.reporter &&
            typeof item.reporter === "object"
        ) ? item.reporter : {};

        // ตรวจ userType ก่อน role เพราะบางบัญชีใช้ role = user
        const role = normalize(firstValue(
            item.reporterRole,
            item.reporterType,
            item.userType,
            reporter.userType,
            reporter.role,
            item.role
        ));

        if (
            role === "student" ||
            role === "นักเรียน" ||
            role === "นักศึกษา"
        ) {
            return "นักเรียน / นักศึกษา";
        }

        if (
            role === "teacher" ||
            role === "ครู" ||
            role === "บุคลากร"
        ) {
            return "ครู / บุคลากร";
        }

        if (role === "user") {
            return "ผู้ใช้งาน";
        }

        if (role === "staff") {
            return "เจ้าหน้าที่";
        }

        return role || "ไม่ระบุ";
    }

    // =====================================
    // ข้อมูลอุปกรณ์
    // =====================================

    function getDevice(item) {
        return firstValue(
            item.deviceName,
            item.deviceType,
            item.equipment,
            item.device,
            item.computerName,
            item.equipmentName,
            item.itemName,
            item.productName
        ) || "-";
    }

    // =====================================
    // ข้อมูลสถานะ
    // =====================================

    function getStatus(item) {
        return firstValue(
            item.status,
            item.repairStatus,
            item.currentStatus,
            item.workStatus,
            item.statusName
        ) || "รอดำเนินการ";
    }

    function isPending(item) {
        return PENDING_STATUSES.some(status =>
            normalizeStatus(status) === normalizeStatus(getStatus(item))
        );
    }

    function isNewRequest(item) {
        return NEW_REQUEST_STATUSES.some(status =>
            normalizeStatus(status) === normalizeStatus(getStatus(item))
        );
    }

    function isWorking(item) {
        return WORKING_STATUSES.some(status =>
            normalizeStatus(status) === normalizeStatus(getStatus(item))
        );
    }

    function isCompleted(item) {
        return COMPLETED_STATUSES.some(status =>
            normalizeStatus(status) === normalizeStatus(getStatus(item))
        );
    }

    function isRejected(item) {
        return REJECTED_STATUSES.some(status =>
            normalizeStatus(status) === normalizeStatus(getStatus(item))
        );
    }

    // =====================================
    // ข้อมูลวันที่ สถานที่ และปัญหา
    // =====================================

    function getDate(item) {
        return firstValue(
            item.createdAt,
            item.date,
            item.repairDate,
            item.requestDate,
            item.createdDate,
            item.timestamp
        ) || "-";
    }

    function getLocation(item) {
        return firstValue(
            item.location,
            item.room,
            item.building,
            item.department,
            item.place
        ) || "-";
    }

    function getProblem(item) {
        return firstValue(
            item.problemTitle,
            item.problemDetail,
            item.problem,
            item.description,
            item.detail,
            item.repairDetail,
            item.symptom,
            item.issue
        ) || "-";
    }

    function getPhone(item) {
        const reporter = (
            item.reporter &&
            typeof item.reporter === "object"
        ) ? item.reporter : {};

        return firstValue(
            item.phone,
            item.reporterPhone,
            item.phoneNumber,
            item.tel,
            item.telephone,
            item.mobile,
            reporter.phone,
            reporter.phoneNumber
        ) || "-";
    }

    function getPriority(item) {
        return firstValue(
            item.priority,
            item.urgency
        ) || "ปกติ";
    }

    // =====================================
    // ข้อมูลช่างผู้รับผิดชอบ
    // =====================================

    function getTechnicianObject(item) {
        const objects = [
            item.technician,
            item.assignedTechnician,
            item.assignedTo,
            item.repairTechnician
        ];

        return objects.find(value =>
            value && typeof value === "object"
        ) || {};
    }

    // อ่านรหัสช่างจากฟิลด์ที่ระบุว่าเป็น ID เท่านั้น
    function getAssignedTechnicianID(item) {
        const technicianObject = getTechnicianObject(item);

        const idFromObject = firstValue(
            technicianObject.technicianId,
            technicianObject.techId,
            /^TECH\d+$/i.test(text(technicianObject.id))
                ? technicianObject.id
                : ""
        );

        return firstValue(
            item.technicianId,
            item.assignedTechnicianId,
            item.assignedToId,
            item.techId,
            idFromObject
        );
    }

    function getTechnicianRecordID(technician) {
        const explicitID = firstValue(
            technician.technicianId,
            technician.techId
        );

        if (explicitID) return explicitID;

        const id = text(technician.id);

        if (/^TECH\d+$/i.test(id)) {
            return id;
        }

        return "";
    }

    function findTechnicianByID(id) {
        if (!id) return null;

        const targetID = text(id).toUpperCase();

        return technicians.find(technician => {
            const technicianID = getTechnicianRecordID(technician);

            return technicianID &&
                technicianID.toUpperCase() === targetID;
        }) || null;
    }

    function getTechnicianName(technician) {
        if (!technician) return "";

        return firstValue(
            technician.fullName,
            technician.fullname,
            technician.name,
            technician.displayName,
            technician.username
        );
    }

    function getTechnician(item) {
        const technicianObject = getTechnicianObject(item);
        const technicianID = getAssignedTechnicianID(item);

        // ถ้ามีรหัสช่าง ให้ยึดรหัสเป็นหลักเสมอ
        if (technicianID) {
            const technician = findTechnicianByID(technicianID);

            if (technician) {
                return getTechnicianName(technician) ||
                    "ไม่พบชื่อช่าง";
            }

            // มี ID แต่ไม่พบข้อมูล ห้ามนำชื่ออื่นมาแสดงแทน
            return "ไม่พบข้อมูลช่าง";
        }

        // รองรับข้อมูลเก่าที่ไม่มี ID เท่านั้น
        const legacyName = firstValue(
            item.technicianName,
            item.assignedTechnicianName,
            item.assignedToName,
            item.techName,
            typeof item.technician === "string"
                ? item.technician
                : "",
            typeof item.assignedTechnician === "string"
                ? item.assignedTechnician
                : "",
            technicianObject.fullName,
            technicianObject.fullname,
            technicianObject.name,
            technicianObject.username
        );

        return legacyName || "ยังไม่มอบหมาย";
    }

    // =====================================
    // CSS ตามสถานะ
    // =====================================

    function getStatusClass(status) {
        const normalized = normalizeStatus(status);

        if (PENDING_STATUSES.some(value =>
            normalizeStatus(value) === normalized
        )) {
            return "status-pending";
        }

        if (
            normalized === "รอลูกค้าอนุมัติ" ||
            normalized === "รออะไหล่"
        ) {
            return "status-waiting";
        }

        if (normalized === "กำลังซ่อม") {
            return "status-working";
        }

        if (COMPLETED_STATUSES.some(value =>
            normalizeStatus(value) === normalized
        )) {
            return "status-completed";
        }

        if (REJECTED_STATUSES.some(value =>
            normalizeStatus(value) === normalized
        )) {
            return "status-rejected";
        }

        return "status-pending";
    }

    // =====================================
    // จัดรูปแบบวันที่
    // =====================================

    function parseDate(value) {
        if (
            value === null ||
            value === undefined ||
            value === ""
        ) {
            return null;
        }

        if (typeof value === "number") {
            const date = new Date(value);

            return Number.isNaN(date.getTime()) ? null : date;
        }

        const raw = String(value).trim();

        // DD/MM/YYYY หรือ DD-MM-YYYY
        const match = raw.match(
            /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/
        );

        if (match) {
            const day = Number(match[1]);
            const month = Number(match[2]);
            let year = Number(match[3]);

            // แปลง พ.ศ. เป็น ค.ศ.
            if (year > 2400) {
                year -= 543;
            }

            const date = new Date(
                year,
                month - 1,
                day,
                Number(match[4] || 0),
                Number(match[5] || 0),
                Number(match[6] || 0)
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

        const date = new Date(raw);

        return Number.isNaN(date.getTime()) ? null : date;
    }

    function formatDate(value) {
        const date = parseDate(value);

        if (!date) {
            return text(value) || "-";
        }

        return date.toLocaleDateString("th-TH", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }

    function getDateValue(item) {
        const date = parseDate(getDate(item));

        return date ? date.getTime() : 0;
    }

    function sortNewestFirst(data) {
        return [...data].sort((a, b) =>
            getDateValue(b) - getDateValue(a)
        );
    }

    // =====================================
    // แสดงสถิติ
    // =====================================

    function renderSummary() {
        const total = repairs.length;
        const pending = repairs.filter(isPending).length;
        const working = repairs.filter(isWorking).length;
        const completed = repairs.filter(isCompleted).length;

        setText("totalCount", total);
        setText("pendingCount", pending);
        setText("workingCount", working);
        setText("completedCount", completed);
    }

    // =====================================
    // จำนวนคำขอแจ้งซ่อมใหม่ใน Sidebar
    // =====================================

    function updateNewRequestCount() {
        const badge = $("newRequestCount");

        if (!badge) return;

        // นับเฉพาะคำขอใหม่ที่ยังรอเจ้าหน้าที่รับดำเนินการ
        const count = repairs.filter(isNewRequest).length;

        badge.textContent = count;
        badge.style.display = count > 0
            ? "inline-flex"
            : "none";
    }

    // =====================================
    // ค้นหาและกรองข้อมูล
    // =====================================

    function filterRepairs() {
        const searchInput = $("searchInput");
        const statusFilter = $("statusFilter");

        const keyword = searchInput
            ? searchInput.value.trim().toLowerCase()
            : "";

        const selectedStatus = statusFilter
            ? statusFilter.value
            : "";

        filteredRepairs = repairs.filter(item => {

            const searchableText = [
                getRepairID(item),
                getCustomer(item),
                getReporterRole(item),
                item.studentId,
                item.username,
                getPhone(item),
                getDevice(item),
                getLocation(item),
                getProblem(item),
                item.problemDetail,
                item.assetNumber,
                getTechnician(item)
            ].map(text).join(" ").toLowerCase();

            const matchKeyword =
                searchableText.includes(keyword);

            const matchStatus =
                !selectedStatus ||
                selectedStatus === "all" ||
                getStatus(item) === selectedStatus;

            return matchKeyword && matchStatus;
        });

        currentPage = 1;
        renderTable();
    }

    // =====================================
    // แสดงตาราง
    // =====================================

    function renderTable() {
        const tbody = $("repairTableBody");

        if (!tbody) return;

        const total = filteredRepairs.length;

        const totalPages = Math.max(
            1,
            Math.ceil(total / ITEMS_PER_PAGE)
        );

        if (currentPage > totalPages) {
            currentPage = totalPages;
        }

        const start = (currentPage - 1) * ITEMS_PER_PAGE;

        const pageData = filteredRepairs.slice(
            start,
            start + ITEMS_PER_PAGE
        );

        if (pageData.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" class="empty-row">
                        <i class="fa-regular fa-folder-open"></i>
                        ไม่พบรายการแจ้งซ่อม
                    </td>
                </tr>
            `;
        } else {
            tbody.innerHTML = pageData.map((item, index) => {

                const status = getStatus(item);
                const statusClass = getStatusClass(status);
                const actualID = getActualRepairID(item);

                return `
                    <tr>
                        <td>${start + index + 1}</td>

                        <td>
                            <span class="repair-code">
                                ${escapeHTML(getRepairID(item))}
                            </span>
                        </td>

                        <td>
                            <span class="customer-name">
                                ${escapeHTML(getCustomer(item))}
                            </span>
                            <span class="sub-text">
                                ${escapeHTML(getReporterRole(item))}
                            </span>
                        </td>

                        <td>
                            <span class="device-name">
                                ${escapeHTML(getDevice(item))}
                            </span>
                        </td>

                        <td>
                            ${escapeHTML(formatDate(getDate(item)))}
                        </td>

                        <td>
                            <span class="status-badge ${statusClass}">
                                ${escapeHTML(status)}
                            </span>
                        </td>

                        <td>
                            <button
                                class="detail-btn"
                                type="button"
                                data-detail-id="${escapeHTML(actualID)}"
                            >
                                <i class="fa-regular fa-eye"></i>
                                ดูรายละเอียด
                            </button>
                        </td>
                    </tr>
                `;
            }).join("");
        }

        setText(
            "resultText",
            total === 0
                ? "ไม่พบรายการ"
                : `แสดง ${start + 1} - ${Math.min(
                    start + ITEMS_PER_PAGE,
                    total
                )} จาก ${total} รายการ`
        );

        setText("pageInfo", `${currentPage} / ${totalPages}`);

        const prevBtn = $("prevBtn");
        const nextBtn = $("nextBtn");

        if (prevBtn) {
            prevBtn.disabled = currentPage <= 1;
        }

        if (nextBtn) {
            nextBtn.disabled = currentPage >= totalPages;
        }

        // ปุ่มดูรายละเอียดใช้ ID ภายในของงาน
        tbody.querySelectorAll("[data-detail-id]").forEach(button => {
            button.addEventListener("click", () => {
                const id = button.dataset.detailId;
                const item = findRepairByID(id);

                if (item) {
                    openDetail(item);
                } else {
                    alert("ไม่พบรายการแจ้งซ่อมนี้");
                }
            });
        });
    }

    // =====================================
    // เปิดหน้าต่างรายละเอียด
    // =====================================

    function openDetail(item) {
        if (!item) return;

        const modalBody = $("modalBody");
        const modal = $("detailModal");

        if (!modalBody || !modal) return;

        const fields = [
            ["ชื่อผู้แจ้งซ่อม", getCustomer(item)],
            ["ประเภทผู้แจ้ง", getReporterRole(item)],
            ["รหัสนักเรียน / นักศึกษา", item.studentId],
            ["แผนก / สาขา", item.department],
            ["ระดับชั้น", item.studentClass],
            ["เบอร์ติดต่อ", getPhone(item)],
            ["อีเมล", item.email],
            ["ประเภทอุปกรณ์", item.deviceType],
            ["รายการอุปกรณ์", getDevice(item)],
            ["หมายเลขครุภัณฑ์", item.assetNumber],
            ["สถานที่", getLocation(item)],
            ["วันที่แจ้ง", formatDate(getDate(item))],
            ["ความเร่งด่วน", getPriority(item)],
            ["สถานะปัจจุบัน", getStatus(item)],
            ["ช่างผู้รับผิดชอบ", getTechnician(item)],
            ["รายละเอียดปัญหา", getProblem(item)],
            [
                "หมายเหตุล่าสุด",
                firstValue(
                    item.latestNote,
                    item.statusNote,
                    item.note,
                    item.remark
                ) || "-"
            ]
        ];

        modalBody.innerHTML = `
            <div class="detail-code">
                <small>เลขที่รายการแจ้งซ่อม</small>
                <strong>${escapeHTML(getRepairID(item))}</strong>
            </div>

            <div class="detail-grid">
                ${fields.map(([label, value]) => `
                    <div class="detail-item ${
                        label === "รายละเอียดปัญหา" ||
                        label === "หมายเหตุล่าสุด"
                            ? "full"
                            : ""
                    }">
                        <small>${escapeHTML(label)}</small>
                        <strong>${escapeHTML(value || "-")}</strong>
                    </div>
                `).join("")}
            </div>
        `;

        // อะไหล่ที่ช่างเบิกใช้ในงานนี้ (เชื่อมกับหน้าอะไหล่/หน้าเบิกของช่าง)
        if (window.FixItParts) window.FixItParts.mountUsed(modalBody, item, { price: true, who: true });

        modal.classList.add("show");
    }

    // =====================================
    // ปิดหน้าต่างรายละเอียด
    // =====================================

    function closeDetail() {
        const modal = $("detailModal");

        if (modal) {
            modal.classList.remove("show");
        }
    }

    // =====================================
    // โหลดข้อมูลทั้งหมด
    // =====================================

    function loadData() {
        repairs = sortNewestFirst(getRepairs());
        technicians = getTechnicians();

        renderSummary();
        updateNewRequestCount();

        filteredRepairs = [...repairs];

        currentPage = 1;
        renderTable();
    }

    // =====================================
    // วันที่ปัจจุบัน
    // =====================================

    function showDate() {
        const element = $("currentDate");

        if (!element) return;

        element.textContent = new Date().toLocaleDateString(
            "th-TH",
            {
                day: "numeric",
                month: "long",
                year: "numeric"
            }
        );
    }

    // =====================================
    // Sidebar มือถือ
    // =====================================

    function setupSidebar() {
        const sidebar = $("sidebar");
        const toggle = $("menuToggle");
        const overlay = $("sidebarOverlay");

        if (!sidebar || !toggle || !overlay) return;

        function closeSidebar() {
            sidebar.classList.remove("open");
            overlay.classList.remove("show");
        }

        toggle.addEventListener("click", () => {
            sidebar.classList.toggle("open");
            overlay.classList.toggle("show");
        });

        overlay.addEventListener("click", closeSidebar);

        document.querySelectorAll(".nav-link, .bottom-link").forEach(link => {
            link.addEventListener("click", closeSidebar);
        });
    }

    // =====================================
    // Logout
    // =====================================

    function setupLogout() {
        const logoutBtn = $("logoutBtn");

        if (!logoutBtn) return;

        logoutBtn.addEventListener("click", event => {
            event.preventDefault();

            if (!confirm("ต้องการออกจากระบบหรือไม่?")) {
                return;
            }

            // ลบเฉพาะ Session ไม่ลบข้อมูลงานซ่อม
            localStorage.removeItem(SESSION_KEY);

            window.location.href = "login.html";
        });
    }

    // =====================================
    // EVENT LISTENERS
    // =====================================

    function setupEvents() {
        const searchInput = $("searchInput");
        const clearSearch = $("clearSearch");
        const statusFilter = $("statusFilter");

        const refreshBtn = $("refreshBtn");
        const prevBtn = $("prevBtn");
        const nextBtn = $("nextBtn");

        if (searchInput) {
            searchInput.addEventListener("input", () => {

                if (clearSearch) {
                    clearSearch.classList.toggle(
                        "show",
                        searchInput.value.length > 0
                    );
                }

                filterRepairs();
            });
        }

        if (clearSearch) {
            clearSearch.addEventListener("click", () => {

                if (searchInput) {
                    searchInput.value = "";
                }

                clearSearch.classList.remove("show");

                filterRepairs();
            });
        }

        if (statusFilter) {
            statusFilter.addEventListener("change", filterRepairs);
        }

        if (refreshBtn) {
            refreshBtn.addEventListener("click", loadData);
        }

        if (prevBtn) {
            prevBtn.addEventListener("click", () => {
                if (currentPage > 1) {
                    currentPage--;
                    renderTable();
                }
            });
        }

        if (nextBtn) {
            nextBtn.addEventListener("click", () => {
                const totalPages = Math.max(
                    1,
                    Math.ceil(filteredRepairs.length / ITEMS_PER_PAGE)
                );

                if (currentPage < totalPages) {
                    currentPage++;
                    renderTable();
                }
            });
        }

        const closeModal = $("closeModal");
        const closeModalBottom = $("closeModalBottom");
        const detailModal = $("detailModal");

        if (closeModal) {
            closeModal.addEventListener("click", closeDetail);
        }

        if (closeModalBottom) {
            closeModalBottom.addEventListener("click", closeDetail);
        }

        if (detailModal) {
            detailModal.addEventListener("click", event => {
                if (event.target === detailModal) {
                    closeDetail();
                }
            });
        }

        document.addEventListener("keydown", event => {
            if (event.key === "Escape") {
                closeDetail();
            }
        });
    }

    // =====================================
    // อัปเดตเมื่อข้อมูลเปลี่ยนจากหน้าอื่น
    // =====================================

    window.addEventListener("storage", event => {
        if (
            event.key === STORAGE_KEY ||
            event.key === TECHNICIAN_KEY
        ) {
            loadData();
        }
    });

    // กลับมาที่หน้านี้แล้วอ่านข้อมูลล่าสุด
    window.addEventListener("focus", loadData);
    window.addEventListener("pageshow", loadData);

    // =====================================
    // เริ่มต้นระบบ
    // =====================================

    const user = checkLogin();

    if (!user) return;

    showDate();
    setupSidebar();
    setupLogout();
    setupEvents();
    loadData();

});
