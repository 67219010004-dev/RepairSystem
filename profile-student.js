
document.addEventListener("DOMContentLoaded", () => {
    const SESSION_KEY = "repairUser";
    const USERS_KEY = "registeredUsers";

    const $ = (id) => document.getElementById(id);

    function getUsers() {
        try {
            const data = JSON.parse(
                localStorage.getItem(USERS_KEY) || "[]"
            );
            return Array.isArray(data) ? data : [];
        } catch {
            return [];
        }
    }

    let sessionUser = JSON.parse(
        localStorage.getItem(SESSION_KEY) || "null"
    );

    if (!sessionUser) {
        window.location.href = "login.html";
        return;
    }

    const role = String(
        sessionUser.role || sessionUser.userType || ""
    ).toLowerCase();

    if (role !== "student") {
        window.location.href = "login.html";
        return;
    }

    // ค้นหาบัญชีปัจจุบันจาก username
    const registeredUsers = getUsers();

    const account = registeredUsers.find(user =>
        String(user.username || "").toLowerCase() ===
        String(sessionUser.username || "").toLowerCase()
    );

    // ใช้ข้อมูลบัญชีที่ลงทะเบียน หากพบ
    if (account) {
        sessionUser = {
            ...sessionUser,
            ...account
        };
    }

    let originalUser = { ...sessionUser };

    function getFullname(user) {
        return (
            user.fullname ||
            user.fullName ||
            user.name ||
            user.username ||
            ""
        );
    }

    function getInitial(name) {
        const value = String(name || "").trim();
        return value ? value.charAt(0).toUpperCase() : "S";
    }

    // วันที่ปัจจุบัน
    if ($("currentDate")) {
        $("currentDate").textContent =
            new Date().toLocaleDateString("th-TH", {
                day: "numeric",
                month: "long",
                year: "numeric"
            });
    }

    // =====================================
    // แสดงข้อมูลโปรไฟล์
    // =====================================

    function renderProfile(user) {
        const fullname = getFullname(user);
        const username = user.username || "-";
        const email = user.email || "";
        const phone = user.phone || user.tel || "";
        const initial = getInitial(fullname);

        $("fullname").value = fullname;
        $("username").value = username;
        $("phone").value = phone;
        $("email").value = email;

        $("profileName").textContent = fullname || username;
        $("profileEmail").textContent = email || "-";
        $("profileUsername").textContent = username;

        $("profileAvatar").textContent = initial;
        $("topAvatar").textContent = initial;
        $("topUserName").textContent = fullname || username;
    }

    renderProfile(sessionUser);

    // =====================================
    // Toast แจ้งเตือน
    // =====================================

    let toastTimer;

    function showToast(message, type = "success") {
        const toast = $("toast");
        if (!toast) return;

        const icon = toast.querySelector("i");

        $("toastMessage").textContent = message;

        if (icon) {
            icon.className = type === "error"
                ? "fa-solid fa-circle-exclamation"
                : "fa-solid fa-circle-check";

            icon.style.color = type === "error"
                ? "#fca5a5"
                : "#4ade80";
        }

        toast.classList.add("show");

        clearTimeout(toastTimer);

        toastTimer = setTimeout(() => {
            toast.classList.remove("show");
        }, 2800);
    }

    // =====================================
    // บันทึกข้อมูลบัญชี
    // =====================================

    function saveAccount(updatedData) {
        sessionUser = {
            ...sessionUser,
            ...updatedData
        };

        localStorage.setItem(
            SESSION_KEY,
            JSON.stringify(sessionUser)
        );

        const users = getUsers();

        const index = users.findIndex(user =>
            String(user.username || "").toLowerCase() ===
            String(sessionUser.username || "").toLowerCase()
        );

        if (index !== -1) {
            users[index] = {
                ...users[index],
                ...updatedData
            };

            localStorage.setItem(
                USERS_KEY,
                JSON.stringify(users)
            );
        }

        originalUser = { ...sessionUser };
    }

    // =====================================
    // บันทึกข้อมูลส่วนตัว
    // =====================================

    $("profileForm").addEventListener("submit", (event) => {
        event.preventDefault();

        const fullname = $("fullname").value.trim();
        const phone = $("phone").value.trim();
        const email = $("email").value.trim();

        if (!fullname) {
            showToast("กรุณากรอกชื่อ - นามสกุล", "error");
            $("fullname").focus();
            return;
        }

        if (phone && !/^[0-9]{9,10}$/.test(phone)) {
            showToast("กรุณาตรวจสอบเบอร์โทรศัพท์", "error");
            $("phone").focus();
            return;
        }

        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            showToast("รูปแบบอีเมลไม่ถูกต้อง", "error");
            $("email").focus();
            return;
        }

        saveAccount({
            fullname,
            fullName: fullname,
            name: fullname,
            phone,
            tel: phone,
            email
        });

        renderProfile(sessionUser);
        showToast("บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว");
    });

    // =====================================
    // ยกเลิกการแก้ไข
    // =====================================

    $("resetProfile").addEventListener("click", () => {
        renderProfile(originalUser);
        showToast("คืนค่าข้อมูลเดิมแล้ว");
    });

    // =====================================
    // เปลี่ยนรหัสผ่าน
    // =====================================

    $("passwordForm").addEventListener("submit", (event) => {
        event.preventDefault();

        const currentPassword = $("currentPassword").value;
        const newPassword = $("newPassword").value;
        const confirmPassword = $("confirmPassword").value;

        if (!currentPassword || !newPassword || !confirmPassword) {
            showToast("กรุณากรอกข้อมูลรหัสผ่านให้ครบ", "error");
            return;
        }

        if (newPassword.length < 4) {
            showToast("รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัวอักษร", "error");
            return;
        }

        if (newPassword !== confirmPassword) {
            showToast("รหัสผ่านใหม่และการยืนยันไม่ตรงกัน", "error");
            $("confirmPassword").focus();
            return;
        }

        if (currentPassword === newPassword) {
            showToast("รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม", "error");
            return;
        }

        const users = getUsers();

        const index = users.findIndex(user =>
            String(user.username || "").toLowerCase() ===
            String(sessionUser.username || "").toLowerCase()
        );

        if (index === -1) {
            showToast("ไม่พบบัญชีผู้ใช้", "error");
            return;
        }

        const account = users[index];
        const savedPassword = account.password ?? account.pass;

        if (String(savedPassword ?? "") !== currentPassword) {
            showToast("รหัสผ่านปัจจุบันไม่ถูกต้อง", "error");
            $("currentPassword").focus();
            return;
        }

        users[index] = {
            ...account,
            password: newPassword
        };

        if ("pass" in account) {
            users[index].pass = newPassword;
        }

        localStorage.setItem(
            USERS_KEY,
            JSON.stringify(users)
        );

        sessionUser.password = newPassword;

        if ("pass" in sessionUser) {
            sessionUser.pass = newPassword;
        }

        localStorage.setItem(
            SESSION_KEY,
            JSON.stringify(sessionUser)
        );

        $("passwordForm").reset();
        showToast("เปลี่ยนรหัสผ่านเรียบร้อยแล้ว");
    });

    // =====================================
    // แสดง / ซ่อนรหัสผ่าน
    // =====================================

    document.querySelectorAll(".toggle-password").forEach(button => {
        button.addEventListener("click", () => {
            const input = $(button.dataset.target);
            const icon = button.querySelector("i");

            if (!input || !icon) return;

            if (input.type === "password") {
                input.type = "text";
                icon.classList.replace("fa-eye", "fa-eye-slash");
            } else {
                input.type = "password";
                icon.classList.replace("fa-eye-slash", "fa-eye");
            }
        });
    });

    // =====================================
    // Sidebar มือถือ
    // =====================================

    const sidebar = $("sidebar");
    const overlay = $("overlay");
    const menuToggle = $("menuToggle");

    function closeSidebar() {
        sidebar.classList.remove("open");
        overlay.classList.remove("show");
    }

    menuToggle.addEventListener("click", () => {
        sidebar.classList.toggle("open");
        overlay.classList.toggle("show");
    });

    overlay.addEventListener("click", closeSidebar);

    // =====================================
    // ออกจากระบบ
    // =====================================

    $("logoutBtn").addEventListener("click", () => {
        if (confirm("คุณต้องการออกจากระบบใช่หรือไม่?")) {
            localStorage.removeItem(SESSION_KEY);
            localStorage.removeItem("selectedRepairId");
            window.location.href = "login.html";
        }
    });
});
