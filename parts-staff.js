// =====================================
// CONFIGURATION
// =====================================

const STORAGE_KEY = "repairParts";
const SESSION_KEY = "repairUser";
const REQUEST_KEY = "repairRequests";

let allParts = [];
let selectedImage = "";
let currentEditId = null;


// =====================================
// COUNT NEW REPAIR REQUESTS
// =====================================

function updateRequestCount() {
    let requests = [];

    try {
        const data = JSON.parse(localStorage.getItem(REQUEST_KEY) || "[]");
        requests = Array.isArray(data) ? data : [];
    } catch (error) {
        console.error("ไม่สามารถโหลดคำขอแจ้งซ่อมได้", error);
    }

    const pendingStatuses = [
        "รับเครื่องแล้ว",
        "กำลังตรวจสอบ",
        "รอตรวจสอบ",
        "แจ้งซ่อมใหม่",
        "รอดำเนินการ"
    ];

    const count = requests.filter(request => {
        const status =
            request.status ||
            request.repairStatus ||
            request.statusName ||
            "";

        return pendingStatuses.includes(String(status).trim());
    }).length;

    const requestCount = document.getElementById("requestCount");

    if (requestCount) {
        requestCount.textContent = count;
    }
}


// =====================================
// CHECK LOGIN
// =====================================

function checkLogin() {
    const session = JSON.parse(
        localStorage.getItem(SESSION_KEY) || "null"
    );

    if (!session || session.role !== "staff") {
        window.location.href = "login.html";
        return false;
    }

    const name = session.name || session.username || "Staff";
    const initial = name.charAt(0).toUpperCase();

    const topAvatar = document.getElementById("topAvatar");
    const topStaffName = document.getElementById("topStaffName");

    if (topAvatar) topAvatar.textContent = initial;
    if (topStaffName) topStaffName.textContent = name;

    return true;
}


// =====================================
// LOGOUT
// =====================================

function logout() {
    if (confirm("คุณต้องการออกจากระบบหรือไม่?")) {
        localStorage.removeItem(SESSION_KEY);
        window.location.href = "login.html";
    }
}


// =====================================
// MOBILE SIDEBAR
// =====================================

function setupSidebar() {
    const sidebar = document.getElementById("sidebar");
    const menuToggle = document.getElementById("menuToggle");
    const overlay = document.getElementById("overlay");

    if (!sidebar || !menuToggle || !overlay) return;

    menuToggle.addEventListener("click", function() {
        sidebar.classList.toggle("open");
        overlay.classList.toggle("show");
    });

    overlay.addEventListener("click", function() {
        sidebar.classList.remove("open");
        overlay.classList.remove("show");
    });
}


// =====================================
// LOAD DATA
// =====================================

function loadParts() {
    try {
        allParts = JSON.parse(
            localStorage.getItem(STORAGE_KEY) || "[]"
        );

        if (!Array.isArray(allParts)) {
            allParts = [];
        } else {
            allParts = allParts.map(part => {
                const quantity = Math.max(0, Number(part.quantity ?? part.stock ?? 0) || 0);
                return {
                    ...part,
                    id: String(part.id || part.partId || part.code || ("PART-" + Date.now())),
                    quantity,
                    stock: quantity,
                    minStock: Number.isFinite(Number(part.minStock)) ? Number(part.minStock) : 5,
                    unit: part.unit || "ชิ้น"
                };
            });
        }

    } catch (error) {
        console.error("ไม่สามารถโหลดข้อมูลอะไหล่ได้", error);
        allParts = [];
    }

    renderAll();
}


// =====================================
// SAVE DATA
// =====================================

function saveParts() {
    allParts = allParts.map(part => {
        const quantity = Math.max(0, Number(part.quantity ?? part.stock ?? 0) || 0);
        return { ...part, quantity, stock: quantity, minStock: Number(part.minStock ?? 5), unit: part.unit || "ชิ้น", updatedAt: new Date().toISOString() };
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(allParts));
}


// =====================================
// GET STATUS
// =====================================

function getStatus(quantity) {
    quantity = Number(quantity) || 0;

    if (quantity <= 0) {
        return {
            text: "หมดสต็อก",
            className: "status-out",
            key: "out"
        };
    }

    if (quantity <= 5) {
        return {
            text: "ใกล้หมด",
            className: "status-low",
            key: "low"
        };
    }

    return {
        text: "พร้อมใช้งาน",
        className: "status-available",
        key: "available"
    };
}


// =====================================
// RENDER ALL
// =====================================

function renderAll() {
    renderStatistics();
    renderCategoryFilter();
    renderParts();
}


// =====================================
// STATISTICS
// =====================================

function renderStatistics() {
    const total = allParts.length;

    const available = allParts.filter(part =>
        getStatus(part.quantity).key === "available"
    ).length;

    const low = allParts.filter(part =>
        getStatus(part.quantity).key === "low"
    ).length;

    const out = allParts.filter(part =>
        getStatus(part.quantity).key === "out"
    ).length;

    document.getElementById("totalParts").textContent = total;
    document.getElementById("availableParts").textContent = available;
    document.getElementById("lowParts").textContent = low;
    document.getElementById("outParts").textContent = out;
}


// =====================================
// CATEGORY FILTER
// =====================================

function renderCategoryFilter() {
    const select = document.getElementById("categoryFilter");

    if (!select) return;

    const currentValue = select.value;

    const categories = [
        ...new Set(
            allParts
                .map(part => part.category)
                .filter(Boolean)
        )
    ];

    select.innerHTML =
        '<option value="">ทุกประเภทอะไหล่</option>';

    categories.forEach(category => {
        const option = document.createElement("option");

        option.value = category;
        option.textContent = category;

        select.appendChild(option);
    });

    if (categories.includes(currentValue)) {
        select.value = currentValue;
    }
}


// =====================================
// RENDER TABLE
// =====================================

function renderParts() {
    const table = document.getElementById("partsTable");

    if (!table) return;

    const search = document.getElementById("searchInput")
        .value.toLowerCase().trim();

    const category = document.getElementById("categoryFilter").value;
    const statusFilter = document.getElementById("statusFilter").value;

    const filtered = allParts.filter(part => {

        const matchSearch =
            String(part.name || "").toLowerCase().includes(search) ||
            String(part.code || "").toLowerCase().includes(search);

        const matchCategory =
            !category || part.category === category;

        const matchStatus =
            !statusFilter ||
            getStatus(part.quantity).key === statusFilter;

        return matchSearch && matchCategory && matchStatus;
    });

    if (filtered.length === 0) {

        table.innerHTML = `
            <tr>
                <td colspan="8" class="empty-row">
                    <i class="fa-solid fa-box-open"
                       style="font-size:28px;display:block;margin-bottom:10px;"></i>
                    ไม่พบข้อมูลอะไหล่
                </td>
            </tr>
        `;

    } else {

        table.innerHTML = filtered.map(part => {

            const status = getStatus(part.quantity);

            const imageHTML = part.image
                ? `<img src="${escapeHTML(part.image)}"
                        class="part-image"
                        alt="อะไหล่">`
                : `<div class="part-image-placeholder">
                       <i class="fa-solid fa-gears"></i>
                   </div>`;

            return `
                <tr>
                    <td>${imageHTML}</td>

                    <td>
                        <span class="part-code">
                            ${escapeHTML(part.code || "-")}
                        </span>
                    </td>

                    <td>
                        <div class="part-name">
                            ${escapeHTML(part.name || "-")}
                        </div>
                    </td>

                    <td>${escapeHTML(part.category || "-")}</td>

                    <td>
                        <span class="quantity-number">
                            ${Number(part.quantity) || 0}
                        </span>
                    </td>

                    <td>
                        ${(Number(part.price) || 0).toLocaleString("th-TH", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2
                        })} บาท
                    </td>

                    <td>
                        <span class="status-badge ${status.className}">
                            ${status.text}
                        </span>
                    </td>

                    <td>
                        <div class="action-buttons">

                            <button class="action-btn stock-action"
                                title="ปรับสต็อก"
                                onclick="openStockModal('${escapeJS(part.id)}')">
                                <i class="fa-solid fa-boxes-stacked"></i>
                            </button>

                            <button class="action-btn edit-action"
                                title="แก้ไข"
                                onclick="editPart('${escapeJS(part.id)}')">
                                <i class="fa-solid fa-pen"></i>
                            </button>

                            <button class="action-btn delete-action"
                                title="ลบ"
                                onclick="deletePart('${escapeJS(part.id)}')">
                                <i class="fa-solid fa-trash"></i>
                            </button>

                        </div>
                    </td>
                </tr>
            `;

        }).join("");
    }

    document.getElementById("resultCount").textContent =
        `แสดง ${filtered.length} จาก ${allParts.length} รายการ`;
}


// =====================================
// ESCAPE HTML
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

function escapeJS(value) {
    return String(value ?? "")
        .replace(/\\/g, "\\\\")
        .replace(/'/g, "\\'")
        .replace(/\n/g, "\\n");
}


// =====================================
// OPEN ADD MODAL
// =====================================

function openAddModal() {
    currentEditId = null;
    selectedImage = "";

    document.getElementById("partForm").reset();
    document.getElementById("partId").value = "";

    document.getElementById("modalTitle").textContent =
        "เพิ่มอะไหล่ใหม่";

    const preview = document.getElementById("imagePreview");

    preview.src = "";
    preview.style.display = "none";

    document.getElementById("partModal").classList.add("show");
}


// =====================================
// CLOSE MODAL
// =====================================

function closeModal() {
    document.getElementById("partModal").classList.remove("show");
}


// =====================================
// EDIT PART
// =====================================

function editPart(id) {
    const part = allParts.find(item =>
        String(item.id) === String(id)
    );

    if (!part) {
        alert("ไม่พบข้อมูลอะไหล่");
        return;
    }

    currentEditId = part.id;
    selectedImage = part.image || "";

    document.getElementById("modalTitle").textContent =
        "แก้ไขข้อมูลอะไหล่";

    document.getElementById("partId").value = part.id;
    document.getElementById("partCode").value = part.code || "";
    document.getElementById("partName").value = part.name || "";
    document.getElementById("partCategory").value = part.category || "";

    document.getElementById("partQuantity").value =
        Number(part.quantity) || 0;

    document.getElementById("partPrice").value =
        Number(part.price) || 0;

    document.getElementById("partDescription").value =
        part.description || "";

    const preview = document.getElementById("imagePreview");

    if (part.image) {
        preview.src = part.image;
        preview.style.display = "block";
    } else {
        preview.src = "";
        preview.style.display = "none";
    }

    document.getElementById("partImage").value = "";

    document.getElementById("partModal").classList.add("show");
}


// =====================================
// IMAGE PREVIEW
// =====================================

document.getElementById("partImage").addEventListener("change", function() {

    const file = this.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
        alert("กรุณาเลือกไฟล์รูปภาพเท่านั้น");
        this.value = "";
        return;
    }

    if (file.size > 2 * 1024 * 1024) {
        alert("รูปภาพต้องมีขนาดไม่เกิน 2 MB");
        this.value = "";
        return;
    }

    const reader = new FileReader();

    reader.onload = function(event) {
        selectedImage = event.target.result;

        const preview = document.getElementById("imagePreview");

        preview.src = selectedImage;
        preview.style.display = "block";
    };

    reader.readAsDataURL(file);
});


// =====================================
// SAVE PART
// =====================================

document.getElementById("partForm").addEventListener("submit", function(e) {

    e.preventDefault();

    const code = document.getElementById("partCode").value.trim();
    const name = document.getElementById("partName").value.trim();
    const category = document.getElementById("partCategory").value.trim();

    const quantity = Number(
        document.getElementById("partQuantity").value
    );

    const price = Number(
        document.getElementById("partPrice").value
    );

    const description =
        document.getElementById("partDescription").value.trim();

    if (!code || !name || !category) {
        alert("กรุณากรอกข้อมูลที่จำเป็นให้ครบ");
        return;
    }

    if (
        !Number.isFinite(quantity) || quantity < 0 ||
        !Number.isFinite(price) || price < 0
    ) {
        alert("กรุณาตรวจสอบจำนวนและราคา");
        return;
    }

    const duplicate = allParts.some(part =>
        String(part.code).toLowerCase() === code.toLowerCase() &&
        String(part.id) !== String(currentEditId)
    );

    if (duplicate) {
        alert("รหัสอะไหล่นี้มีอยู่ในระบบแล้ว");
        return;
    }

    if (currentEditId !== null) {

        const index = allParts.findIndex(part =>
            String(part.id) === String(currentEditId)
        );

        if (index === -1) return;

        allParts[index] = {
            ...allParts[index],
            code,
            name,
            category,
            quantity,
            stock: quantity,
            minStock: Number(allParts[index].minStock ?? 5),
            unit: allParts[index].unit || "ชิ้น",
            price,
            description,
            image: selectedImage,
            imageUrl: selectedImage
        };

        alert("แก้ไขข้อมูลอะไหล่เรียบร้อยแล้ว");

    } else {

        const newPart = {
            id: "PART-" + Date.now(),
            code,
            name,
            category,
            quantity,
            stock: quantity,
            minStock: 5,
            unit: "ชิ้น",
            price,
            description,
            image: selectedImage,
            imageUrl: selectedImage,
            createdAt: new Date().toISOString()
        };

        allParts.push(newPart);

        alert("เพิ่มอะไหล่เรียบร้อยแล้ว");
    }

    saveParts();
    closeModal();
    loadParts();
});


// =====================================
// DELETE PART
// =====================================

function deletePart(id) {

    const part = allParts.find(item =>
        String(item.id) === String(id)
    );

    if (!part) return;

    if (confirm(`คุณต้องการลบอะไหล่ "${part.name}" หรือไม่?`)) {

        allParts = allParts.filter(item =>
            String(item.id) !== String(id)
        );

        saveParts();
        loadParts();

        alert("ลบข้อมูลอะไหล่เรียบร้อยแล้ว");
    }
}


// =====================================
// OPEN STOCK MODAL
// =====================================

function openStockModal(id) {

    const part = allParts.find(item =>
        String(item.id) === String(id)
    );

    if (!part) return;

    document.getElementById("stockPartId").value = part.id;

    document.getElementById("stockPartName").textContent =
        `${part.name} (คงเหลือ ${part.quantity} ชิ้น)`;

    document.getElementById("stockAction").value = "add";
    document.getElementById("stockAmount").value = 1;

    document.getElementById("stockModal").classList.add("show");
}


// =====================================
// CLOSE STOCK MODAL
// =====================================

function closeStockModal() {
    document.getElementById("stockModal").classList.remove("show");
}


// =====================================
// UPDATE STOCK
// =====================================

document.getElementById("stockForm").addEventListener("submit", function(e) {

    e.preventDefault();

    const id = document.getElementById("stockPartId").value;
    const action = document.getElementById("stockAction").value;

    const amount = Number(
        document.getElementById("stockAmount").value
    );

    const part = allParts.find(item =>
        String(item.id) === String(id)
    );

    if (!part) return;

    if (!Number.isInteger(amount) || amount <= 0) {
        alert("กรุณาระบุจำนวนเป็นจำนวนเต็มมากกว่า 0");
        return;
    }

    let quantity = Number(part.quantity) || 0;

    if (action === "add") {
        quantity += amount;
    } else {

        if (quantity < amount) {
            alert("จำนวนอะไหล่ในคลังไม่เพียงพอ");
            return;
        }

        quantity -= amount;
    }

    part.quantity = quantity;
    part.stock = quantity;
    part.updatedAt = new Date().toISOString();
    if (!Array.isArray(part.stockHistory)) part.stockHistory = [];
    part.stockHistory.push({
        action,
        amount,
        before: action === "add" ? quantity - amount : quantity + amount,
        after: quantity,
        by: "staff",
        createdAt: part.updatedAt
    });

    saveParts();
    closeStockModal();
    loadParts();

    alert("ปรับปรุงจำนวนอะไหล่เรียบร้อยแล้ว");
});


// =====================================
// SEARCH & FILTER
// =====================================

document.getElementById("searchInput").addEventListener(
    "input",
    renderParts
);

document.getElementById("categoryFilter").addEventListener(
    "change",
    renderParts
);

document.getElementById("statusFilter").addEventListener(
    "change",
    renderParts
);


// =====================================
// DATE
// =====================================

function showDate() {

    const today = new Date();
    const dateElement = document.getElementById("currentDate");

    if (dateElement) {
        dateElement.textContent = today.toLocaleDateString("th-TH", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }
}


// =====================================
// LOGOUT BUTTON
// =====================================

document.getElementById("logoutBtn").addEventListener("click", function(e) {
    e.preventDefault();
    logout();
});


// =====================================
// PROFILE BUTTON
// =====================================

function setupProfileButtons() {

    const profileBtn = document.getElementById("profileBtn");
    const profileBtnTop = document.getElementById("profileBtnTop");

    function openProfile() {
        alert("ระบบข้อมูลส่วนตัวกำลังพัฒนา");
    }

    if (profileBtn) {
        profileBtn.addEventListener("click", function(e) {
            e.preventDefault();
            openProfile();
        });
    }

    if (profileBtnTop) {
        profileBtnTop.addEventListener("click", openProfile);
    }
}


// =====================================
// INITIALIZE
// =====================================

document.addEventListener("DOMContentLoaded", function() {

    if (!checkLogin()) return;

    setupSidebar();
    setupProfileButtons();
    showDate();
    loadParts();

    // อัปเดตตัวเลขคำขอแจ้งซ่อมใหม่
    updateRequestCount();

});


// อัปเดตจำนวนคำขอเมื่อมีการเปลี่ยนข้อมูลจากแท็บอื่น
window.addEventListener("storage", function(event) {
    if (event.key === REQUEST_KEY) updateRequestCount();
    if (event.key === STORAGE_KEY) loadParts();
});

window.addEventListener("focus", function() {
    loadParts();
    updateRequestCount();
});