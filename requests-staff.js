
/* =====================================================
   REQUESTS STAFF.JS
   รายการคำขอแจ้งซ่อม | RepairSystem

   เชื่อมข้อมูล:
   Student / Teacher -> Staff -> Technician

   LocalStorage:
   - repairRequests
   - repairUser
   - repairTechnicians

   ใช้ repairRequests เป็นข้อมูลกลาง
   ใช้ id สำหรับอ้างอิงรายการจริง
   ใช้ repairCode สำหรับแสดงเลขที่แจ้งซ่อม
   ===================================================== */

document.addEventListener("DOMContentLoaded", () => {

    // =====================================
    // CONFIG
    // =====================================

    const STORAGE_KEY = "repairRequests";
    const SESSION_KEY = "repairUser";
    const TECHNICIAN_KEY = "repairTechnicians";

    const NEW_STATUSES = [
        "รอตรวจสอบ",
        "แจ้งซ่อมใหม่",
        "รอดำเนินการ",
        "กำลังตรวจสอบ"
    ];

    const ACCEPTED_STATUS = "รับเครื่องแล้ว";
    const REJECTED_STATUS = "ไม่รับซ่อม";

    let allRequests = [];
    let currentRequestId = null;
    let currentStaff = null;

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

    // อ่านข้อมูลแบบปลอดภัย
    // ถ้าข้อมูลผิดรูปแบบ จะคืน null เพื่อป้องกันการเขียนทับ
    function readArray(key) {
        try {
            const raw = localStorage.getItem(key);

            if (raw === null) return [];

            const data = JSON.parse(raw);

            if (!Array.isArray(data)) {
                console.error(`ข้อมูล ${key} ไม่ใช่ Array`);
                return null;
            }

            return data;

        } catch (error) {
            console.error(`อ่านข้อมูล ${key} ไม่สำเร็จ`, error);
            return null;
        }
    }

    function readObject(key) {
        try {
            const raw = localStorage.getItem(key);

            if (raw === null) return null;

            const data = JSON.parse(raw);

            if (
                !data ||
                typeof data !== "object" ||
                Array.isArray(data)
            ) {
                return null;
            }

            return data;

        } catch (error) {
            console.error(`อ่านข้อมูล ${key} ไม่สำเร็จ`, error);
            return null;
        }
    }

    function writeStorage(key, data) {
        try {
            localStorage.setItem(key, JSON.stringify(data));
            return true;

        } catch (error) {
            console.error(`บันทึกข้อมูล ${key} ไม่สำเร็จ`, error);
            alert("ไม่สามารถบันทึกข้อมูลได้ กรุณาลองใหม่");
            return false;
        }
    }

    function setText(id, value) {
        const element = $(id);

        if (element) {
            element.textContent =
                value !== undefined &&
                value !== null &&
                value !== ""
                    ? value
                    : "-";
        }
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

    // =====================================
    // ตรวจสอบการเข้าสู่ระบบ
    // =====================================

    function checkLogin() {
        const user = readObject(SESSION_KEY);

        if (
            !user ||
            String(user.role || "").toLowerCase() !== "staff"
        ) {
            alert("คุณไม่มีสิทธิ์เข้าถึงหน้านี้");
            window.location.href = "login.html";
            return null;
        }

        currentStaff = user;

        const name = firstValue(
            user.fullname,
            user.fullName,
            user.name,
            user.username
        ) || "เจ้าหน้าที่";

        setText("staffName", name);
        setText("topStaffName", name);

        return user;
    }

    // =====================================
    // อ่านข้อมูลกลาง
    // =====================================

    function getRequests() {
        return readArray(STORAGE_KEY);
    }

    function getTechnicians() {
        return readArray(TECHNICIAN_KEY);
    }

    function saveRequests() {
        return writeStorage(STORAGE_KEY, allRequests);
    }

    // =====================================
    // รหัสรายการ
    // =====================================

    // ID จริง ใช้สำหรับค้นหาและแก้ไขรายการ
    function getInternalId(item) {
        return firstValue(
            item.id,
            item.requestId,
            item.jobId,
            item.actualRepairId
        );
    }

    // เลขที่แจ้งซ่อม ใช้แสดงผลบนหน้าจอ
    function getRequestCode(item) {
        return firstValue(
            item.repairCode,
            item.repairNumber,
            item.jobNumber,
            item.ticketNumber,
            item.repairId,
            item.id
        ) || "-";
    }

    function findRequest(id) {
        const key = String(id);

        // ค้นหาด้วย ID จริงก่อนเสมอ
        const exactMatch = allRequests.find(item =>
            getInternalId(item) === key
        );

        if (exactMatch) return exactMatch;

        // รองรับข้อมูลเก่าที่ไม่มี ID จริง
        const legacyMatches = allRequests.filter(item =>
            getRequestCode(item) === key
        );

        return legacyMatches.length === 1
            ? legacyMatches[0]
            : null;
    }

    // =====================================
    // ข้อมูลคำขอ
    // =====================================

    function getStatus(item) {
        return firstValue(
            item.status,
            item.repairStatus,
            item.currentStatus,
            item.workStatus,
            item.statusName
        );
    }

    function getCustomerName(item) {
        return firstValue(
            item.reporterName,
            item.reporter,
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
        const role = firstValue(
            item.reporterRole,
            item.reporterType,
            item.role,
            item.userType
        ).toLowerCase();

        if (role === "student") return "นักเรียน / นักศึกษา";

        if (
            role === "user" ||
            role === "teacher" ||
            role === "staff"
        ) {
            return "ครู / บุคลากร";
        }

        return role || "ไม่ระบุ";
    }

    function getPhone(item) {
        return firstValue(
            item.phone,
            item.reporterPhone,
            item.phoneNumber,
            item.tel,
            item.telephone,
            item.mobile
        ) || "-";
    }

    function getDevice(item) {
        return firstValue(
            item.deviceType,
            item.deviceName,
            item.equipment,
            item.device,
            item.productName,
            item.computerName,
            item.equipmentName
        ) || "-";
    }

    function getProblem(item) {
        return firstValue(
            item.problemTitle,
            item.problem,
            item.problemDetail,
            item.symptom,
            item.repairDetail,
            item.description,
            item.detail,
            item.issue
        ) || "-";
    }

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

    function getPriority(item) {
        return firstValue(
            item.priority,
            item.urgency
        ) || "ปกติ";
    }

    // =====================================
    // ตรวจสอบสถานะ
    // =====================================

    function isNewRequest(item) {
        return NEW_STATUSES.includes(getStatus(item));
    }

    function isAccepted(item) {
        return getStatus(item) === ACCEPTED_STATUS;
    }

    function isRejected(item) {
        return getStatus(item) === REJECTED_STATUS;
    }

    // =====================================
    // แปลงวันที่
    // =====================================

    function formatDate(value) {
        if (!value || value === "-") return "-";

        const raw = String(value).trim();

        // รองรับ DD/MM/YYYY และ DD-MM-YYYY
        const match = raw.match(
            /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/
        );

        if (match) {
            let year = Number(match[3]);

            if (year > 2400) {
                year -= 543;
            }

            const date = new Date(
                year,
                Number(match[2]) - 1,
                Number(match[1])
            );

            if (!Number.isNaN(date.getTime())) {
                return date.toLocaleDateString("th-TH", {
                    day: "numeric",
                    month: "short",
                    year: "numeric"
                });
            }

            return raw;
        }

        const date = new Date(raw);

        if (Number.isNaN(date.getTime())) {
            return raw;
        }

        return date.toLocaleDateString("th-TH", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    // =====================================
    // ข้อมูลเจ้าหน้าที่
    // =====================================

    function getStaffName() {
        return firstValue(
            currentStaff?.fullname,
            currentStaff?.fullName,
            currentStaff?.name,
            currentStaff?.username
        ) || "เจ้าหน้าที่";
    }

    function getStaffId() {
        return firstValue(
            currentStaff?.userId,
            currentStaff?.id
        );
    }

    // =====================================
    // เพิ่มประวัติสถานะ
    // =====================================

    function addStatusHistory(item, newStatus, note) {
        const oldStatus = getStatus(item);
        const now = new Date().toISOString();

        if (!Array.isArray(item.statusHistory)) {
            item.statusHistory = [];
        }

        item.statusHistory.push({
            status: newStatus,
            previousStatus: oldStatus,
            note,

            updatedBy: getStaffName(),
            updatedById: getStaffId(),
            updatedByUsername: text(currentStaff?.username),
            updatedByRole: "staff",

            updatedAt: now
        });

        item.status = newStatus;
        item.repairStatus = newStatus;
        item.currentStatus = newStatus;
        item.workStatus = newStatus;
        item.statusName = newStatus;

        item.statusNote = note;
        item.latestNote = note;

        item.updatedAt = now;
        item.lastUpdated = now;
        item.statusUpdatedAt = now;
        item.updatedDate = now;
    }

    // =====================================
    // ข้อมูลช่างเทคนิค
    // =====================================

    function getTechnicianId(tech) {
        return firstValue(
            tech?.technicianId,
            tech?.techId,
            tech?.id,
            tech?.userId,
            tech?.code
        );
    }

    function getTechnicianName(tech) {
        return firstValue(
            tech?.fullName,
            tech?.fullname,
            tech?.technicianName,
            tech?.name,
            tech?.username
        );
    }

    function getTechnicianUsername(tech) {
        return firstValue(
            tech?.username,
            tech?.technicianUsername,
            tech?.techUsername
        );
    }

    function getTechnicianStatus(tech) {
        const status = text(
            tech?.status || tech?.accountStatus
        ).toLowerCase();

        const inactiveStatuses = [
            "inactive",
            "disabled",
            "deactive",
            "ไม่ใช้งาน",
            "ปิดใช้งาน",
            "ระงับ",
            "ลาออก"
        ];

        return !inactiveStatuses.includes(status);
    }

    // =====================================
    // อ่านช่างที่ได้รับมอบหมาย
    // =====================================

    function getAssignedTechnician(item) {
        const technicianObject =
            item.technician && typeof item.technician === "object"
                ? item.technician
                : {};

        const assignedObject =
            item.assignedTechnician &&
            typeof item.assignedTechnician === "object"
                ? item.assignedTechnician
                : {};

        return {
            id: firstValue(
                item.technicianId,
                item.assignedTechnicianId,
                item.assignedToId,
                item.techId,
                technicianObject.technicianId,
                technicianObject.id,
                assignedObject.technicianId,
                assignedObject.id
            ),

            username: firstValue(
                item.technicianUsername,
                item.assignedTechnicianUsername,
                item.assignedToUsername,
                item.techUsername,
                technicianObject.username,
                assignedObject.username,
                typeof item.assignedTo === "string"
                    ? item.assignedTo
                    : ""
            ),

            name: firstValue(
                item.technicianName,
                item.assignedTechnicianName,
                item.assignedToName,
                item.techName,
                typeof item.technician === "string"
                    ? item.technician
                    : "",
                technicianObject.fullName,
                technicianObject.fullname,
                technicianObject.name,
                assignedObject.fullName,
                assignedObject.fullname,
                assignedObject.name
            )
        };
    }

    // =====================================
    // สถิติ
    // =====================================

    function updateStatistics() {
        const total = allRequests.length;

        const pending = allRequests.filter(isNewRequest).length;
        const accepted = allRequests.filter(isAccepted).length;
        const rejected = allRequests.filter(isRejected).length;

        setText("totalRequests", total);
        setText("pendingRequests", pending);
        setText("acceptedRequests", accepted);
        setText("rejectedRequests", rejected);

        const badge = $("newRequestCount");

        if (badge) {
            badge.textContent = pending;
            badge.style.display = pending > 0
                ? "inline-flex"
                : "none";
        }
    }

    // =====================================
    // แสดงรายการคำขอ
    // =====================================

    function renderRequests() {
        const searchInput = $("searchInput");
        const statusFilter = $("statusFilter");
        const tbody = $("requestTable");

        if (!tbody) return;

        const search = searchInput
            ? searchInput.value.trim().toLowerCase()
            : "";

        const filter = statusFilter
            ? statusFilter.value
            : "all";

        let filtered = [...allRequests];

        if (search) {
            filtered = filtered.filter(item => {
                const assigned = getAssignedTechnician(item);

                const searchableText = [
                    getRequestCode(item),
                    getCustomerName(item),
                    getReporterRole(item),
                    item.studentId,
                    item.username,
                    getPhone(item),
                    getDevice(item),
                    getProblem(item),
                    item.problemDetail,
                    item.department,
                    item.studentClass,
                    item.assetNumber,
                    item.location,
                    assigned.name,
                    assigned.id,
                    assigned.username
                ].map(text).join(" ").toLowerCase();

                return searchableText.includes(search);
            });
        }

        if (filter === "pending") {
            filtered = filtered.filter(isNewRequest);
        } else if (filter === "accepted") {
            filtered = filtered.filter(isAccepted);
        } else if (filter === "rejected") {
            filtered = filtered.filter(isRejected);
        }

        // คำขอใหม่ขึ้นก่อน
        filtered.sort((a, b) => {
            return Number(isNewRequest(b)) - Number(isNewRequest(a));
        });

        setText("resultCount", `${filtered.length} รายการ`);

        setText(
            "showingText",
            `แสดง ${filtered.length} จาก ${allRequests.length} รายการ`
        );

        if (filtered.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" class="empty-cell">
                        <i class="fa-regular fa-folder-open"></i>
                        <br><br>
                        ไม่พบรายการคำขอแจ้งซ่อม
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = filtered.map(item => {
            const status = getStatus(item);
            const priority = getPriority(item);
            const requestId = getRequestCode(item);
            const internalId = getInternalId(item) || requestId;

            let statusClass = "status-pending";
            let statusText = status || "ไม่ระบุสถานะ";

            if (isAccepted(item)) {
                statusClass = "status-accepted";
                statusText = "รับคำขอแล้ว";

            } else if (isRejected(item)) {
                statusClass = "status-rejected";
                statusText = "ไม่รับซ่อม";

            } else if (isNewRequest(item)) {
                statusClass = "status-pending";

                statusText = status === "กำลังตรวจสอบ"
                    ? "กำลังตรวจสอบ"
                    : "รอตรวจสอบ";
            }

            let priorityClass = "priority-normal";

            if (priority === "เร่งด่วน") {
                priorityClass = "priority-urgent";

            } else if (priority === "เร่งด่วนมาก") {
                priorityClass = "priority-high";
            }

            return `
                <tr>
                    <td>
                        <span class="repair-code">
                            ${escapeHTML(requestId)}
                        </span>
                    </td>

                    <td>
                        <span class="customer-name">
                            ${escapeHTML(getCustomerName(item))}
                        </span>

                        <span class="sub-text">
                            ${escapeHTML(getReporterRole(item))}
                        </span>

                        <span class="sub-text">
                            ${escapeHTML(getPhone(item))}
                        </span>
                    </td>

                    <td>${escapeHTML(getDevice(item))}</td>

                    <td>${escapeHTML(formatDate(getDate(item)))}</td>

                    <td>
                        <span class="priority-badge ${priorityClass}">
                            ${escapeHTML(priority)}
                        </span>
                    </td>

                    <td>
                        <span class="status-badge ${statusClass}">
                            ${escapeHTML(statusText)}
                        </span>
                    </td>

                    <td>
                        <button
                            class="action-btn"
                            type="button"
                            data-request-id="${escapeHTML(internalId)}"
                            title="ดูรายละเอียด">

                            <i class="fa-solid fa-eye"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join("");

        tbody.querySelectorAll(".action-btn").forEach(button => {
            button.addEventListener("click", () => {
                openDetail(button.dataset.requestId);
            });
        });
    }

    // =====================================
    // โหลดรายชื่อช่าง
    // =====================================

    function loadTechnicians(selectedValue = "") {
        const select = $("technicianSelect");

        if (!select) return;

        const technicians = getTechnicians();

        if (!technicians) {
            alert("ไม่สามารถอ่านข้อมูลช่างได้ กรุณาตรวจสอบข้อมูลในระบบ");
            return;
        }

        select.innerHTML = `
            <option value="">ยังไม่มอบหมายช่าง</option>
        `;

        technicians.forEach(tech => {
            if (!tech || typeof tech !== "object") return;

            const id = getTechnicianId(tech);
            const name = getTechnicianName(tech);
            const username = getTechnicianUsername(tech);

            if (!id || !name) return;

            const option = document.createElement("option");

            option.value = id;
            option.textContent = `${name} (${id})`;

            option.dataset.id = id;
            option.dataset.name = name;
            option.dataset.username = username;

            const isSelected = [
                id,
                name,
                username
            ].some(value =>
                value &&
                String(value).toLowerCase() ===
                String(selectedValue).toLowerCase()
            );

            if (isSelected) {
                option.selected = true;
            }

            if (!getTechnicianStatus(tech)) {
                option.disabled = true;

                if (isSelected) {
                    option.textContent += " - ปิดใช้งาน";
                }
            }

            select.appendChild(option);
        });
    }

    // =====================================
    // เปิดรายละเอียดคำขอ
    // =====================================

    function openDetail(id) {
        const item = findRequest(id);

        if (!item) {
            alert("ไม่พบข้อมูลคำขอนี้");
            return;
        }

        currentRequestId = getInternalId(item) || getRequestCode(item);

        setText("modalRepairId", getRequestCode(item));
        setText("detailCustomer", getCustomerName(item));
        setText("detailPhone", getPhone(item));
        setText("detailDevice", getDevice(item));
        setText("detailDate", formatDate(getDate(item)));
        setText("detailProblem", getProblem(item));

        // ข้อมูลเพิ่มเติม ถ้ามีช่องใน HTML
        setText("detailReporterRole", getReporterRole(item));
        setText("detailStudentId", item.studentId);
        setText("detailDepartment", item.department);
        setText("detailStudentClass", item.studentClass);
        setText("detailAssetNumber", item.assetNumber);
        setText("detailLocation", item.location);
        setText("detailEmail", item.email);

        const prioritySelect = $("prioritySelect");

        if (prioritySelect) {
            prioritySelect.value = getPriority(item);
        }

        const assigned = getAssignedTechnician(item);

        loadTechnicians(
            assigned.id ||
            assigned.username ||
            assigned.name
        );

        const pending = isNewRequest(item);

        const acceptBtn = $("acceptBtn");
        const rejectBtn = $("rejectBtn");
        const saveBtn = $("saveBtn");

        if (acceptBtn) {
            acceptBtn.style.display = pending
                ? "inline-flex"
                : "none";
        }

        if (rejectBtn) {
            rejectBtn.style.display = pending
                ? "inline-flex"
                : "none";
        }

        if (saveBtn) {
            saveBtn.style.display = "inline-flex";
        }

        const modal = $("detailModal");

        if (modal) {
            modal.classList.add("show");
        }
    }

    // =====================================
    // ปิดรายละเอียด
    // =====================================

    function closeDetail() {
        const modal = $("detailModal");

        if (modal) {
            modal.classList.remove("show");
        }

        currentRequestId = null;
    }

    function getCurrentRequest() {
        if (!currentRequestId) return null;

        return findRequest(currentRequestId);
    }

    // =====================================
    // อ่านช่างที่เลือก
    // =====================================

    function getSelectedTechnician() {
        const select = $("technicianSelect");

        if (!select) {
            return {
                id: "",
                name: "",
                username: ""
            };
        }

        if (!select.value) {
            return {
                id: "",
                name: "",
                username: ""
            };
        }

        const option = select.options[select.selectedIndex];

        if (!option) return null;

        const selectedId = option.dataset.id || select.value;
        const selectedName = option.dataset.name || "";
        const selectedUsername = option.dataset.username || "";

        if (option.disabled) {
            const item = getCurrentRequest();

            const previous = item
                ? getAssignedTechnician(item)
                : {};

            // อนุญาตให้คงช่างเดิมที่ถูกปิดใช้งานไว้ได้
            const isSameTechnician =
                previous.id
                    ? previous.id === selectedId
                    : (
                        previous.username &&
                        previous.username === selectedUsername
                    );

            if (isSameTechnician) {
                return {
                    id: selectedId,
                    name: selectedName,
                    username: selectedUsername
                };
            }

            alert("ช่างที่เลือกปิดใช้งานอยู่ กรุณาเลือกช่างคนอื่น");
            return null;
        }

        return {
            id: selectedId,
            name: selectedName,
            username: selectedUsername
        };
    }

    // =====================================
    // บันทึกการมอบหมายช่าง
    // =====================================

    function saveTechnicianAssignment(item) {
        const technician = getSelectedTechnician();

        if (!technician) {
            return false;
        }

        const previous = getAssignedTechnician(item);
        const now = new Date().toISOString();
        const next = technician;

        const changed =
            previous.id !== next.id ||
            previous.name !== next.name ||
            previous.username !== next.username;

        // ข้อมูลช่างที่ได้รับมอบหมาย
        item.technicianId = next.id;
        item.technicianName = next.name;
        item.technicianUsername = next.username;

        item.assignedTechnicianId = next.id;
        item.assignedTechnicianName = next.name;
        item.assignedTechnicianUsername = next.username;

        item.assignedToId = next.id;
        item.assignedToName = next.name;
        item.assignedToUsername = next.username;

        item.techId = next.id;
        item.techName = next.name;
        item.techUsername = next.username;

        // รองรับโค้ดหน้าเดิม
        item.technician = next.name;
        item.assignedTo = next.username;

        if (changed) {
            if (!Array.isArray(item.assignmentHistory)) {
                item.assignmentHistory = [];
            }

            item.assignmentHistory.push({
                previousTechnicianId: previous.id,
                previousTechnicianName: previous.name,
                previousTechnicianUsername: previous.username,

                technicianId: next.id,
                technicianName: next.name,
                technicianUsername: next.username,

                assignedBy: getStaffName(),
                assignedById: getStaffId(),
                assignedByUsername: text(currentStaff?.username),
                assignedByRole: "staff",

                assignedAt: now
            });

            item.assignmentUpdatedAt = now;

            if (next.id) {
                item.assignedAt = now;
                item.assignedDate = now;
                item.assignedBy = getStaffName();
            } else {
                item.assignedAt = "";
                item.assignedDate = "";
                item.assignedBy = "";
            }
        }

        item.updatedAt = now;
        item.lastUpdated = now;

        return true;
    }

    // =====================================
    // บันทึกรายละเอียด
    // =====================================

    function saveRequestDetails() {
        const item = getCurrentRequest();

        if (!item) {
            alert("ไม่พบรายการแจ้งซ่อม");
            return;
        }

        const prioritySelect = $("prioritySelect");

        if (prioritySelect) {
            item.priority = prioritySelect.value;
            item.urgency = prioritySelect.value;
        }

        if (!saveTechnicianAssignment(item)) {
            return;
        }

        if (!saveRequests()) return;

        alert("บันทึกข้อมูลและการมอบหมายช่างเรียบร้อยแล้ว");

        closeDetail();
        loadData();
    }

    // =====================================
    // ยืนยันรับคำขอ
    // =====================================

    function acceptRequest() {
        const item = getCurrentRequest();

        if (!item) return;

        if (!isNewRequest(item)) {
            alert("คำขอนี้ไม่ได้อยู่ในสถานะรอตรวจสอบแล้ว");
            closeDetail();
            loadData();
            return;
        }

        if (!confirm("ยืนยันรับคำขอแจ้งซ่อมนี้หรือไม่?")) {
            return;
        }

        const prioritySelect = $("prioritySelect");

        if (prioritySelect) {
            item.priority = prioritySelect.value;
            item.urgency = prioritySelect.value;
        }

        if (!saveTechnicianAssignment(item)) {
            return;
        }

        addStatusHistory(
            item,
            ACCEPTED_STATUS,
            item.technicianId
                ? "เจ้าหน้าที่รับคำขอและมอบหมายช่างแล้ว"
                : "เจ้าหน้าที่รับคำขอแจ้งซ่อมแล้ว"
        );

        if (!saveRequests()) return;

        alert(
            item.technicianId
                ? "รับคำขอและมอบหมายช่างเรียบร้อยแล้ว"
                : "รับคำขอเรียบร้อยแล้ว ขณะนี้ยังไม่ได้มอบหมายช่าง"
        );

        closeDetail();
        loadData();
    }

    // =====================================
    // ปฏิเสธคำขอ
    // =====================================

    function rejectRequest() {
        const item = getCurrentRequest();

        if (!item) return;

        if (!isNewRequest(item)) {
            alert("คำขอนี้ไม่ได้อยู่ในสถานะรอตรวจสอบแล้ว");
            closeDetail();
            loadData();
            return;
        }

        if (!confirm("ต้องการปฏิเสธคำขอแจ้งซ่อมนี้หรือไม่?")) {
            return;
        }

        addStatusHistory(
            item,
            REJECTED_STATUS,
            "เจ้าหน้าที่ปฏิเสธคำขอแจ้งซ่อม"
        );

        if (!saveRequests()) return;

        alert("ปฏิเสธคำขอเรียบร้อยแล้ว");

        closeDetail();
        loadData();
    }

    // =====================================
    // โหลดข้อมูลทั้งหมด
    // =====================================

    function loadData() {
        const data = getRequests();

        // ถ้าข้อมูลเสีย ห้ามแทนที่ด้วย Array ว่าง
        if (!data) {
            alert(
                "ไม่สามารถอ่านข้อมูลรายการแจ้งซ่อมได้ " +
                "ระบบจะไม่เขียนทับข้อมูลเดิม กรุณาตรวจสอบ LocalStorage"
            );
            return;
        }

        allRequests = data;

        updateStatistics();
        renderRequests();
    }

    // =====================================
    // วันที่ปัจจุบัน
    // =====================================

    function showCurrentDate() {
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
    // Sidebar
    // =====================================

    function setupSidebar() {
        const sidebar = $("sidebar");
        const toggle = $("menuToggle");
        const overlay = $("overlay");

        if (!sidebar || !toggle || !overlay) return;

        toggle.addEventListener("click", () => {
            sidebar.classList.toggle("open");
            overlay.classList.toggle("show");
        });

        overlay.addEventListener("click", () => {
            sidebar.classList.remove("open");
            overlay.classList.remove("show");
        });

        document.querySelectorAll(".nav-link, .bottom-link").forEach(link => {
            link.addEventListener("click", () => {
                sidebar.classList.remove("open");
                overlay.classList.remove("show");
            });
        });
    }

    // =====================================
    // ออกจากระบบ
    // =====================================

    function logout() {
        if (!confirm("ต้องการออกจากระบบหรือไม่?")) {
            return;
        }

        localStorage.removeItem(SESSION_KEY);
        window.location.href = "login.html";
    }

    // =====================================
    // STORAGE EVENT
    // =====================================

    window.addEventListener("storage", event => {
        if (
            event.key === STORAGE_KEY ||
            event.key === TECHNICIAN_KEY
        ) {
            loadData();

            if (currentRequestId) {
                const item = getCurrentRequest();

                if (item) {
                    const assigned = getAssignedTechnician(item);

                    loadTechnicians(
                        assigned.id ||
                        assigned.username ||
                        assigned.name
                    );
                } else {
                    closeDetail();
                }
            }
        }
    });

    // =====================================
    // EVENT LISTENERS
    // =====================================

    const searchInput = $("searchInput");
    const statusFilter = $("statusFilter");
    const resetBtn = $("resetBtn");

    if (searchInput) {
        searchInput.addEventListener("input", renderRequests);
    }

    if (statusFilter) {
        statusFilter.addEventListener("change", renderRequests);
    }

    if (resetBtn) {
        resetBtn.addEventListener("click", () => {
            if (searchInput) searchInput.value = "";
            if (statusFilter) statusFilter.value = "all";

            renderRequests();
        });
    }

    const closeModalBtn = $("closeModal");
    const saveBtn = $("saveBtn");
    const acceptBtn = $("acceptBtn");
    const rejectBtn = $("rejectBtn");

    if (closeModalBtn) {
        closeModalBtn.addEventListener("click", closeDetail);
    }

    if (saveBtn) {
        saveBtn.addEventListener("click", saveRequestDetails);
    }

    if (acceptBtn) {
        acceptBtn.addEventListener("click", acceptRequest);
    }

    if (rejectBtn) {
        rejectBtn.addEventListener("click", rejectRequest);
    }

    const logoutBtn = $("logoutBtn");

    if (logoutBtn) {
        logoutBtn.addEventListener("click", event => {
            event.preventDefault();
            logout();
        });
    }

    const profileBtn = $("profileBtn");

    if (profileBtn) {
        profileBtn.addEventListener("click", event => {
            event.preventDefault();
            window.location.href = "profile-staff.html";
        });
    }

    // =====================================
    // เริ่มต้นระบบ
    // =====================================

    const user = checkLogin();

    if (!user) return;

    // ตรวจสอบข้อมูลช่างก่อนเริ่มทำงาน
    const technicians = getTechnicians();

    if (!technicians) {
        alert("ไม่สามารถอ่านข้อมูลช่างได้ กรุณาตรวจสอบข้อมูลในระบบ");
        return;
    }

    showCurrentDate();
    setupSidebar();
    loadData();

});
