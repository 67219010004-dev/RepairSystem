
document.addEventListener("DOMContentLoaded", () => {
    const user = JSON.parse(localStorage.getItem("repairUser") || "null");

    if (!user) {
        alert("กรุณาเข้าสู่ระบบก่อนใช้งาน");
        window.location.href = "login.html";
        return;
    }

    const role = String(user.role || user.userType || "").toLowerCase();

    if (role !== "student") {
        alert("หน้านี้สำหรับนักเรียน / นักศึกษาเท่านั้น");
        window.location.href = "login.html";
        return;
    }

    const $ = id => document.getElementById(id);

    const sidebar = $("sidebar");
    const overlay = $("sidebarOverlay");

    let allRepairs = [];
    let currentPage = 1;
    const itemsPerPage = 8;

    // USER INFORMATION
    $("headerName").textContent = "นักเรียน / นักศึกษา";

    $("currentDate").textContent = new Date().toLocaleDateString("th-TH", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });

    // SIDEBAR
    $("menuToggle").addEventListener("click", () => {
        sidebar.classList.toggle("open");
        overlay.classList.toggle("show");
    });

    overlay.addEventListener("click", closeSidebar);

    function closeSidebar() {
        sidebar.classList.remove("open");
        overlay.classList.remove("show");
    }

    // LOGOUT
    $("logoutBtn").addEventListener("click", () => {
        if (confirm("คุณต้องการออกจากระบบใช่หรือไม่?")) {
            localStorage.removeItem("repairUser");
            localStorage.removeItem("selectedRepairId");
            window.location.href = "login.html";
        }
    });

    // STORAGE
    function getStoredRepairs() {
        try {
            const data = JSON.parse(
                localStorage.getItem("repairRequests") || "[]"
            );

            return Array.isArray(data) ? data : [];
        } catch (error) {
            console.error("เกิดข้อผิดพลาดในการอ่านข้อมูล", error);
            return [];
        }
    }

    function getUserRepairs() {
        const username = String(user.username || "").toLowerCase();
        const email = String(user.email || "").toLowerCase();
        const userId = String(user.id || user.userId || "");
        const studentId = String(user.studentId || "").toLowerCase();

        return getStoredRepairs()
            .filter(repair => {
                // ไม่แสดงรายการของครูหรือผู้ใช้งานประเภทอื่น
                if (
                    repair.reporterRole &&
                    String(repair.reporterRole).toLowerCase() !== "student"
                ) {
                    return false;
                }

                const repairUsername =
                    String(repair.username || "").toLowerCase();

                const repairEmail =
                    String(repair.email || "").toLowerCase();

                const repairUserId =
                    String(repair.userId || "");

                const repairStudentId =
                    String(repair.studentId || "").toLowerCase();

                return (
                    (userId && repairUserId && repairUserId === userId) ||
                    (username && repairUsername && repairUsername === username) ||
                    (email && repairEmail && repairEmail === email) ||
                    (studentId && repairStudentId && repairStudentId === studentId)
                );
            })
            .sort((a, b) => getDateValue(b) - getDateValue(a));
    }

    function getDateValue(repair) {
        const value = repair.createdAt || repair.date || "";
        const time = new Date(value).getTime();
        return Number.isNaN(time) ? 0 : time;
    }

    function getStatus(repair) {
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

    function getRepairId(repair) {
        return repair.repairId || repair.id || "-";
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

    // STATUS STYLE
    function getStatusClass(status) {
        if (status === "ไม่รับซ่อม") {
            return "status-rejected";
        }

        if (["ซ่อมเสร็จ", "ชำระเงินแล้ว", "ส่งมอบแล้ว"].includes(status)) {
            return "status-completed";
        }

        if (["รอลูกค้าอนุมัติ", "รออะไหล่"].includes(status)) {
            return "status-waiting";
        }

        if (["รับเครื่องแล้ว", "กำลังตรวจสอบ", "กำลังซ่อม"].includes(status)) {
            return "status-progress";
        }

        return "status-pending";
    }

    // SUMMARY
    function renderSummary() {
        $("totalCount").textContent = allRepairs.length;

        $("completedCount").textContent = allRepairs.filter(repair =>
            getStatus(repair) === "ส่งมอบแล้ว"
        ).length;

        $("rejectedCount").textContent = allRepairs.filter(repair =>
            getStatus(repair) === "ไม่รับซ่อม"
        ).length;
    }

    // FILTER AND SORT
    function getFilteredRepairs() {
        const keyword = $("searchInput").value.trim().toLowerCase();
        const status = $("statusFilter").value;
        const sort = $("sortFilter").value;

        let result = allRepairs.filter(repair => {
            const searchText = [
                repair.repairId,
                repair.id,
                repair.deviceType,
                getDeviceName(repair),
                repair.problemTitle,
                getProblem(repair),
                repair.assetNumber,
                repair.location,
                repair.technician
            ].join(" ").toLowerCase();

            const matchesKeyword = searchText.includes(keyword);
            const matchesStatus =
                status === "all" || getStatus(repair) === status;

            return matchesKeyword && matchesStatus;
        });

        result.sort((a, b) => {
            return sort === "oldest"
                ? getDateValue(a) - getDateValue(b)
                : getDateValue(b) - getDateValue(a);
        });

        return result;
    }

    // RENDER TABLE
    function renderTable() {
        const tbody = $("historyTableBody");
        const filtered = getFilteredRepairs();

        const totalPages = Math.ceil(filtered.length / itemsPerPage);

        if (currentPage > totalPages && totalPages > 0) {
            currentPage = totalPages;
        }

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

            $("resultCount").textContent = "แสดง 0 รายการ";
            $("pagination").innerHTML = "";
            return;
        }

        const startIndex = (currentPage - 1) * itemsPerPage;
        const pageItems = filtered.slice(
            startIndex,
            startIndex + itemsPerPage
        );

        tbody.innerHTML = pageItems.map(repair => {
            const status = getStatus(repair);
            const uniqueId = repair.id || repair.repairId || "";

            return `
                <tr>
                    <td>
                        <span class="repair-id">
                            ${escapeHTML(getRepairId(repair))}
                        </span>
                    </td>

                    <td>
                        <span class="device-name">
                            ${escapeHTML(getDeviceName(repair))}
                        </span>
                    </td>

                    <td>
                        <span class="problem-name"
                              title="${escapeHTML(repair.problemTitle || "-")}">
                            ${escapeHTML(repair.problemTitle || "ไม่ระบุ")}
                        </span>
                    </td>

                    <td class="date-cell">
                        ${escapeHTML(formatDate(repair.createdAt || repair.date))}
                    </td>

                    <td class="technician-cell">
                        ${escapeHTML(repair.technician || "ยังไม่มอบหมาย")}
                    </td>

                    <td>
                        <span class="status-badge ${getStatusClass(status)}">
                            ${escapeHTML(status)}
                        </span>
                    </td>

                    <td>
                        <button class="view-btn"
                                type="button"
                                data-id="${escapeHTML(uniqueId)}"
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
                    String(item.id || item.repairId || "") === button.dataset.id
                );

                if (repair) openDetail(repair);
            });
        });

        const endIndex = Math.min(
            startIndex + itemsPerPage,
            filtered.length
        );

        $("resultCount").textContent =
            `แสดง ${startIndex + 1}-${endIndex} จาก ${filtered.length} รายการ`;

        renderPagination(totalPages);
    }

    // PAGINATION
    function renderPagination(totalPages) {
        const pagination = $("pagination");

        if (totalPages <= 1) {
            pagination.innerHTML = "";
            return;
        }

        let html = `
            <button class="page-btn" data-page="prev"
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
            <button class="page-btn" data-page="next"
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

    // DETAIL MODAL
    function openDetail(repair) {
        const status = getStatus(repair);

        $("modalRepairId").textContent = getRepairId(repair);

        $("modalStatus").textContent = status;
        $("modalStatus").className =
            `status-badge ${getStatusClass(status)}`;

        $("modalDeviceType").textContent =
            repair.deviceType || "ไม่ระบุ";

        $("modalDeviceName").textContent =
            getDeviceName(repair);

        $("modalAsset").textContent =
            repair.assetNumber || "ไม่ระบุ";

        $("modalLocation").textContent =
            repair.location || "ไม่ระบุ";

        $("modalProblemTitle").textContent =
            repair.problemTitle || "ไม่ระบุ";

        $("modalProblem").textContent =
            getProblem(repair);

        $("modalPriority").textContent =
            repair.priority || "ปกติ";

        $("modalDate").textContent =
            formatDateTime(repair.createdAt || repair.date);

        $("modalTechnician").textContent =
            repair.technician || "ยังไม่มอบหมาย";

        $("modalUpdated").textContent =
            formatDateTime(
                repair.updatedAt ||
                repair.createdAt ||
                repair.date
            );

        const imageSection = $("modalImageSection");
        const image = $("modalImage");

        if (repair.image) {
            image.src = repair.image;
            imageSection.hidden = false;
        } else {
            image.removeAttribute("src");
            imageSection.hidden = true;
        }

        $("detailModal").classList.add("show");
        document.body.style.overflow = "hidden";
    }

    function closeDetail() {
        $("detailModal").classList.remove("show");
        document.body.style.overflow = "";
    }

    $("closeModal").addEventListener("click", closeDetail);
    $("closeModalBottom").addEventListener("click", closeDetail);

    $("detailModal").addEventListener("click", event => {
        if (event.target === $("detailModal")) {
            closeDetail();
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeDetail();
        }
    });

    // FILTER EVENTS
    $("searchInput").addEventListener("input", () => {
        currentPage = 1;
        renderTable();
    });

    $("statusFilter").addEventListener("change", () => {
        currentPage = 1;
        renderTable();
    });

    $("sortFilter").addEventListener("change", () => {
        currentPage = 1;
        renderTable();
    });

    // REFRESH DATA
    function refreshPage() {
        allRepairs = getUserRepairs();
        currentPage = 1;
        renderSummary();
        renderTable();
    }

    window.addEventListener("storage", event => {
        if (event.key === "repairRequests") {
            refreshPage();
        }
    });

    refreshPage();

    // HTML ESCAPE
    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }
});
