
document.addEventListener("DOMContentLoaded", function () {

    // =====================================
    // CONFIG
    // =====================================

    const REGISTER_KEY = "registeredUsers";
    const TECHNICIAN_KEY = "repairTechnicians";
    const SESSION_KEY = "repairUser";

    const form = document.getElementById("registerForm");

    if (!form) {
        console.error("[RepairSystem] ไม่พบ registerForm");
        return;
    }

    // =====================================
    // อ่าน LocalStorage อย่างปลอดภัย
    // null = ข้อมูลผิดพลาด ห้ามเขียนทับ
    // =====================================

    function readStorage(key) {
        const raw = localStorage.getItem(key);

        if (raw === null) return [];

        try {
            const data = JSON.parse(raw);

            if (!Array.isArray(data)) {
                throw new Error(key + " ไม่ใช่ Array");
            }

            return data;

        } catch (error) {
            console.error("[RepairSystem] อ่านข้อมูลไม่สำเร็จ:", key, error);
            return null;
        }
    }

    // =====================================
    // บัญชีตัวอย่างที่ห้ามสมัครซ้ำ
    // =====================================

    const demoAccounts = [
        "admin",
        "staff",
        "user",
        "student"
    ];

    // =====================================
    // ตรวจสอบ Username ซ้ำ
    // =====================================

    function isUsernameTaken(username, role, registeredUsers, technicians) {
        const normalizedUsername = username.trim().toLowerCase();
        const normalizedRole = String(role || "").trim().toLowerCase();

        // ชื่อบัญชีซ้ำได้เมื่อเป็นคนละ Role แต่ห้ามซ้ำภายใน Role เดียวกัน
        const registeredDuplicate = registeredUsers.some(function (account) {
            const rawRole = String(account.role || account.userType || "").trim().toLowerCase();
            const accountRole = rawRole === "teacher" ? "user" : rawRole;
            return accountRole === normalizedRole &&
                String(account.username || "").trim().toLowerCase() === normalizedUsername;
        });

        const technicianDuplicate = normalizedRole === "technician" && technicians.some(function (tech) {
            return String(tech.username || "").trim().toLowerCase() === normalizedUsername;
        });

        // บัญชีตัวอย่างยังคงสงวนชื่อไว้เฉพาะ Role ของบัญชีตัวอย่างนั้น
        const demoDuplicate = demoAccounts.some(function (demoUsername) {
            if (demoUsername !== normalizedUsername) return false;
            const demoRole = demoUsername === "admin" ? "admin"
                : demoUsername === "staff" ? "staff"
                : demoUsername === "user" ? "user" : "student";
            return demoRole === normalizedRole;
        });

        return registeredDuplicate || technicianDuplicate || demoDuplicate;
    }

    // =====================================
    // สร้างรหัสสมาชิก
    // =====================================

    function createUserId() {
        return (
            "USR" +
            Date.now().toString() +
            Math.floor(Math.random() * 1000).toString().padStart(3, "0")
        );
    }

    // =====================================
    // SUBMIT REGISTER
    // =====================================

    form.addEventListener("submit", function (event) {

        event.preventDefault();

        // =====================================
        // รับค่าจากฟอร์ม
        // =====================================

        const displayName =
            document.getElementById("displayName")?.value.trim() || "";

        const userType =
            document.getElementById("userType")?.value.trim().toLowerCase() || "";

        const phone =
            document.getElementById("phone")?.value.trim() || "";

        const username =
            document.getElementById("username")?.value.trim() || "";

        const password =
            document.getElementById("password")?.value || "";

        const confirmPassword =
            document.getElementById("confirmPassword")?.value || "";

        // =====================================
        // ตรวจสอบข้อมูล
        // =====================================

        if (!displayName) {
            alert("กรุณากรอกชื่อที่ใช้แสดง");
            return;
        }

        if (!["student", "teacher", "user"].includes(userType)) {
            alert("กรุณาเลือกประเภทผู้ใช้งานให้ถูกต้อง");
            return;
        }

        if (!/^[0-9]{10}$/.test(phone)) {
            alert("กรุณากรอกเบอร์โทรศัพท์ให้ครบ 10 หลัก");
            return;
        }

        if (!username) {
            alert("กรุณากรอกชื่อผู้ใช้งาน");
            return;
        }

        if (username.length < 4) {
            alert("ชื่อผู้ใช้งานต้องมีอย่างน้อย 4 ตัวอักษร");
            return;
        }

        if (password.length < 4) {
            alert("รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร");
            return;
        }

        if (password !== confirmPassword) {
            alert("รหัสผ่านไม่ตรงกัน");
            return;
        }

        // =====================================
        // อ่านข้อมูลบัญชีเดิม
        // =====================================

        const users = readStorage(REGISTER_KEY);
        const technicians = readStorage(TECHNICIAN_KEY);

        // ถ้าอ่านข้อมูลเดิมไม่ได้ ห้ามสมัคร
        // เพื่อป้องกันการเขียนทับข้อมูลที่มีอยู่
        if (users === null || technicians === null) {
            alert("ไม่สามารถตรวจสอบข้อมูลบัญชีเดิมได้ กรุณาลองใหม่");
            return;
        }

        // =====================================
        // ตรวจสอบ Username ซ้ำทุกประเภท
        // =====================================

        // =====================================
        // กำหนด Role และตรวจสอบชื่อซ้ำภายใน Role
        // =====================================

        const role = userType === "student" ? "student" : "user";

        if (isUsernameTaken(username, role, users, technicians)) {
            alert("ชื่อผู้ใช้งานนี้มีอยู่แล้วใน Role ที่เลือก กรุณาใช้ชื่ออื่น");
            return;
        }

        const displayType = userType === "student"
            ? "นักเรียน / นักศึกษา"
            : "ครู / บุคลากร";

        // =====================================
        // สร้างรหัสสมาชิกและวันที่สมัคร
        // =====================================

        const userId = createUserId();
        const now = new Date().toISOString();

        // =====================================
        // สร้างข้อมูลสมาชิกใหม่
        // ให้ตรงกับ request-user.js
        // =====================================

        const newUser = {
            id: userId,
            userId: userId,
            accountId: userId,

            username: username,
            password: password,

            fullname: displayName,
            fullName: displayName,
            name: displayName,
            displayName: displayName,

            role: role,
            userType: userType,
            displayType: displayType,

            phone: phone,
            tel: phone,

            status: "active",

            createdAt: now,
            updatedAt: now
        };

        // =====================================
        // บันทึกสมาชิกใหม่
        // =====================================

        try {
            users.push(newUser);

            localStorage.setItem(
                REGISTER_KEY,
                JSON.stringify(users)
            );

        } catch (error) {
            console.error("[RepairSystem] บันทึกสมาชิกไม่สำเร็จ:", error);
            alert("ไม่สามารถบันทึกข้อมูลได้ กรุณาลองใหม่");
            return;
        }

        // =====================================
        // ล้าง Session เดิม
        // ไม่ลบข้อมูลแจ้งซ่อม
        // =====================================

        localStorage.removeItem(SESSION_KEY);

        // =====================================
        // สมัครสำเร็จ
        // =====================================

        alert("สมัครสมาชิกสำเร็จ! กรุณาเข้าสู่ระบบ");

        window.location.replace("./login.html");

    });

});
