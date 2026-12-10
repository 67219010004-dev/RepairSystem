
document.addEventListener("DOMContentLoaded", () => {

    // =====================================
    // CONFIGURATION
    // =====================================

    const STORAGE_KEY = "repairRequests";
    const TECHNICIAN_KEY = "repairTechnicians";
    const SESSION_KEY = "repairUser";

    const STATUSES = [
        "รับเครื่องแล้ว",
        "กำลังตรวจสอบ",
        "รอลูกค้าอนุมัติ",
        "กำลังซ่อม",
        "รออะไหล่",
        "ซ่อมเสร็จ",
        "ชำระเงินแล้ว",
        "ส่งมอบแล้ว",
        "ไม่รับซ่อม"
    ];

    const DEVICES = [
        "คอมพิวเตอร์",
        "โน้ตบุ๊ก",
        "เครื่องพิมพ์",
        "อุปกรณ์เครือข่าย",
        "อื่น ๆ"
    ];

    const $ = id => document.getElementById(id);

    // =====================================
    // STORAGE
    // =====================================

    const readArray = key => {
        try {
            const data = JSON.parse(localStorage.getItem(key) || "[]");
            return Array.isArray(data) ? data : [];
        } catch {
            return [];
        }
    };

    let repairs = readArray(STORAGE_KEY);

    function save() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(repairs));
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, ch => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[ch]);
    }

    // =====================================
    // GENERAL FUNCTIONS
    // =====================================

    function normalizeRole(role) {
        return role === "staff" ? "staff" : "user";
    }

    function roleText(row) {
        if (normalizeRole(row.reporterRole || row.role) === "staff") {
            return "เจ้าหน้าที่";
        }

        const type = row.reporterType || row.userType || "";

        return type === "student"
            ? "นักเรียน / นักศึกษา"
            : "ครู / บุคลากร";
    }

    function technicianName(item) {
        if (typeof item === "string") return item;

        return item?.fullName ||
            item?.fullname ||
            item?.name ||
            item?.technicianName ||
            "";
    }

    function getTechnicians() {
        return readArray(TECHNICIAN_KEY)
            .map(technicianName)
            .filter(Boolean);
    }

    function getId(row) {
        return row.id ?? row.jobNo ?? row.repairId ?? "";
    }

    function dateToday() {
        const d = new Date();

        return [
            d.getFullYear(),
            String(d.getMonth() + 1).padStart(2, "0"),
            String(d.getDate()).padStart(2, "0")
        ].join("-");
    }

    function formatDate(value) {
        if (!value) return "-";

        const raw = String(value);

        const date = new Date(
            raw.length === 10 ? `${raw}T00:00:00` : raw
        );

        if (Number.isNaN(date.getTime())) return raw;

        return date.toLocaleDateString("th-TH", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    function formatDateTime(value) {
        if (!value) return "";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return String(value);
        }

        return date.toLocaleString("th-TH");
    }

    function getStatusClass(status) {
        if ([
            "รับเครื่องแล้ว",
            "กำลังตรวจสอบ",
            "รอลูกค้าอนุมัติ"
        ].includes(status)) {
            return "status-pending";
        }

        if ([
            "กำลังซ่อม",
            "รออะไหล่"
        ].includes(status)) {
            return "status-working";
        }

        if ([
            "ซ่อมเสร็จ",
            "ชำระเงินแล้ว",
            "ส่งมอบแล้ว"
        ].includes(status)) {
            return "status-completed";
        }

        return "status-other";
    }

    // =====================================
    // TECHNICIAN AND FILTER SELECTS
    // =====================================

    function fillSelects() {

        $("statusFilter").innerHTML =
            '<option value="">ทุกสถานะ</option>' +
            STATUSES.map(status => `
                <option value="${escapeHTML(status)}">
                    ${escapeHTML(status)}
                </option>
            `).join("");

        $("status").innerHTML = STATUSES.map(status => `
            <option value="${escapeHTML(status)}">
                ${escapeHTML(status)}
            </option>
        `).join("");

        const technicians = getTechnicians();

        $("technician").innerHTML =
            '<option value="">ยังไม่มอบหมายช่าง</option>' +
            technicians.map(name => `
                <option value="${escapeHTML(name)}">
                    ${escapeHTML(name)}
                </option>
            `).join("");

        $("technicianFilter").innerHTML =
            '<option value="">ช่างทั้งหมด</option>' +
            technicians.map(name => `
                <option value="${escapeHTML(name)}">
                    ${escapeHTML(name)}
                </option>
            `).join("");

        const currentDevice = $("deviceFilter").value;

        const devices = [
            ...new Set([
                ...DEVICES,
                ...repairs.map(r => r.device || r.deviceName).filter(Boolean)
            ])
        ];

        $("deviceFilter").innerHTML =
            '<option value="">อุปกรณ์ทั้งหมด</option>' +
            devices.map(device => `
                <option value="${escapeHTML(device)}">
                    ${escapeHTML(device)}
                </option>
            `).join("");

        if (devices.includes(currentDevice)) {
            $("deviceFilter").value = currentDevice;
        }
    }

    // =====================================
    // STATISTICS
    // =====================================

    function updateStats() {

        $("totalRepairs").textContent = repairs.length;

        $("pendingRepairs").textContent = repairs.filter(r =>
            [
                "รับเครื่องแล้ว",
                "กำลังตรวจสอบ",
                "รอลูกค้าอนุมัติ"
            ].includes(r.status)
        ).length;

        $("workingRepairs").textContent = repairs.filter(r =>
            [
                "กำลังซ่อม",
                "รออะไหล่"
            ].includes(r.status)
        ).length;

        $("completedRepairs").textContent = repairs.filter(r =>
            [
                "ซ่อมเสร็จ",
                "ชำระเงินแล้ว",
                "ส่งมอบแล้ว"
            ].includes(r.status)
        ).length;
    }

    // =====================================
    // RENDER REPAIR TABLE
    // =====================================

    function renderRepairs() {

        const keyword = $("searchInput").value.trim().toLowerCase();
        const selectedStatus = $("statusFilter").value;
        const selectedDevice = $("deviceFilter").value;
        const selectedTechnician = $("technicianFilter").value;

        const filtered = repairs.filter(row => {

            const searchData = [
                getId(row),
                row.reporter,
                row.reporterName,
                row.device,
                row.deviceName,
                row.problem,
                row.description,
                row.phone,
                row.technician,
                row.technicianName
            ].join(" ").toLowerCase();

            const rowDevice = row.device || row.deviceName || "";
            const rowTechnician = row.technician || row.technicianName || "";

            return (
                (!keyword || searchData.includes(keyword)) &&
                (!selectedStatus || row.status === selectedStatus) &&
                (!selectedDevice || rowDevice === selectedDevice) &&
                (!selectedTechnician || rowTechnician === selectedTechnician)
            );
        });

        $("repairTable").innerHTML = filtered.length

            ? filtered.map(row => {

                const id = getId(row);
                const reporter = row.reporter || row.reporterName || "-";
                const device = row.device || row.deviceName || "-";
                const problem = row.problem || row.description || "-";
                const technician = row.technician ||
                    row.technicianName ||
                    "ยังไม่มอบหมาย";

                const status = row.status || "ไม่ระบุ";

                return `
                    <tr>

                        <td class="job-id">
                            ${escapeHTML(id || "-")}
                        </td>

                        <td>
                            ${escapeHTML(formatDate(
                                row.repairDate || row.date || row.createdAt
                            ))}
                        </td>

                        <td class="reporter-name">
                            ${escapeHTML(reporter)}
                        </td>

                        <td>
                            <span class="role-label ${normalizeRole(
                                row.reporterRole || row.role
                            )}">
                                ${escapeHTML(roleText(row))}
                            </span>
                        </td>

                        <td>
                            ${escapeHTML(device)}
                        </td>

                        <td class="problem-cell">
                            ${escapeHTML(problem)}
                        </td>

                        <td>
                            ${escapeHTML(technician)}
                        </td>

                        <td>
                            <span class="status ${getStatusClass(status)}">
                                ${escapeHTML(status)}
                            </span>
                        </td>

                        <td>
                            <div class="table-actions">

                                <button
                                    type="button"
                                    class="table-action-btn view"
                                    title="ดูรายละเอียด"
                                    data-action="view"
                                    data-id="${escapeHTML(id)}">

                                    <i class="fa-regular fa-eye"></i>
                                </button>

                                <button
                                    type="button"
                                    class="table-action-btn edit"
                                    title="แก้ไข"
                                    data-action="edit"
                                    data-id="${escapeHTML(id)}">

                                    <i class="fa-regular fa-pen-to-square"></i>
                                </button>

                                <button
                                    type="button"
                                    class="table-action-btn delete"
                                    title="ลบ"
                                    data-action="delete"
                                    data-id="${escapeHTML(id)}">

                                    <i class="fa-regular fa-trash-can"></i>
                                </button>

                            </div>
                        </td>

                    </tr>
                `;

            }).join("")

            : `
                <tr>
                    <td colspan="9" class="empty-state">
                        <i class="fa-solid fa-folder-open"></i>
                        <span>ไม่พบรายการแจ้งซ่อมที่ตรงกับเงื่อนไข</span>
                    </td>
                </tr>
            `;

        $("resultCount").textContent =
            `แสดง ${filtered.length} จาก ${repairs.length} รายการ`;

        $("tableSummary").textContent =
            `ข้อมูลทั้งหมด ${repairs.length} รายการ`;

        updateStats();
    }

    // =====================================
    // REPORTER TYPE
    // =====================================

    function toggleReporterType() {

        const isUser = $("reporterRole").value === "user";
        const group = $("reporterTypeWrap");

        group.style.display = isUser ? "flex" : "none";

        $("reporterType").required = isUser;

        if (!isUser) {
            $("reporterType").value = "";
        }
    }

    // =====================================
    // MODAL FORM
    // =====================================

    function openForm(row = null) {

        $("repairForm").reset();

        $("editId").value = row ? getId(row) : "";

        $("modalTitle").textContent = row
            ? "แก้ไขรายการแจ้งซ่อม"
            : "เพิ่มรายการแจ้งซ่อม";

        $("reporter").value =
            row?.reporter || row?.reporterName || "";

        $("reporterRole").value =
            normalizeRole(row?.reporterRole || row?.role);

        $("reporterType").value =
            row?.reporterType || row?.userType || "";

        $("phone").value = row?.phone || "";

        $("device").value =
            row?.device || row?.deviceName || "";

        $("repairDate").value =
            row?.repairDate || row?.date || dateToday();

        $("problem").value =
            row?.problem || row?.description || "";

        $("status").value =
            row?.status || STATUSES[0];

        const technician =
            row?.technician || row?.technicianName || "";

        // รองรับช่างเดิมที่ไม่มีอยู่ในรายการปัจจุบัน
        if (
            technician &&
            ![...$("technician").options].some(
                option => option.value === technician
            )
        ) {
            $("technician").add(
                new Option(technician, technician)
            );
        }

        $("technician").value = technician;

        toggleReporterType();

        $("repairModal").classList.add("show");
    }

    function closeForm() {
        $("repairModal").classList.remove("show");
    }

    function findRepair(id) {
        return repairs.find(
            row => String(getId(row)) === String(id)
        );
    }

    // =====================================
    // REPAIR DETAIL
    // =====================================

    function showDetail(row) {

        const fields = [
            ["เลขที่งาน", getId(row) || "-"],
            [
                "วันที่แจ้ง",
                formatDate(row.repairDate || row.date || row.createdAt)
            ],
            ["ผู้แจ้งซ่อม", row.reporter || row.reporterName || "-"],
            ["ประเภทผู้แจ้ง", roleText(row)],
            ["เบอร์โทรศัพท์", row.phone || "-"],
            ["อุปกรณ์", row.device || row.deviceName || "-"],
            [
                "ช่างผู้รับผิดชอบ",
                row.technician || row.technicianName || "ยังไม่มอบหมาย"
            ],
            ["สถานะ", row.status || "-"],
            ["รายละเอียดปัญหา", row.problem || row.description || "-"]
        ];

        $("detailContent").innerHTML = `
            <div class="detail-grid">
                ${fields.map(([label, value], index) => `
                    <div class="detail-item ${index === 8 ? "full-width" : ""}">
                        <span>${escapeHTML(label)}</span>
                        <strong>${escapeHTML(value)}</strong>
                    </div>
                `).join("")}
            </div>
        `;

        // อะไหล่ที่ช่างเบิกใช้ในงานนี้ (เชื่อมกับหน้าอะไหล่/หน้าเบิกของช่าง)
        if (window.FixItParts) window.FixItParts.mountUsed($("detailContent"), row, { price: true, who: true });

        const history = Array.isArray(row.history)
            ? row.history
            : [];

        $("repairHistory").innerHTML = history.length

            ? history.slice().reverse().map(item => {

                const title =
                    item.action ||
                    item.status ||
                    item.detail ||
                    "มีการอัปเดตข้อมูล";

                const when =
                    item.date ||
                    item.timestamp ||
                    item.createdAt ||
                    "";

                return `
                    <div class="history-item">
                        <strong>${escapeHTML(title)}</strong>
                        <small>${escapeHTML(formatDateTime(when))}</small>
                    </div>
                `;

            }).join("")

            : `
                <div class="empty-state">
                    ยังไม่มีประวัติการดำเนินงาน
                </div>
            `;

        $("detailModal").classList.add("show");
    }

    function closeDetail() {
        $("detailModal").classList.remove("show");
    }

    // =====================================
    // GENERATE REPAIR ID
    // =====================================

    function generateRepairId() {

        const maxNumber = repairs.reduce((max, row) => {

            const number = Number(
                String(getId(row)).replace(/\D/g, "")
            );

            return Math.max(
                max,
                Number.isFinite(number) ? number : 0
            );

        }, 0);

        return `RP-${String(maxNumber + 1).padStart(3, "0")}`;
    }

    // =====================================
    // SAVE REPAIR
    // =====================================

    $("repairForm").addEventListener("submit", event => {

        event.preventDefault();

        const editId = $("editId").value;
        const existing = editId ? findRepair(editId) : null;

        const reporterRole = $("reporterRole").value;
        const reporterType = $("reporterType").value;

        if (
            reporterRole === "user" &&
            !reporterType
        ) {
            alert("กรุณาเลือกประเภทผู้ใช้งาน");
            return;
        }

        const id = editId || generateRepairId();

        const updated = {

            ...(existing || {}),

            id,

            reporter: $("reporter").value.trim(),

            reporterRole,

            reporterType:
                reporterRole === "user"
                    ? reporterType
                    : "",

            phone: $("phone").value.trim(),

            device: $("device").value,

            repairDate: $("repairDate").value,

            problem: $("problem").value.trim(),

            technician: $("technician").value,

            status: $("status").value,

            history: Array.isArray(existing?.history)
                ? [...existing.history]
                : []
        };

        const now = new Date().toLocaleString("th-TH");

        if (existing) {

            updated.history.push({
                action: "แก้ไขข้อมูลรายการแจ้งซ่อม",
                date: now
            });

            if (existing.status !== updated.status) {
                updated.history.push({
                    action: `เปลี่ยนสถานะเป็น ${updated.status}`,
                    date: now
                });
            }

            const oldTechnician =
                existing.technician ||
                existing.technicianName ||
                "";

            if (oldTechnician !== updated.technician) {
                updated.history.push({
                    action: `เปลี่ยนผู้รับผิดชอบเป็น ${
                        updated.technician || "ยังไม่มอบหมาย"
                    }`,
                    date: now
                });
            }

            repairs = repairs.map(row =>
                row === existing ? updated : row
            );

        } else {

            updated.history.push({
                action: "สร้างรายการแจ้งซ่อม",
                date: now
            });

            repairs.unshift(updated);
        }

        save();

        fillSelects();
        renderRepairs();
        closeForm();
    });

    // =====================================
    // TABLE ACTIONS
    // =====================================

    $("repairTable").addEventListener("click", event => {

        const button = event.target.closest(
            "button[data-action]"
        );

        if (!button) return;

        const row = findRepair(button.dataset.id);

        if (!row) return;

        const action = button.dataset.action;

        if (action === "view") {
            showDetail(row);
        }

        if (action === "edit") {
            openForm(row);
        }

        if (action === "delete") {

            const confirmed = confirm(
                `ยืนยันลบรายการ ${button.dataset.id} หรือไม่?`
            );

            if (!confirmed) return;

            repairs = repairs.filter(item => item !== row);

            save();

            fillSelects();
            renderRepairs();
        }
    });

    // =====================================
    // MODAL BUTTONS
    // =====================================

    $("addRepairBtn").addEventListener("click", () => {
        openForm();
    });

    $("closeModal").addEventListener("click", closeForm);

    $("cancelBtn").addEventListener("click", closeForm);

    $("closeDetailModal").addEventListener("click", closeDetail);

    $("closeDetailBottom").addEventListener("click", closeDetail);

    $("repairModal").addEventListener("click", event => {
        if (event.target === $("repairModal")) {
            closeForm();
        }
    });

    $("detailModal").addEventListener("click", event => {
        if (event.target === $("detailModal")) {
            closeDetail();
        }
    });

    // ปิด Modal ด้วยปุ่ม ESC
    document.addEventListener("keydown", event => {

        if (event.key === "Escape") {
            closeForm();
            closeDetail();
        }

    });

    // =====================================
    // REPORTER ROLE CHANGE
    // =====================================

    $("reporterRole").addEventListener(
        "change",
        toggleReporterType
    );

    // =====================================
    // SEARCH AND FILTER
    // =====================================

    $("searchInput").addEventListener("input", renderRepairs);

    $("statusFilter").addEventListener("change", renderRepairs);

    $("deviceFilter").addEventListener("change", renderRepairs);

    $("technicianFilter").addEventListener("change", renderRepairs);

    // =====================================
    // CURRENT DATE
    // =====================================

    $("currentDate").textContent =
        new Date().toLocaleDateString("th-TH", {
            weekday: "short",
            day: "numeric",
            month: "long",
            year: "numeric"
        });

    // =====================================
    // ADMIN PROFILE
    // =====================================

    let session = null;

    try {
        session = JSON.parse(
            localStorage.getItem(SESSION_KEY) || "null"
        );
    } catch {
        session = null;
    }

    if (session) {

        const name =
            session.fullname ||
            session.fullName ||
            session.name ||
            session.username ||
            "Administrator";

        $("adminName").textContent = name;

        $("userAvatar").textContent =
            name.trim().charAt(0).toUpperCase() || "A";
    }

    // ป้องกันลิงก์ข้อมูลผู้ดูแลระบบกระโดดขึ้นด้านบน
    $("profileBtn").addEventListener("click", event => {
        event.preventDefault();
    });

    // =====================================
    // LOGOUT
    // =====================================

    $("logoutBtn").addEventListener("click", event => {

        event.preventDefault();

        if (confirm("ต้องการออกจากระบบหรือไม่?")) {

            localStorage.removeItem(SESSION_KEY);

            window.location.href = "login.html";
        }
    });

    // =====================================
    // MOBILE SIDEBAR
    // =====================================

    const sidebar = $("sidebar");
    const overlay = $("sidebarOverlay");
    const menuToggle = $("menuToggle");

    menuToggle.addEventListener("click", () => {

        sidebar.classList.toggle("open");
        overlay.classList.toggle("show");

    });

    overlay.addEventListener("click", () => {

        sidebar.classList.remove("open");
        overlay.classList.remove("show");

    });

    // =====================================
    // INITIALIZE
    // =====================================

    fillSelects();
    renderRepairs();

});
