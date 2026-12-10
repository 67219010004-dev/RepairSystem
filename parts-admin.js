
document.addEventListener("DOMContentLoaded", () => {

    const STORAGE_KEY = "repairParts";
    const SESSION_KEY = "repairUser";

    const $ = id => document.getElementById(id);

    // =====================================
    // LOCAL STORAGE
    // =====================================

    function readStorage(key, fallback = []) {
        try {
            const data = JSON.parse(localStorage.getItem(key));
            return data ?? fallback;
        } catch (error) {
            console.error("อ่านข้อมูลไม่สำเร็จ:", error);
            return fallback;
        }
    }

    let parts = readStorage(STORAGE_KEY);

    if (!Array.isArray(parts)) {
        parts = [];
    }

    function saveParts() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parts));
    }

    // =====================================
    // CHECK ADMIN SESSION
    // =====================================

    let sessionUser = null;

    try {
        sessionUser = JSON.parse(localStorage.getItem(SESSION_KEY));
    } catch (error) {
        sessionUser = null;
    }

    if (
        !sessionUser ||
        String(sessionUser.role || "").toLowerCase() !== "admin"
    ) {
        window.location.href = "login.html";
        return;
    }

    const adminName =
        sessionUser.fullname ||
        sessionUser.fullName ||
        sessionUser.name ||
        sessionUser.username ||
        "Administrator";

    $("adminName").textContent = adminName;
    $("userAvatar").textContent = adminName.charAt(0).toUpperCase();

    // =====================================
    // HELPER
    // =====================================

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => {
            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            };

            return entities[char];
        });
    }

    function getPartId(part) {
        return String(part.id || part.partId || part.code || "");
    }

    function getPartName(part) {
        return part.name || part.partName || part.title || "-";
    }

    function getQuantity(part) {
        const value = Number(part.quantity ?? part.stock ?? 0);
        return Number.isFinite(value) && value >= 0 ? value : 0;
    }

    function getMinStock(part) {
        const value = Number(part.minStock ?? 5);
        return Number.isFinite(value) && value >= 0 ? value : 5;
    }

    function getCategory(part) {
        return part.category || "อื่น ๆ";
    }

    function getUnit(part) {
        return part.unit || "ชิ้น";
    }

    function getPrice(part) {
        const value = Number(part.price ?? 0);
        return Number.isFinite(value) && value >= 0 ? value : 0;
    }

    function getImage(part) {
        return part.image || part.imageUrl || "";
    }

    function getStockStatus(part) {
        const quantity = getQuantity(part);

        if (quantity <= 0) return "out";
        if (quantity <= getMinStock(part)) return "low";

        return "available";
    }

    function formatMoney(value) {
        return Number(value).toLocaleString("th-TH", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    function formatDate() {
        $("currentDate").textContent = new Date().toLocaleDateString("th-TH", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    function isSafeImageURL(url) {
        // รองรับ URL รูป, รูปที่ Staff อัปโหลดจากเครื่อง (data:image) และไฟล์รูปในโฟลเดอร์
        return window.FixItParts.isSafe(url);
    }

    function imageHTML(url, alt) {
        if (isSafeImageURL(url)) {
            return `
                <img
                    src="${escapeHTML(url)}"
                    alt="${escapeHTML(alt)}"
                    onerror="this.style.display='none';this.parentElement.innerHTML='<i class=&quot;fa-solid fa-box-open&quot;></i>';"
                >
            `;
        }

        return `<i class="fa-solid fa-box-open"></i>`;
    }

    // =====================================
    // SUMMARY
    // =====================================

    function updateSummary() {
        let available = 0;
        let low = 0;
        let out = 0;

        parts.forEach(part => {
            const status = getStockStatus(part);

            if (status === "available") available++;
            if (status === "low") low++;
            if (status === "out") out++;
        });

        $("totalParts").textContent = parts.length;
        $("availableParts").textContent = available;
        $("lowStockParts").textContent = low;
        $("outOfStockParts").textContent = out;
    }

    // =====================================
    // RENDER PARTS TABLE
    // =====================================

    function renderParts() {
        const keyword = $("searchInput").value.trim().toLowerCase();
        const category = $("categoryFilter").value;
        const stockFilter = $("stockFilter").value;

        const filtered = parts
            .map((part, index) => ({
                ...part,
                originalIndex: index
            }))
            .filter(part => {
                const name = getPartName(part).toLowerCase();
                const id = getPartId(part).toLowerCase();

                const matchKeyword =
                    name.includes(keyword) ||
                    id.includes(keyword);

                const matchCategory =
                    !category || getCategory(part) === category;

                const matchStock =
                    !stockFilter || getStockStatus(part) === stockFilter;

                return matchKeyword && matchCategory && matchStock;
            });

        $("resultCount").textContent = `${filtered.length} รายการ`;

        $("tableSummary").textContent =
            `แสดง ${filtered.length} จาก ${parts.length} รายการอะไหล่`;

        if (filtered.length === 0) {
            $("partsTable").innerHTML = `
                <tr>
                    <td colspan="7" class="empty-state">
                        <i class="fa-solid fa-box-open"
                           style="font-size:25px;display:block;margin-bottom:10px;"></i>
                        ${parts.length === 0
                            ? "ยังไม่มีข้อมูลอะไหล่ กรุณากดเพิ่มอะไหล่"
                            : "ไม่พบรายการอะไหล่ที่ค้นหา"}
                    </td>
                </tr>
            `;

            updateSummary();
            return;
        }

        $("partsTable").innerHTML = filtered.map(part => {
            const index = part.originalIndex;
            const id = getPartId(part);
            const name = getPartName(part);
            const categoryName = getCategory(part);
            const quantity = getQuantity(part);
            const unit = getUnit(part);
            const price = getPrice(part);
            const image = getImage(part);
            const status = getStockStatus(part);

            let statusText = "พร้อมใช้งาน";

            if (status === "low") statusText = "ใกล้หมด";
            if (status === "out") statusText = "หมดสต็อก";

            return `
                <tr>
                    <td>
                        <strong>${escapeHTML(id)}</strong>
                    </td>

                    <td>
                        <div class="part-cell">
                            <div class="part-image">
                                ${imageHTML(image, name)}
                            </div>

                            <div>
                                <strong title="${escapeHTML(name)}">
                                    ${escapeHTML(name)}
                                </strong>
                                <small>${escapeHTML(part.description || "อะไหล่สำหรับงานซ่อม")}</small>
                            </div>
                        </div>
                    </td>

                    <td>
                        <span class="category-label">
                            ${escapeHTML(categoryName)}
                        </span>
                    </td>

                    <td class="text-center">
                        <span class="quantity-value">
                            ${quantity.toLocaleString("th-TH")}
                        </span>
                        ${escapeHTML(unit)}
                    </td>

                    <td class="text-right">
                        ${formatMoney(price)} บาท
                    </td>

                    <td class="text-center">
                        <span class="stock-badge ${status}">
                            <i class="fa-solid fa-circle"
                               style="font-size:6px;"></i>
                            ${statusText}
                        </span>
                    </td>

                    <td>
                        <div class="action-buttons">
                            <button
                                type="button"
                                class="action-btn edit"
                                data-action="edit"
                                data-index="${index}"
                                title="แก้ไขข้อมูล">
                                <i class="fa-solid fa-pen"></i>
                            </button>

                            <button
                                type="button"
                                class="action-btn delete"
                                data-action="delete"
                                data-index="${index}"
                                title="ลบอะไหล่">
                                <i class="fa-solid fa-trash"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join("");

        updateSummary();
    }

    // =====================================
    // MODAL
    // =====================================

    function openModal() {
        $("partModal").classList.add("show");
        document.body.style.overflow = "hidden";
    }

    function closeModal() {
        $("partModal").classList.remove("show");
        document.body.style.overflow = "";

        $("partForm").reset();
        $("editIndex").value = "-1";

        $("modalTitle").textContent = "เพิ่มอะไหล่";
        $("modalHint").textContent = "กรอกข้อมูลอะไหล่ที่ต้องการเพิ่ม";

        $("partMinStock").value = 5;
        $("imagePreview").innerHTML = `
            <i class="fa-solid fa-box-open"></i>
            <small>ยังไม่มีรูปภาพ</small>
        `;
    }

    $("addPartBtn").addEventListener("click", () => {
        closeModal();
        openModal();
    });

    $("closeModal").addEventListener("click", closeModal);
    $("cancelBtn").addEventListener("click", closeModal);
    $("modalBackdrop").addEventListener("click", closeModal);

    // =====================================
    // IMAGE PREVIEW
    // =====================================

    function updateImagePreview() {
        const url = $("partImage").value.trim();

        if (!url) {
            $("imagePreview").innerHTML = `
                <i class="fa-solid fa-box-open"></i>
                <small>ยังไม่มีรูปภาพ</small>
            `;
            return;
        }

        if (!isSafeImageURL(url)) {
            $("imagePreview").innerHTML = `
                <i class="fa-solid fa-link-slash"></i>
                <small>กรุณาใส่ URL รูปภาพที่ถูกต้อง</small>
            `;
            return;
        }

        $("imagePreview").innerHTML = "";

        const img = document.createElement("img");
        img.src = url;
        img.alt = "ตัวอย่างรูปภาพอะไหล่";

        img.onerror = () => {
            $("imagePreview").innerHTML = `
                <i class="fa-regular fa-image"></i>
                <small>ไม่สามารถโหลดรูปภาพได้</small>
            `;
        };

        $("imagePreview").appendChild(img);
    }

    $("partImage").addEventListener("input", updateImagePreview);

    // =====================================
    // EDIT / DELETE
    // =====================================

    $("partsTable").addEventListener("click", event => {
        const button = event.target.closest("button[data-action]");

        if (!button) return;

        const index = Number(button.dataset.index);
        const action = button.dataset.action;

        if (!Number.isInteger(index) || !parts[index]) return;

        if (action === "edit") {
            editPart(index);
        }

        if (action === "delete") {
            deletePart(index);
        }
    });

    function editPart(index) {
        const part = parts[index];

        $("editIndex").value = index;
        $("partName").value = getPartName(part);
        $("partCategory").value = getCategory(part);
        $("partQuantity").value = getQuantity(part);
        $("partMinStock").value = getMinStock(part);
        $("partUnit").value = getUnit(part);
        $("partPrice").value = getPrice(part);
        $("partImage").value = getImage(part);
        $("partDescription").value = part.description || "";

        $("modalTitle").textContent = "แก้ไขข้อมูลอะไหล่";
        $("modalHint").textContent = "แก้ไขรายละเอียดและจำนวนอะไหล่";

        updateImagePreview();
        openModal();
    }

    function deletePart(index) {
        const part = parts[index];

        const confirmed = confirm(
            `ต้องการลบอะไหล่ "${getPartName(part)}" ใช่หรือไม่?`
        );

        if (!confirmed) return;

        parts.splice(index, 1);

        saveParts();
        renderParts();

        alert("ลบข้อมูลอะไหล่เรียบร้อยแล้ว");
    }

    // =====================================
    // ADD / UPDATE PART
    // =====================================

    $("partForm").addEventListener("submit", event => {
        event.preventDefault();

        const editIndex = Number($("editIndex").value);

        const name = $("partName").value.trim();
        const category = $("partCategory").value;
        const quantity = Number($("partQuantity").value);
        const minStock = Number($("partMinStock").value);
        const unit = $("partUnit").value;
        const price = Number($("partPrice").value || 0);
        const image = $("partImage").value.trim();
        const description = $("partDescription").value.trim();

        if (!name) {
            alert("กรุณากรอกชื่ออะไหล่");
            return;
        }

        if (
            !Number.isInteger(quantity) ||
            quantity < 0
        ) {
            alert("กรุณากรอกจำนวนอะไหล่เป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป");
            return;
        }

        if (
            !Number.isInteger(minStock) ||
            minStock < 0
        ) {
            alert("กรุณากรอกจำนวนขั้นต่ำเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป");
            return;
        }

        if (!Number.isFinite(price) || price < 0) {
            alert("กรุณากรอกราคาให้ถูกต้อง");
            return;
        }

        if (image && !isSafeImageURL(image)) {
            alert("ลิงก์รูปภาพไม่ถูกต้อง กรุณาใช้ URL ที่ขึ้นต้นด้วย http:// หรือ https://");
            return;
        }

        const duplicate = parts.some((part, index) => {
            return (
                index !== editIndex &&
                getPartName(part).toLowerCase() === name.toLowerCase()
            );
        });

        if (duplicate) {
            alert("มีชื่ออะไหล่นี้อยู่ในระบบแล้ว");
            return;
        }

        const partData = {
            name,
            partName: name,
            category,
            quantity,
            stock: quantity,
            minStock,
            unit,
            price,
            image,
            imageUrl: image,
            description
        };

        if (editIndex >= 0 && parts[editIndex]) {
            parts[editIndex] = {
                ...parts[editIndex],
                ...partData
            };

            saveParts();
            renderParts();
            closeModal();

            alert("แก้ไขข้อมูลอะไหล่เรียบร้อยแล้ว");

        } else {
            const newPart = {
                id: generatePartId(),
                ...partData,
                createdAt: new Date().toISOString()
            };

            parts.push(newPart);

            saveParts();
            renderParts();
            closeModal();

            alert("เพิ่มอะไหล่เรียบร้อยแล้ว");
        }
    });

    function generatePartId() {
        let number = 1;
        let id = "";

        do {
            id = `PART${String(number).padStart(3, "0")}`;
            number++;
        } while (
            parts.some(part => getPartId(part) === id)
        );

        return id;
    }

    // =====================================
    // SEARCH / FILTER
    // =====================================

    $("searchInput").addEventListener("input", renderParts);
    $("categoryFilter").addEventListener("change", renderParts);
    $("stockFilter").addEventListener("change", renderParts);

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

    $("profileBtn").addEventListener("click", event => {
        event.preventDefault();
        alert("สามารถจัดการข้อมูลส่วนตัวได้จากเมนูข้อมูลส่วนตัว");
    });

    $("profileBtnTop").addEventListener("click", () => {
        alert("เข้าสู่ระบบในชื่อ " + adminName);
    });

    $("logoutBtn").addEventListener("click", event => {
        event.preventDefault();

        if (!confirm("ต้องการออกจากระบบใช่หรือไม่?")) return;

        localStorage.removeItem(SESSION_KEY);
        window.location.href = "login.html";
    });

    // =====================================
    // INITIALIZE
    // =====================================

    formatDate();
    renderParts();

    // โหลดคลังอะไหล่ล่าสุดเมื่อมีการแก้ไขจากหน้า Staff/Technician
    window.addEventListener("storage", event => {
        if (event.key === STORAGE_KEY) {
            const latest = readStorage(STORAGE_KEY, []);
            parts = Array.isArray(latest) ? latest : [];
            renderParts();
        }
    });
    window.addEventListener("focus", () => {
        const latest = readStorage(STORAGE_KEY, []);
        parts = Array.isArray(latest) ? latest : [];
        renderParts();
    });

});
