
document.addEventListener("DOMContentLoaded", () => {
    const SESSION_KEY = "repairUser";
    const USERS_KEY = "registeredUsers";

    const sessionUser = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");

    // ตรวจสอบการเข้าสู่ระบบ
    if (!sessionUser) {
        window.location.href = "login.html";
        return;
    }

    const $ = (id) => document.getElementById(id);

    let originalUser = { ...sessionUser };

    // รองรับชื่อ property ที่อาจใช้ต่างกันในแต่ละหน้าของระบบ
    const getFullname = (user) =>
        user.fullname || user.fullName || user.name || user.username || "";

    const getInitial = (name) => {
        const cleanName = String(name || "").trim();
        return cleanName ? cleanName.charAt(0).toUpperCase() : "U";
    };

    // วันที่ปัจจุบัน
    $("currentDate").textContent = new Date().toLocaleDateString("th-TH", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });

    // แสดงข้อมูลบัญชี
    function renderProfile(user) {
        const fullname = getFullname(user);
        const username = user.username || "-";
        const email = user.email || "-";
        const initial = getInitial(fullname);

        $("fullname").value = fullname;
        $("username").value = username;
        $("phone").value = user.phone || user.tel || "";
        $("email").value = user.email || "";

        $("profileName").textContent = fullname || "ยังไม่ได้ระบุชื่อ";
        $("profileEmail").textContent = email;
        $("profileUsername").textContent = username;

        $("profileAvatar").textContent = initial;
        const headerName = $("headerName");
        if (headerName) headerName.textContent = fullname || username;
    }

    renderProfile(sessionUser);

    // Toast แจ้งเตือน
    let toastTimer;

    function showToast(message, type = "success") {
        const toast = $("toast");
        const icon = toast.querySelector("i");

        $("toastMessage").textContent = message;

        icon.className = type === "error"
            ? "fa-solid fa-circle-exclamation"
            : "fa-solid fa-circle-check";

        icon.style.color = type === "error" ? "#fca5a5" : "#4ade80";

        toast.classList.add("show");

        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            toast.classList.remove("show");
        }, 2800);
    }

    // ค้นหาบัญชีใน registeredUsers
    function getRegisteredUsers() {
        try {
            const users = JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
            return Array.isArray(users) ? users : [];
        } catch {
            return [];
        }
    }

    function isSameAccount(user) {
        if (!user) return false;

        if (
            sessionUser.id != null &&
            user.id != null &&
            String(sessionUser.id) === String(user.id)
        ) {
            return true;
        }

        return Boolean(
            sessionUser.username &&
            user.username &&
            String(sessionUser.username).toLowerCase() ===
            String(user.username).toLowerCase()
        );
    }

    // บันทึกข้อมูลส่วนตัว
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

        const updatedUser = {
            ...sessionUser,
            fullname,
            fullName: fullname,
            name: fullname,
            phone,
            tel: phone,
            email
        };

        // อัปเดตข้อมูลใน Session
        localStorage.setItem(SESSION_KEY, JSON.stringify(updatedUser));

        // อัปเดตข้อมูลบัญชีที่สมัครสมาชิกไว้
        const users = getRegisteredUsers();
        const userIndex = users.findIndex(isSameAccount);

        if (userIndex !== -1) {
            users[userIndex] = {
                ...users[userIndex],
                fullname,
                fullName: fullname,
                name: fullname,
                phone,
                tel: phone,
                email
            };

            localStorage.setItem(USERS_KEY, JSON.stringify(users));
        }

        sessionUser.fullname = fullname;
        sessionUser.fullName = fullname;
        sessionUser.name = fullname;
        sessionUser.phone = phone;
        sessionUser.tel = phone;
        sessionUser.email = email;

        originalUser = { ...sessionUser };

        renderProfile(sessionUser);
        showToast("บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว");
    });

    // ยกเลิกการแก้ไข
    $("resetProfile").addEventListener("click", () => {
        $("fullname").value = originalUser.fullname ||
            originalUser.fullName ||
            originalUser.name ||
            originalUser.username ||
            "";

        $("phone").value = originalUser.phone || originalUser.tel || "";
        $("email").value = originalUser.email || "";

        showToast("คืนค่าข้อมูลเดิมแล้ว");
    });

    // เปลี่ยนรหัสผ่าน
    $("passwordForm").addEventListener("submit", (event) => {
        event.preventDefault();

        const currentPassword = $("currentPassword").value;
        const newPassword = $("newPassword").value;
        const confirmPassword = $("confirmPassword").value;

        if (!currentPassword || !newPassword || !confirmPassword) {
            showToast("กรุณากรอกข้อมูลรหัสผ่านให้ครบ", "error");
            return;
        }

        if (newPassword.length < 6) {
            showToast("รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร", "error");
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

        // ตรวจสอบรหัสผ่านจาก Session หรือบัญชีที่ลงทะเบียนไว้
        const users = getRegisteredUsers();
        const registeredUser = users.find(isSameAccount);

        const savedPassword =
            sessionUser.password ??
            registeredUser?.password ??
            sessionUser.pass ??
            registeredUser?.pass;

        if (savedPassword == null || String(savedPassword) !== currentPassword) {
            showToast("รหัสผ่านปัจจุบันไม่ถูกต้อง", "error");
            $("currentPassword").focus();
            return;
        }

        // อัปเดตรหัสผ่านใน Session
        const updatedSession = {
            ...sessionUser,
            password: newPassword
        };

        if ("pass" in updatedSession) {
            updatedSession.pass = newPassword;
        }

        localStorage.setItem(SESSION_KEY, JSON.stringify(updatedSession));

        // อัปเดตรหัสผ่านใน registeredUsers
        if (registeredUser) {
            const userIndex = users.findIndex(isSameAccount);

            users[userIndex] = {
                ...users[userIndex],
                password: newPassword
            };

            if ("pass" in users[userIndex]) {
                users[userIndex].pass = newPassword;
            }

            localStorage.setItem(USERS_KEY, JSON.stringify(users));
        }

        Object.assign(sessionUser, updatedSession);

        $("passwordForm").reset();
        showToast("เปลี่ยนรหัสผ่านเรียบร้อยแล้ว");
    });

    // แสดง / ซ่อนรหัสผ่าน
    document.querySelectorAll(".toggle-password").forEach((button) => {
        button.addEventListener("click", () => {
            const input = $(button.dataset.target);
            const icon = button.querySelector("i");

            if (input.type === "password") {
                input.type = "text";
                icon.classList.replace("fa-eye", "fa-eye-slash");
            } else {
                input.type = "password";
                icon.classList.replace("fa-eye-slash", "fa-eye");
            }
        });
    });

    // Sidebar สำหรับหน้าจอมือถือ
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

    // ออกจากระบบ
    $("logoutBtn").addEventListener("click", () => {
        if (confirm("คุณต้องการออกจากระบบใช่หรือไม่?")) {
            localStorage.removeItem(SESSION_KEY);
            localStorage.removeItem("selectedRepairId");
            window.location.href = "login.html";
        }
    });
});
