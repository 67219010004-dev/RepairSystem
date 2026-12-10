
const STORAGE_KEY = "repairEquipment";
const REQUEST_KEY = "repairRequests";
const SESSION_KEY = "repairUser";

let equipmentList = [];
let editingId = null;

const $ = (id) => document.getElementById(id);

// =====================================
// สถานะงานซ่อม (เหมือน Dashboard Staff)
// =====================================

const STATUS = {
    pending: ["รับเครื่องแล้ว", "กำลังตรวจสอบ"],
    working: ["รอลูกค้าอนุมัติ", "กำลังซ่อม", "รออะไหล่"],
    completed: ["ซ่อมเสร็จ", "ชำระเงินแล้ว", "ส่งมอบแล้ว"],
    rejected: ["ไม่รับซ่อม"]
};

// =====================================
// INITIAL DATA
// =====================================

function getInitialEquipment() {
    return [
        {
            id: "EQ001",
            name: "คอมพิวเตอร์ตั้งโต๊ะ",
            type: "คอมพิวเตอร์",
            brand: "Dell",
            model: "OptiPlex",
            location: "ห้องปฏิบัติการคอมพิวเตอร์ 1",
            status: "พร้อมใช้งาน",
            note: ""
        },
        {
            id: "EQ002",
            name: "โน้ตบุ๊ก",
            type: "โน้ตบุ๊ก",
            brand: "Lenovo",
            model: "ThinkPad",
            location: "ห้องพักครู",
            status: "กำลังซ่อม",
            note: ""
        },
        {
            id: "EQ003",
            name: "เครื่องพิมพ์",
            type: "เครื่องพิมพ์",
            brand: "HP",
            model: "LaserJet",
            location: "ห้องสำนักงาน",
            status: "ชำรุด",
            note: ""
        },
        {
            id: "EQ004",
            name: "คอมพิวเตอร์ตั้งโต๊ะ",
            type: "คอมพิวเตอร์",
            brand: "Acer",
            model: "Veriton",
            location: "ห้องปฏิบัติการคอมพิวเตอร์ 2",
            status: "พร้อมใช้งาน",
            note: ""
        }
    ];
}

// =====================================
// LOAD DATA
// =====================================

function loadEquipment() {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (saved === null) {
        equipmentList = getInitialEquipment();
        saveEquipment();
    } else {
        try {
            equipmentList = JSON.parse(saved);
            if (!Array.isArray(equipmentList)) equipmentList = [];
        } catch (error) {
            console.error("อ่านข้อมูลอุปกรณ์ไม่สำเร็จ", error);
            equipmentList = [];
        }
    }

    renderEquipment();
}

// =====================================
// SAVE DATA
// =====================================

function saveEquipment() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(equipmentList));
}

// =====================================
// อ่านข้อมูลแจ้งซ่อม
// =====================================

function getRepairs() {
    try {
        const data = JSON.parse(
            localStorage.getItem(REQUEST_KEY) || "[]"
        );

        return Array.isArray(data) ? data : [];
    } catch (error) {
        console.error("อ่านข้อมูลแจ้งซ่อมไม่สำเร็จ", error);
        return [];
    }
}

// =====================================
// อ่านสถานะงาน
// =====================================

function getStatus(job) {
    return job.status ||
           job.repairStatus ||
           job.statusName ||
           "";
}

// =====================================
// ตรวจสอบสถานะรอดำเนินการ
// เหมือน Dashboard Staff
// =====================================

function isPending(status) {
    return STATUS.pending.includes(status) ||
           ["รอตรวจสอบ", "แจ้งซ่อมใหม่", "รอดำเนินการ"].includes(status);
}

// =====================================
// UPDATE REQUEST COUNT
// =====================================

function updateRequestCount() {
    const repairs = getRepairs();

    const pending = repairs.filter(job =>
        isPending(getStatus(job))
    );

    const badge = $("requestCount");

    if (badge) {
        badge.textContent = pending.length;
    }
}

// =====================================
// RENDER TABLE
// =====================================

function renderEquipment() {
    const keyword = $("searchInput").value.trim().toLowerCase();
    const type = $("typeFilter").value;
    const status = $("statusFilter").value;

    const filtered = equipmentList.filter(item => {
        const searchable = [
            item.id,
            item.name,
            item.type,
            item.brand,
            item.model,
            item.location
        ].join(" ").toLowerCase();

        const matchKeyword = searchable.includes(keyword);
        const matchType = type === "all" || item.type === type;
        const matchStatus = status === "all" || item.status === status;

        return matchKeyword && matchType && matchStatus;
    });

    const table = $("equipmentTable");

    if (filtered.length === 0) {
        table.innerHTML = `
            <tr>
                <td colspan="7" class="empty-cell">
                    <i class="fa-solid fa-box-open"></i>
                    <p>ไม่พบข้อมูลอุปกรณ์</p>
                </td>
            </tr>
        `;
    } else {
        table.innerHTML = filtered.map(item => `
            <tr>
                <td>
                    <span class="equipment-id">
                        ${escapeHTML(item.id)}
                    </span>
                </td>

                <td>
                    <span class="equipment-name">
                        ${escapeHTML(item.name)}
                    </span>
                </td>

                <td>
                    <span class="equipment-type">
                        ${escapeHTML(item.type)}
                    </span>
                </td>

                <td>
                    ${escapeHTML(
                        [item.brand, item.model]
                        .filter(Boolean)
                        .join(" / ") || "-"
                    )}
                </td>

                <td>${escapeHTML(item.location || "-")}</td>

                <td>${getStatusHTML(item.status)}</td>

                <td>
                    <div class="action-group">
                        <button
                            class="edit-btn"
                            data-action="edit"
                            data-id="${escapeHTML(item.id)}"
                            title="แก้ไข"
                        >
                            <i class="fa-solid fa-pen"></i>
                        </button>

                        <button
                            class="delete-btn"
                            data-action="delete"
                            data-id="${escapeHTML(item.id)}"
                            title="ลบ"
                        >
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `).join("");
    }

    $("resultCount").textContent =
        `แสดง ${filtered.length} จาก ${equipmentList.length} รายการ`;

    updateStatistics();
}

// =====================================
// STATUS
// =====================================

function getStatusHTML(status) {
    let className = "status-ready";

    if (status === "กำลังซ่อม") {
        className = "status-repair";
    }

    if (status === "ชำรุด") {
        className = "status-broken";
    }

    return `
        <span class="status-pill ${className}">
            ${escapeHTML(status)}
        </span>
    `;
}

// =====================================
// STATISTICS
// =====================================

function updateStatistics() {
    $("totalEquipment").textContent = equipmentList.length;

    $("readyEquipment").textContent =
        equipmentList.filter(item =>
            item.status === "พร้อมใช้งาน"
        ).length;

    $("repairEquipment").textContent =
        equipmentList.filter(item =>
            item.status === "กำลังซ่อม"
        ).length;

    $("brokenEquipment").textContent =
        equipmentList.filter(item =>
            item.status === "ชำรุด"
        ).length;
}

// =====================================
// MODAL
// =====================================

function openModal(item = null) {
    $("equipmentModal").classList.add("show");
    $("equipmentForm").reset();

    if (item) {
        editingId = item.id;

        $("modalTitle").textContent = "แก้ไขข้อมูลอุปกรณ์";

        $("equipmentId").value = item.id;
        $("equipmentId").readOnly = true;
        $("equipmentName").value = item.name;
        $("equipmentType").value = item.type;
        $("equipmentBrand").value = item.brand || "";
        $("equipmentModel").value = item.model || "";
        $("equipmentLocation").value = item.location || "";
        $("equipmentStatus").value = item.status;
        $("equipmentNote").value = item.note || "";
    } else {
        editingId = null;

        $("modalTitle").textContent = "เพิ่มข้อมูลอุปกรณ์";
        $("equipmentId").readOnly = false;
    }
}

function closeModal() {
    $("equipmentModal").classList.remove("show");
    $("equipmentForm").reset();
    $("equipmentId").readOnly = false;
    editingId = null;
}

// =====================================
// ADD / EDIT
// =====================================

function handleSubmit(event) {
    event.preventDefault();

    const item = {
        id: $("equipmentId").value.trim(),
        name: $("equipmentName").value.trim(),
        type: $("equipmentType").value,
        brand: $("equipmentBrand").value.trim(),
        model: $("equipmentModel").value.trim(),
        location: $("equipmentLocation").value.trim(),
        status: $("equipmentStatus").value,
        note: $("equipmentNote").value.trim()
    };

    if (!item.id || !item.name || !item.type) {
        alert("กรุณากรอกข้อมูลที่จำเป็นให้ครบถ้วน");
        return;
    }

    const isEditing = editingId !== null;

    if (isEditing) {
        const index = equipmentList.findIndex(e => e.id === editingId);

        if (index !== -1) {
            equipmentList[index] = item;
        }
    } else {
        const duplicate = equipmentList.some(
            e => e.id.toLowerCase() === item.id.toLowerCase()
        );

        if (duplicate) {
            alert("รหัสอุปกรณ์นี้มีอยู่ในระบบแล้ว");
            return;
        }

        equipmentList.unshift(item);
    }

    saveEquipment();
    renderEquipment();
    closeModal();

    alert(
        isEditing
            ? "แก้ไขข้อมูลเรียบร้อยแล้ว"
            : "เพิ่มอุปกรณ์เรียบร้อยแล้ว"
    );
}

// =====================================
// EDIT / DELETE BUTTONS
// =====================================

function handleTableAction(event) {
    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const id = button.dataset.id;
    const action = button.dataset.action;

    const item = equipmentList.find(e => e.id === id);

    if (!item) return;

    if (action === "edit") {
        openModal(item);
    }

    if (action === "delete") {
        const confirmed = confirm(
            `ต้องการลบอุปกรณ์ ${item.id} ใช่หรือไม่?`
        );

        if (confirmed) {
            equipmentList = equipmentList.filter(e => e.id !== id);

            saveEquipment();
            renderEquipment();
        }
    }
}

// =====================================
// SIDEBAR
// =====================================

function setupSidebar() {
    const menuToggle = $("menuToggle");
    const overlay = $("overlay");
    const sidebar = $("sidebar");

    if (menuToggle && sidebar && overlay) {
        menuToggle.addEventListener("click", () => {
            sidebar.classList.toggle("open");
            overlay.classList.toggle("show");
        });

        overlay.addEventListener("click", closeSidebar);
    }

    function closeSidebar() {
        if (sidebar) sidebar.classList.remove("open");
        if (overlay) overlay.classList.remove("show");
    }
}

// =====================================
// STAFF INFORMATION
// =====================================

function loadStaffInfo() {
    let user = null;

    try {
        user = JSON.parse(
            localStorage.getItem(SESSION_KEY) || "null"
        );
    } catch (error) {
        user = null;
    }

    if (user) {
        const name =
            user.fullname ||
            user.name ||
            user.fullName ||
            user.username ||
            "เจ้าหน้าที่";

        const topStaffName = $("topStaffName");
        const topAvatar = $("topAvatar");

        if (topStaffName) {
            topStaffName.textContent = name;
        }

        if (topAvatar) {
            topAvatar.textContent = name.charAt(0).toUpperCase();
        }
    }

    const currentDate = $("currentDate");

    if (currentDate) {
        currentDate.textContent = new Date().toLocaleDateString(
            "th-TH",
            {
                day: "numeric",
                month: "long",
                year: "numeric"
            }
        );
    }
}

// =====================================
// LOGOUT
// =====================================

function setupLogout() {
    const logoutBtn = $("logoutBtn");

    if (!logoutBtn) return;

    logoutBtn.addEventListener("click", event => {
        event.preventDefault();

        if (confirm("ต้องการออกจากระบบหรือไม่?")) {
            localStorage.removeItem(SESSION_KEY);
            window.location.href = "login.html";
        }
    });
}

// =====================================
// SAFE HTML
// =====================================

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
// EVENTS
// =====================================

document.addEventListener("DOMContentLoaded", () => {
    loadEquipment();
    loadStaffInfo();
    setupSidebar();
    setupLogout();

    // อัปเดตจำนวนคำขอแจ้งซ่อมใหม่
    updateRequestCount();

    $("addEquipmentBtn").addEventListener("click", () => openModal());

    $("closeModal").addEventListener("click", closeModal);
    $("cancelBtn").addEventListener("click", closeModal);

    $("equipmentForm").addEventListener("submit", handleSubmit);

    $("searchInput").addEventListener("input", renderEquipment);
    $("typeFilter").addEventListener("change", renderEquipment);
    $("statusFilter").addEventListener("change", renderEquipment);

    $("equipmentTable").addEventListener("click", handleTableAction);

    $("equipmentModal").addEventListener("click", event => {
        if (event.target === $("equipmentModal")) {
            closeModal();
        }
    });
});

// =====================================
// อัปเดตเมื่อข้อมูลแจ้งซ่อมเปลี่ยนจากแท็บอื่น
// =====================================

window.addEventListener("storage", event => {
    if (event.key === REQUEST_KEY) {
        updateRequestCount();
    }
});
