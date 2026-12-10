
document.addEventListener("DOMContentLoaded", () => {

    // =====================================
    // CONFIGURATION
    // =====================================

    const STORAGE_KEY = "registeredUsers";
    const SESSION_KEY = "repairUser";

    const $ = (id) => document.getElementById(id);

    // อ่านข้อมูลจาก LocalStorage
    function readStorage(key, fallback = null) {
        try {
            const value = JSON.parse(localStorage.getItem(key));
            return value ?? fallback;
        } catch (error) {
            console.error("ไม่สามารถอ่านข้อมูล LocalStorage:", error);
            return fallback;
        }
    }

    function saveUsers() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(users));
    }

    let users = readStorage(STORAGE_KEY, []);

    if (!Array.isArray(users)) {
        users = [];
    }

    // =====================================
    // CHECK LOGIN
    // =====================================

    const sessionUser = readStorage(SESSION_KEY);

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
    // HELPER FUNCTIONS
    // =====================================

    function getFullName(user) {
        return (
            user.fullname ||
            user.fullName ||
            user.name ||
            user.username ||
            "-"
        );
    }

    function getRoleName(role) {
        const roles = {
            admin: "ผู้ดูแลระบบ",
            staff: "เจ้าหน้าที่",
            technician: "ช่างเทคนิค",
            user: "ครู / บุคลากร",
            student: "นักเรียน / นักศึกษา"
        };

        return roles[String(role || "").toLowerCase()] || "ไม่ระบุสิทธิ์";
    }

    function getRoleClass(role) {
        const value = String(role || "").toLowerCase();

        return ["admin", "staff", "technician", "user", "student"].includes(value)
            ? value
            : "user";
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, (char) => {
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

    function showDate() {
        const date = new Date();

        $("currentDate").textContent = date.toLocaleDateString("th-TH", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    // =====================================
    // SUMMARY
    // =====================================

    function updateSummary() {
        $("totalUsers").textContent = users.length;

        $("adminCount").textContent = users.filter(
            user => String(user.role).toLowerCase() === "admin"
        ).length;

        $("staffCount").textContent = users.filter(
            user => String(user.role).toLowerCase() === "staff"
        ).length;

        $("technicianCount").textContent = users.filter(
            user => String(user.role).toLowerCase() === "technician"
        ).length;

        const studentCount = $("studentCount");
        if (studentCount) {
            studentCount.textContent = users.filter(
                user => String(user.role || user.userType).toLowerCase() === "student"
            ).length;
        }
    }

    // =====================================
    // RENDER USER TABLE
    // =====================================

    function renderUsers() {
        const keyword = $("searchInput").value.trim().toLowerCase();
        const selectedRole = $("roleFilter").value.toLowerCase();

        const filteredUsers = users
            .map((user, index) => ({ ...user, originalIndex: index }))
            .filter(user => {
                const fullname = getFullName(user).toLowerCase();
                const username = String(user.username || "").toLowerCase();
                const email = String(user.email || "").toLowerCase();
                const role = String(user.role || "").toLowerCase();

                const matchKeyword =
                    fullname.includes(keyword) ||
                    username.includes(keyword) ||
                    email.includes(keyword);

                const matchRole =
                    !selectedRole || role === selectedRole;

                return matchKeyword && matchRole;
            });

        $("resultCount").textContent = `${filteredUsers.length} รายการ`;

        $("tableSummary").textContent =
            `แสดง ${filteredUsers.length} จาก ${users.length} บัญชีผู้ใช้งาน`;

        if (filteredUsers.length === 0) {
            $("userTable").innerHTML = `
                <tr>
                    <td colspan="6" class="empty-state">
                        <i class="fa-regular fa-folder-open"
                           style="font-size:25px;display:block;margin-bottom:10px;"></i>
                        ไม่พบข้อมูลผู้ใช้งาน
                    </td>
                </tr>
            `;

            updateSummary();
            return;
        }

        $("userTable").innerHTML = filteredUsers.map((user, index) => {
            const fullname = getFullName(user);
            const username = user.username || "-";
            const email = user.email || "-";
            const role = String(user.role || "").toLowerCase();
            const originalIndex = user.originalIndex;

            return `
                <tr>
                    <td>${index + 1}</td>

                    <td>
                        <div class="user-name-cell">
                            <div class="table-avatar">
                                ${escapeHTML(fullname.charAt(0).toUpperCase())}
                            </div>
                            <div>
                                <strong>${escapeHTML(fullname)}</strong>
                                <small>บัญชีผู้ใช้งาน</small>
                            </div>
                        </div>
                    </td>

                    <td>${escapeHTML(username)}</td>

                    <td>${escapeHTML(email)}</td>

                    <td>
                        <span class="role-badge ${getRoleClass(role)}">
                            ${escapeHTML(getRoleName(role))}
                        </span>
                    </td>

                    <td>
                        <div class="action-buttons">
                            <button
                                type="button"
                                class="action-btn edit"
                                data-action="edit"
                                data-index="${originalIndex}"
                                title="แก้ไขข้อมูล">
                                <i class="fa-solid fa-pen"></i>
                            </button>

                            <button
                                type="button"
                                class="action-btn delete"
                                data-action="delete"
                                data-index="${originalIndex}"
                                title="ลบบัญชี">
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
        $("userModal").classList.add("show");
        document.body.style.overflow = "hidden";
    }

    function closeModal() {
        $("userModal").classList.remove("show");
        document.body.style.overflow = "";

        $("userForm").reset();
        $("editIndex").value = "-1";

        $("modalTitle").textContent = "เพิ่มผู้ใช้งาน";
        $("modalHint").textContent = "กรอกข้อมูลบัญชีผู้ใช้งาน";

        $("password").required = true;
        $("password").placeholder = "กรอกรหัสผ่าน";
        $("passwordHint").textContent =
            "กำหนดรหัสผ่านอย่างน้อย 4 ตัวอักษร";

        $("passwordRequired").style.display = "inline";
    }

    $("addUserBtn").addEventListener("click", () => {
        closeModal();
        openModal();
    });

    $("closeModal").addEventListener("click", closeModal);
    $("cancelBtn").addEventListener("click", closeModal);
    $("modalBackdrop").addEventListener("click", closeModal);

    // =====================================
    // EDIT / DELETE BUTTONS
    // =====================================

    $("userTable").addEventListener("click", (event) => {
        const button = event.target.closest("button[data-action]");

        if (!button) return;

        const index = Number(button.dataset.index);
        const action = button.dataset.action;

        if (!Number.isInteger(index) || !users[index]) return;

        if (action === "edit") {
            editUser(index);
        }

        if (action === "delete") {
            deleteUser(index);
        }
    });

    // =====================================
    // EDIT USER
    // =====================================

    function editUser(index) {
        const user = users[index];

        $("editIndex").value = index;
        $("fullName").value = getFullName(user);
        $("username").value = user.username || "";
        $("email").value = user.email || "";
        $("role").value = String(user.role || "").toLowerCase();
        $("password").value = "";

        $("modalTitle").textContent = "แก้ไขข้อมูลผู้ใช้งาน";
        $("modalHint").textContent = "แก้ไขรายละเอียดบัญชีผู้ใช้งาน";

        $("password").required = false;
        $("password").placeholder = "เว้นว่างหากไม่ต้องการเปลี่ยนรหัสผ่าน";
        $("passwordHint").textContent =
            "หากไม่ต้องการเปลี่ยนรหัสผ่าน สามารถเว้นว่างไว้ได้";

        $("passwordRequired").style.display = "none";

        openModal();
    }

    // =====================================
    // ADD / UPDATE USER
    // =====================================

    $("userForm").addEventListener("submit", (event) => {
        event.preventDefault();

        const editIndex = Number($("editIndex").value);

        const fullname = $("fullName").value.trim();
        const username = $("username").value.trim();
        const email = $("email").value.trim();
        const password = $("password").value;
        const role = $("role").value;

        if (!fullname || !username || !role) {
            alert("กรุณากรอกข้อมูลที่จำเป็นให้ครบถ้วน");
            return;
        }

        if (editIndex === -1 && password.length < 4) {
            alert("รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร");
            return;
        }

        if (password && password.length < 4) {
            alert("รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร");
            return;
        }

        // ตรวจสอบชื่อบัญชีซ้ำ
        const duplicateUsername = users.some((user, index) => {
            return (
                index !== editIndex &&
                String(user.username || "").trim().toLowerCase() === username.toLowerCase() &&
                String(user.role || user.userType || "").toLowerCase() === role.toLowerCase()
            );
        });

        if (duplicateUsername) {
            alert("ชื่อบัญชีนี้มีอยู่ใน Role ที่เลือกแล้ว");
            return;
        }

        // ตรวจสอบอีเมลซ้ำ
        if (email) {
            const duplicateEmail = users.some((user, index) => {
                return (
                    index !== editIndex &&
                    String(user.email || "").toLowerCase() === email.toLowerCase()
                );
            });

            if (duplicateEmail) {
                alert("อีเมลนี้มีอยู่ในระบบแล้ว");
                return;
            }
        }

        if (editIndex >= 0 && users[editIndex]) {

            const oldUser = users[editIndex];

            // ป้องกันการแก้ไขสิทธิ์ Admin คนสุดท้าย
            const adminCount = users.filter(
                user => String(user.role || "").toLowerCase() === "admin"
            ).length;

            if (
                String(oldUser.role || "").toLowerCase() === "admin" &&
                role !== "admin" &&
                adminCount <= 1
            ) {
                alert("ไม่สามารถเปลี่ยนสิทธิ์ของผู้ดูแลระบบคนสุดท้ายได้");
                return;
            }

            const updatedUser = {
                ...oldUser,
                fullname: fullname,
                fullName: fullname,
                username: username,
                email: email,
                role: role
            };

            if (password) {
                updatedUser.password = password;
            }

            users[editIndex] = updatedUser;

            saveUsers();
            renderUsers();
            closeModal();

            alert("แก้ไขข้อมูลผู้ใช้งานเรียบร้อยแล้ว");

        } else {

            const newUser = {
                id: Date.now(),
                fullname: fullname,
                fullName: fullname,
                username: username,
                email: email,
                password: password,
                role: role
            };

            users.push(newUser);

            saveUsers();
            renderUsers();
            closeModal();

            alert("เพิ่มผู้ใช้งานเรียบร้อยแล้ว");
        }
    });

    // =====================================
    // DELETE USER
    // =====================================

    function deleteUser(index) {
        const user = users[index];

        if (!user) return;

        const username = user.username || getFullName(user);

        // ป้องกันการลบบัญชีที่กำลังเข้าสู่ระบบ
        if (
            sessionUser.username &&
            String(sessionUser.username).toLowerCase() ===
            String(user.username || "").toLowerCase()
        ) {
            alert("ไม่สามารถลบบัญชีที่กำลังเข้าสู่ระบบได้");
            return;
        }

        // ป้องกันการลบ Admin คนสุดท้าย
        const adminCount = users.filter(
            item => String(item.role || "").toLowerCase() === "admin"
        ).length;

        if (
            String(user.role || "").toLowerCase() === "admin" &&
            adminCount <= 1
        ) {
            alert("ไม่สามารถลบผู้ดูแลระบบคนสุดท้ายได้");
            return;
        }

        const confirmed = confirm(
            `ต้องการลบบัญชี "${username}" ใช่หรือไม่?`
        );

        if (!confirmed) return;

        users.splice(index, 1);

        saveUsers();
        renderUsers();

        alert("ลบบัญชีผู้ใช้งานเรียบร้อยแล้ว");
    }

    // =====================================
    // SEARCH / FILTER
    // =====================================

    $("searchInput").addEventListener("input", renderUsers);
    $("roleFilter").addEventListener("change", renderUsers);

    // =====================================
    // SIDEBAR MOBILE
    // =====================================

    const sidebar = $("sidebar");
    const overlay = $("sidebarOverlay");

    function openSidebar() {
        sidebar.classList.add("open");
        overlay.classList.add("show");
    }

    function closeSidebar() {
        sidebar.classList.remove("open");
        overlay.classList.remove("show");
    }

    $("menuToggle").addEventListener("click", () => {
        if (sidebar.classList.contains("open")) {
            closeSidebar();
        } else {
            openSidebar();
        }
    });

    overlay.addEventListener("click", closeSidebar);

    // ปิด Sidebar เมื่อเลือกเมนูบนมือถือ
    document.querySelectorAll(".nav-link").forEach(link => {
        link.addEventListener("click", closeSidebar);
    });

    // =====================================
    // PROFILE / LOGOUT
    // =====================================

    $("profileBtn").addEventListener("click", (event) => {
        event.preventDefault();
        alert("สามารถจัดการข้อมูลส่วนตัวได้จากเมนูข้อมูลส่วนตัว");
    });

    $("profileBtnTop").addEventListener("click", () => {
        alert("เข้าสู่ระบบในชื่อ " + adminName);
    });

    $("logoutBtn").addEventListener("click", (event) => {
        event.preventDefault();

        const confirmed = confirm("ต้องการออกจากระบบใช่หรือไม่?");

        if (!confirmed) return;

        localStorage.removeItem(SESSION_KEY);
        window.location.href = "login.html";
    });

    // =====================================
    // INITIALIZE
    // =====================================

    showDate();
    updateSummary();
    renderUsers();

});
