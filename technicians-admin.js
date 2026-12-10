
document.addEventListener("DOMContentLoaded", () => {

    const TECHNICIAN_KEY = "repairTechnicians";
    const REPAIR_KEY = "repairRequests";
    const SESSION_KEY = "repairUser";

    const $ = id => document.getElementById(id);

    // =====================================
    // CHECK ADMIN SESSION
    // =====================================

    let sessionUser = null;

    try {
        sessionUser = JSON.parse(localStorage.getItem(SESSION_KEY));
    } catch (error) {
        sessionUser = null;
    }

    if (!sessionUser || String(sessionUser.role || "").toLowerCase() !== "admin") {
        window.location.href = "login.html";
        return;
    }

    const adminName =
        sessionUser.fullname ||
        sessionUser.fullName ||
        sessionUser.name ||
        sessionUser.username ||
        "Administrator";

    if ($("adminName")) $("adminName").textContent = adminName;
    if ($("userAvatar")) $("userAvatar").textContent = adminName.charAt(0).toUpperCase();

    // =====================================
    // DEFAULT TECHNICIAN ACCOUNTS
    // =====================================

    const TECHNICIAN_ACCOUNTS = [
        {
            id: "TECH001",
            name: "ออย",
            username: "tech",
            password: "1234",
            specialty: "ซ่อมคอมพิวเตอร์"
        },
        {
            id: "TECH002",
            name: "อาย",
            username: "tech02",
            password: "1234",
            specialty: "ฮาร์ดแวร์"
        },
        {
            id: "TECH003",
            name: "นุ่น",
            username: "tech03",
            password: "1234",
            specialty: "ซอฟต์แวร์"
        }
    ];

    // =====================================
    // LOCAL STORAGE
    // =====================================

    function readStorage(key, fallback = []) {
        const raw = localStorage.getItem(key);

        if (raw === null) return fallback;

        try {
            return JSON.parse(raw);
        } catch (error) {
            console.error(`อ่านข้อมูล ${key} ไม่สำเร็จ:`, error);
            return null;
        }
    }

    function saveTechnicians() {
        try {
            localStorage.setItem(TECHNICIAN_KEY, JSON.stringify(technicians));
            return true;
        } catch (error) {
            console.error("บันทึกข้อมูลช่างไม่สำเร็จ:", error);
            alert("ไม่สามารถบันทึกข้อมูลช่างได้");
            return false;
        }
    }

    function saveRepairs() {
        try {
            localStorage.setItem(REPAIR_KEY, JSON.stringify(repairs));
            return true;
        } catch (error) {
            console.error("บันทึกข้อมูลงานซ่อมไม่สำเร็จ:", error);
            alert("ไม่สามารถบันทึกข้อมูลงานซ่อมได้");
            return false;
        }
    }

    function text(value) {
        if (value === null || value === undefined) return "";
        if (typeof value === "object") return "";
        return String(value).trim();
    }

    function firstValue(...values) {
        for (const value of values) {
            const result = text(value);
            if (result) return result;
        }
        return "";
    }

    let technicians = readStorage(TECHNICIAN_KEY);
    let repairs = readStorage(REPAIR_KEY);

    if (!Array.isArray(technicians) || !Array.isArray(repairs)) {
        alert("ไม่สามารถเปิดหน้าจัดการช่างได้ เนื่องจากข้อมูลในระบบไม่ถูกต้อง กรุณาตรวจสอบ LocalStorage");
        return;
    }

    // =====================================
    // HELPER
    // =====================================

    function getTechnicianName(technician) {
        return firstValue(
            technician.fullName,
            technician.fullname,
            technician.name,
            technician.username
        ) || "-";
    }

    function getTechnicianId(technician) {
        return firstValue(
            technician.technicianId,
            technician.id,
            technician.code
        );
    }

    function getTechnicianUsername(technician) {
        return text(technician.username);
    }

    function getStatus(technician) {
        const status = text(technician.status || "active").toLowerCase();

        if ([
            "inactive",
            "disabled",
            "ปิดใช้งาน",
            "ไม่ใช้งาน"
        ].includes(status)) {
            return "inactive";
        }

        return "active";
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

    function getRepairStatus(repair) {
        return firstValue(
            repair.status,
            repair.repairStatus,
            repair.currentStatus,
            repair.workStatus,
            repair.statusName
        ) || "รอดำเนินการ";
    }

    function isFinishedStatus(status) {
        const value = text(status).toLowerCase();

        return [
            "ซ่อมเสร็จ",
            "ชำระเงินแล้ว",
            "ส่งมอบแล้ว",
            "เสร็จสิ้น",
            "เสร็จสิ้นแล้ว",
            "completed",
            "delivered",
            "rejected",
            "cancelled",
            "ยกเลิก",
            "ไม่รับซ่อม"
        ].includes(value);
    }

    function showDate() {
        if (!$("currentDate")) return;

        $("currentDate").textContent = new Date().toLocaleDateString("th-TH", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    // =====================================
    // CONNECT TECHNICIAN ACCOUNTS
    // ไม่เขียนทับชื่อและรหัสผ่านที่มีอยู่แล้ว
    // =====================================

    function connectTechnicianAccounts() {
        let changed = false;

        TECHNICIAN_ACCOUNTS.forEach(account => {
            let technician = technicians.find(item => {
                const id = firstValue(item.technicianId, item.id);
                const username = text(item.username);

                return id === account.id || username === account.username;
            });

            if (!technician) {
                technician = {
                    id: account.id,
                    technicianId: account.id,
                    fullName: account.name,
                    fullname: account.name,
                    name: account.name,
                    username: account.username,
                    password: account.password,
                    phone: "",
                    email: "",
                    specialty: account.specialty,
                    status: "active"
                };

                technicians.push(technician);
                changed = true;
                return;
            }

            if (!technician.id) {
                technician.id = account.id;
                changed = true;
            }

            if (!technician.technicianId) {
                technician.technicianId = account.id;
                changed = true;
            }

            if (!firstValue(
                technician.fullName,
                technician.fullname,
                technician.name
            )) {
                technician.fullName = account.name;
                technician.fullname = account.name;
                technician.name = account.name;
                changed = true;
            }

            if (!technician.username) {
                technician.username = account.username;
                changed = true;
            }

            if (!technician.password && !technician.pass) {
                technician.password = account.password;
                changed = true;
            }

            if (!technician.specialty) {
                technician.specialty = account.specialty;
                changed = true;
            }

            if (!technician.status) {
                technician.status = "active";
                changed = true;
            }
        });

        if (changed && !saveTechnicians()) {
            return false;
        }

        return true;
    }

    // =====================================
    // REMOVE OLD DUPLICATE TECHNICIAN
    // =====================================

    function removeOldTechnicianDuplicate() {
        const oldTechIndex = technicians.findIndex(tech => {
            return (
                text(tech.id) === "1" &&
                firstValue(tech.fullName, tech.fullname, tech.name) === "ช่าง" &&
                text(tech.username) === "tech"
            );
        });

        if (oldTechIndex === -1) return true;

        const oldTech = technicians[oldTechIndex];

        const oi = technicians.find(tech =>
            firstValue(tech.technicianId, tech.id) === "TECH001"
        );

        if (!oi) {
            console.warn("ไม่พบข้อมูลออย จึงไม่ลบข้อมูลช่างเก่า");
            return true;
        }

        const oldRepairs = JSON.stringify(repairs);
        const oldTechnicians = JSON.stringify(technicians);

        if (!oi.phone && oldTech.phone) {
            oi.phone = oldTech.phone;
        }

        if (!oi.email && oldTech.email) {
            oi.email = oldTech.email;
        }

        repairs.forEach(repair => {
            [
                "technicianId",
                "assignedTechnicianId",
                "techId",
                "assignedToId"
            ].forEach(key => {
                if (text(repair[key]) === "1") {
                    repair[key] = "TECH001";
                }
            });

            [
                "technicianName",
                "assignedTechnicianName",
                "technician",
                "assignedToName",
                "techName"
            ].forEach(key => {
                if (
                    typeof repair[key] === "string" &&
                    repair[key].trim() === "ช่าง"
                ) {
                    repair[key] = getTechnicianName(oi);
                }
            });

            if (
                repair.technician &&
                typeof repair.technician === "object"
            ) {
                const oldObject = repair.technician;

                if (
                    text(oldObject.id) === "1" ||
                    text(oldObject.technicianId) === "1"
                ) {
                    repair.technician = {
                        ...oldObject,
                        id: "TECH001",
                        technicianId: "TECH001",
                        fullName: getTechnicianName(oi),
                        fullname: getTechnicianName(oi),
                        name: getTechnicianName(oi),
                        username: "tech"
                    };
                }
            }
        });

        technicians.splice(oldTechIndex, 1);

        if (!saveTechnicians()) {
            technicians = JSON.parse(oldTechnicians);
            repairs = JSON.parse(oldRepairs);
            return false;
        }

        if (!saveRepairs()) {
            technicians = JSON.parse(oldTechnicians);
            repairs = JSON.parse(oldRepairs);

            // คืนข้อมูลช่างเดิมกลับเข้า LocalStorage
            try {
                localStorage.setItem(TECHNICIAN_KEY, oldTechnicians);
            } catch (error) {
                console.error(error);
            }

            return false;
        }

        console.log("จัดการข้อมูลช่างเก่าเรียบร้อย");
        return true;
    }

    if (!connectTechnicianAccounts()) return;
    if (!removeOldTechnicianDuplicate()) return;

    // =====================================
    // RELOAD DATA
    // =====================================

    function reloadData() {
        const latestTechnicians = readStorage(TECHNICIAN_KEY);
        const latestRepairs = readStorage(REPAIR_KEY);

        if (!Array.isArray(latestTechnicians) || !Array.isArray(latestRepairs)) {
            console.error("ไม่สามารถโหลดข้อมูลล่าสุดได้");
            return false;
        }

        technicians = latestTechnicians;
        repairs = latestRepairs;

        return true;
    }

    // =====================================
    // ASSIGNED JOBS
    // =====================================

    function getAssignedJobs(technician) {
        const technicianId = getTechnicianId(technician);
        const technicianName = getTechnicianName(technician).toLowerCase();
        const technicianUsername = getTechnicianUsername(technician).toLowerCase();

        return repairs.filter(repair => {
            const ids = [
                repair.technicianId,
                repair.assignedTechnicianId,
                repair.techId,
                repair.assignedToId
            ].map(text).filter(Boolean);

            const usernames = [
                repair.technicianUsername,
                repair.assignedTechnicianUsername,
                repair.techUsername,
                repair.assignedToUsername
            ].map(value => text(value).toLowerCase()).filter(Boolean);

            const names = [
                repair.technicianName,
                repair.assignedTechnicianName,
                repair.technician,
                repair.assignedToName,
                repair.techName
            ].map(value => {
                if (value && typeof value === "object") {
                    return firstValue(
                        value.fullName,
                        value.fullname,
                        value.name,
                        value.username
                    ).toLowerCase();
                }

                return text(value).toLowerCase();
            }).filter(Boolean);

            // หากมี ID ให้ใช้ ID เป็นหลัก
            if (technicianId && ids.length > 0) {
                return ids.includes(technicianId);
            }

            // ใช้ Username เมื่อไม่มี ID
            if (technicianUsername && usernames.length > 0) {
                return usernames.includes(technicianUsername);
            }

            // ใช้ชื่อเฉพาะข้อมูลเก่าที่ไม่มี ID และ Username
            return (
                technicianName !== "-" &&
                ids.length === 0 &&
                usernames.length === 0 &&
                names.includes(technicianName)
            );
        });
    }

    function hasUnfinishedJobs(technician) {
        return getAssignedJobs(technician).filter(repair => {
            return !isFinishedStatus(getRepairStatus(repair));
        });
    }

    // =====================================
    // SUMMARY
    // =====================================

    function updateSummary() {
        const activeCount = technicians.filter(
            tech => getStatus(tech) === "active"
        ).length;

        const inactiveCount = technicians.length - activeCount;

        const totalJobs = technicians.reduce((sum, tech) => {
            return sum + getAssignedJobs(tech).length;
        }, 0);

        if ($("totalTechnicians")) $("totalTechnicians").textContent = technicians.length;
        if ($("activeTechnicians")) $("activeTechnicians").textContent = activeCount;
        if ($("inactiveTechnicians")) $("inactiveTechnicians").textContent = inactiveCount;
        if ($("totalAssignedJobs")) $("totalAssignedJobs").textContent = totalJobs;
    }

    // =====================================
    // RENDER TABLE
    // =====================================

    function renderTechnicians() {
        if (!reloadData()) return;

        const keyword = $("searchInput").value.trim().toLowerCase();
        const selectedStatus = $("statusFilter").value;

        const filtered = technicians
            .map((technician, index) => ({
                ...technician,
                originalIndex: index
            }))
            .filter(technician => {
                const name = getTechnicianName(technician).toLowerCase();
                const id = getTechnicianId(technician).toLowerCase();
                const phone = text(technician.phone).toLowerCase();
                const username = text(technician.username).toLowerCase();

                const matchKeyword =
                    name.includes(keyword) ||
                    id.includes(keyword) ||
                    phone.includes(keyword) ||
                    username.includes(keyword);

                const matchStatus =
                    !selectedStatus || getStatus(technician) === selectedStatus;

                return matchKeyword && matchStatus;
            });

        if ($("resultCount")) $("resultCount").textContent = `${filtered.length} รายการ`;

        if ($("tableSummary")) {
            $("tableSummary").textContent =
                `แสดง ${filtered.length} จาก ${technicians.length} ช่างเทคนิค`;
        }

        if (filtered.length === 0) {
            $("technicianTable").innerHTML = `
                <tr>
                    <td colspan="7" class="empty-state">
                        ไม่พบข้อมูลช่างเทคนิค
                    </td>
                </tr>
            `;

            updateSummary();
            renderWorkload();
            return;
        }

        $("technicianTable").innerHTML = filtered.map(technician => {
            const index = technician.originalIndex;
            const name = getTechnicianName(technician);
            const id = getTechnicianId(technician);
            const phone = technician.phone || "-";
            const specialty = technician.specialty || "ซ่อมคอมพิวเตอร์";
            const status = getStatus(technician);
            const jobCount = getAssignedJobs(technician).length;

            return `
                <tr>
                    <td><strong>${escapeHTML(id)}</strong></td>

                    <td>
                        <div class="tech-cell">
                            <div class="tech-avatar">
                                ${escapeHTML(name.charAt(0))}
                            </div>
                            <div>
                                <strong>${escapeHTML(name)}</strong>
                                <small>${escapeHTML(technician.email || technician.username || "ช่างเทคนิค")}</small>
                            </div>
                        </div>
                    </td>

                    <td>${escapeHTML(phone)}</td>
                    <td>${escapeHTML(specialty)}</td>

                    <td class="text-center">
                        <span class="job-count">${jobCount}</span>
                    </td>

                    <td class="text-center">
                        <span class="status-badge ${status}">
                            <i class="fa-solid fa-circle" style="font-size:6px;"></i>
                            ${status === "active" ? "กำลังปฏิบัติงาน" : "ปิดใช้งาน"}
                        </span>
                    </td>

                    <td>
                        <div class="action-buttons">
                            <button type="button" class="action-btn edit"
                                data-action="edit" data-index="${index}" title="แก้ไขข้อมูล">
                                <i class="fa-solid fa-pen"></i>
                            </button>

                            <button type="button" class="action-btn toggle"
                                data-action="toggle" data-index="${index}" title="เปลี่ยนสถานะ">
                                <i class="fa-solid ${status === "active" ? "fa-toggle-on" : "fa-toggle-off"}"></i>
                            </button>

                            <button type="button" class="action-btn delete"
                                data-action="delete" data-index="${index}" title="ลบข้อมูล">
                                <i class="fa-solid fa-trash"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join("");

        updateSummary();
        renderWorkload();
    }

    // =====================================
    // WORKLOAD
    // =====================================

    function renderWorkload() {
        const counts = technicians.map(technician => ({
            name: getTechnicianName(technician),
            count: getAssignedJobs(technician).length
        }));

        const maxJobs = Math.max(...counts.map(item => item.count), 1);

        if (counts.length === 0) {
            $("workloadList").innerHTML =
                `<div class="empty-state">ยังไม่มีข้อมูลช่างเทคนิค</div>`;
            return;
        }

        $("workloadList").innerHTML = counts.map(item => {
            const percentage = item.count === 0
                ? 0
                : (item.count / maxJobs) * 100;

            return `
                <div class="workload-item">
                    <div class="workload-name">
                        <strong>${escapeHTML(item.name)}</strong>
                        <small>งานที่ได้รับมอบหมาย</small>
                    </div>

                    <div class="progress-track">
                        <div class="progress-fill" style="width:${percentage}%"></div>
                    </div>

                    <div class="workload-number">${item.count}</div>
                </div>
            `;
        }).join("");
    }

    // =====================================
    // MODAL
    // =====================================

    function openModal() {
        $("technicianModal").classList.add("show");
        document.body.style.overflow = "hidden";
    }

    function closeModal() {
        $("technicianModal").classList.remove("show");
        document.body.style.overflow = "";

        $("technicianForm").reset();
        $("editIndex").value = "-1";

        $("modalTitle").textContent = "เพิ่มช่างเทคนิค";
        $("modalHint").textContent = "กรอกข้อมูลช่างเทคนิค";
    }

    $("addTechnicianBtn").addEventListener("click", () => {
        closeModal();
        openModal();
    });

    $("closeModal").addEventListener("click", closeModal);
    $("cancelBtn").addEventListener("click", closeModal);
    $("modalBackdrop").addEventListener("click", closeModal);

    // =====================================
    // EDIT / TOGGLE / DELETE
    // =====================================

    $("technicianTable").addEventListener("click", event => {
        const button = event.target.closest("button[data-action]");
        if (!button) return;

        const index = Number(button.dataset.index);
        const action = button.dataset.action;

        if (!Number.isInteger(index) || !technicians[index]) return;

        if (action === "edit") editTechnician(index);
        if (action === "toggle") toggleTechnician(index);
        if (action === "delete") deleteTechnician(index);
    });

    function editTechnician(index) {
        const technician = technicians[index];

        $("editIndex").value = index;
        $("technicianName").value = getTechnicianName(technician);
        $("technicianPhone").value = technician.phone || "";
        $("technicianEmail").value = technician.email || "";
        $("technicianSpecialty").value =
            technician.specialty || "ซ่อมคอมพิวเตอร์";
        $("technicianStatus").value = getStatus(technician);

        $("modalTitle").textContent = "แก้ไขข้อมูลช่างเทคนิค";
        $("modalHint").textContent = "แก้ไขรายละเอียดช่างเทคนิค";

        openModal();
    }

    function toggleTechnician(index) {
        const technician = technicians[index];

        if (getStatus(technician) === "active") {
            const unfinished = hasUnfinishedJobs(technician);

            if (unfinished.length > 0) {
                alert(
                    `ช่างคนนี้ยังมีงานที่ดำเนินการไม่เสร็จ ${unfinished.length} งาน\nกรุณาจัดการงานก่อนปิดใช้งาน`
                );
                return;
            }

            if (!confirm(`ต้องการปิดใช้งานช่าง "${getTechnicianName(technician)}" ใช่หรือไม่?`)) {
                return;
            }

            technician.status = "inactive";
        } else {
            if (!confirm(`ต้องการเปิดใช้งานช่าง "${getTechnicianName(technician)}" ใช่หรือไม่?`)) {
                return;
            }

            technician.status = "active";
        }

        if (saveTechnicians()) renderTechnicians();
    }

    function deleteTechnician(index) {
        const technician = technicians[index];
        const assignedJobs = getAssignedJobs(technician);

        if (assignedJobs.length > 0) {
            alert(
                `ไม่สามารถลบช่างคนนี้ได้ เนื่องจากยังมีงานที่เกี่ยวข้อง ${assignedJobs.length} งาน`
            );
            return;
        }

        if (!confirm(`ต้องการลบข้อมูลช่าง "${getTechnicianName(technician)}" ใช่หรือไม่?`)) {
            return;
        }

        const removed = technicians.splice(index, 1)[0];

        if (!saveTechnicians()) {
            technicians.splice(index, 0, removed);
            return;
        }

        renderTechnicians();
        alert("ลบข้อมูลช่างเทคนิคเรียบร้อยแล้ว");
    }

    // =====================================
    // ADD / UPDATE
    // =====================================

    $("technicianForm").addEventListener("submit", event => {
        event.preventDefault();

        const editIndex = Number($("editIndex").value);

        const fullName = $("technicianName").value.trim();
        const phone = $("technicianPhone").value.trim();
        const email = $("technicianEmail").value.trim();
        const specialty = $("technicianSpecialty").value;
        const status = $("technicianStatus").value;

        if (!fullName) {
            alert("กรุณากรอกชื่อช่างเทคนิค");
            return;
        }

        const duplicateName = technicians.some((technician, index) =>
            index !== editIndex &&
            getTechnicianName(technician).toLowerCase() === fullName.toLowerCase()
        );

        if (duplicateName) {
            alert("มีชื่อช่างเทคนิคนี้อยู่ในระบบแล้ว");
            return;
        }

        if (editIndex >= 0 && technicians[editIndex]) {
            const oldTechnician = technicians[editIndex];

            if (status === "inactive" && getStatus(oldTechnician) === "active") {
                const unfinished = hasUnfinishedJobs(oldTechnician);

                if (unfinished.length > 0) {
                    alert(
                        `ช่างคนนี้ยังมีงานที่ดำเนินการไม่เสร็จ ${unfinished.length} งาน`
                    );
                    return;
                }
            }

            technicians[editIndex] = {
                ...oldTechnician,
                fullName,
                fullname: fullName,
                name: fullName,
                phone,
                email,
                specialty,
                status
            };

        } else {
            const newId = generateTechnicianId();

            technicians.push({
                id: newId,
                technicianId: newId,
                fullName,
                fullname: fullName,
                name: fullName,
                phone,
                email,
                specialty,
                status
            });
        }

        if (!saveTechnicians()) {
            reloadData();
            return;
        }

        renderTechnicians();
        closeModal();

        alert(editIndex >= 0
            ? "แก้ไขข้อมูลช่างเทคนิคเรียบร้อยแล้ว"
            : "เพิ่มช่างเทคนิคเรียบร้อยแล้ว"
        );
    });

    function generateTechnicianId() {
        let number = 1;
        let id = "";

        do {
            id = `TECH${String(number).padStart(3, "0")}`;
            number++;
        } while (
            technicians.some(technician => getTechnicianId(technician) === id)
        );

        return id;
    }

    // =====================================
    // SEARCH / FILTER
    // =====================================

    $("searchInput").addEventListener("input", renderTechnicians);
    $("statusFilter").addEventListener("change", renderTechnicians);

    // =====================================
    // SIDEBAR MOBILE
    // =====================================

    const sidebar = $("sidebar");
    const overlay = $("sidebarOverlay");

    function closeSidebar() {
        sidebar.classList.remove("open");
        overlay.classList.remove("show");
    }

    $("menuToggle").addEventListener("click", () => {
        sidebar.classList.toggle("open");
        overlay.classList.toggle("show");
    });

    overlay.addEventListener("click", closeSidebar);

    document.querySelectorAll(".nav-link").forEach(link => {
        link.addEventListener("click", closeSidebar);
    });

    // =====================================
    // PROFILE / LOGOUT
    // =====================================

    if ($("profileBtn")) {
        $("profileBtn").addEventListener("click", event => {
            event.preventDefault();
            alert("สามารถจัดการข้อมูลส่วนตัวได้จากเมนูข้อมูลส่วนตัว");
        });
    }

    if ($("profileBtnTop")) {
        $("profileBtnTop").addEventListener("click", () => {
            alert("เข้าสู่ระบบในชื่อ " + adminName);
        });
    }

    $("logoutBtn").addEventListener("click", event => {
        event.preventDefault();

        if (!confirm("ต้องการออกจากระบบใช่หรือไม่?")) return;

        localStorage.removeItem(SESSION_KEY);
        window.location.href = "login.html";
    });

    // =====================================
    // STORAGE EVENT
    // =====================================

    window.addEventListener("storage", event => {
        if (event.key === TECHNICIAN_KEY || event.key === REPAIR_KEY) {
            if (reloadData()) renderTechnicians();
        }
    });

    window.addEventListener("focus", () => {
        if (reloadData()) renderTechnicians();
    });

    // =====================================
    // INITIALIZE
    // =====================================

    showDate();
    renderTechnicians();

});
