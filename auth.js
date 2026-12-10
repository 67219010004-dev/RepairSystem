
// =====================================
// LOGIN.JS
// ระบบเข้าสู่ระบบ RepairSystem
// ใช้ LocalStorage ร่วมกันทั้งระบบ
// =====================================

const SESSION_KEY = "repairUser";
const TECHNICIAN_KEY = "repairTechnicians";
const REGISTERED_USERS_KEY = "registeredUsers";

// =====================================
// บัญชีตัวอย่างสำหรับทดสอบระบบ
// =====================================

const accounts = [
    {
        username: "admin",
        password: "1234",
        role: "admin",
        fullname: "ผู้ดูแลระบบ"
    },
    {
        username: "staff",
        password: "1234",
        role: "staff",
        fullname: "เจ้าหน้าที่"
    },
    {
        username: "user",
        password: "1234",
        role: "user",
        fullname: "ครูผู้ใช้งาน"
    },
    {
        username: "student",
        password: "1234",
        role: "student",
        userType: "student",
        fullname: "student",
        studentId: "66010001"
    }
];

// =====================================
// กำหนดหน้าตาม Role
// =====================================

const dashboards = {
    admin: "dashboard-admin.html",
    staff: "dashboard-staff.html",
    technician: "dashboard-technician.html",
    user: "home-user.html",
    student: "home-student.html"
};

// =====================================
// อ่านข้อมูลจาก LocalStorage
// =====================================

function readStorage(key, fallback = []) {
    const raw = localStorage.getItem(key);

    if (raw === null) {
        return {
            success: true,
            data: fallback
        };
    }

    try {
        const data = JSON.parse(raw);

        if (!Array.isArray(data)) {
            return {
                success: false,
                data: null
            };
        }

        return {
            success: true,
            data
        };

    } catch (error) {
        console.error("อ่านข้อมูลไม่สำเร็จ:", key, error);

        return {
            success: false,
            data: null
        };
    }
}

function getTechnicians() {
    const result = readStorage(TECHNICIAN_KEY);

    if (!result.success) return null;

    return result.data;
}

function getRegisteredUsers() {
    const result = readStorage(REGISTERED_USERS_KEY);

    if (!result.success) return null;

    return result.data;
}

// =====================================
// แสดง / ซ่อนรหัสผ่าน
// =====================================

const togglePassword = document.getElementById("togglePassword");

if (togglePassword) {
    togglePassword.addEventListener("click", function () {
        const passwordInput = document.getElementById("password");

        if (!passwordInput) return;

        if (passwordInput.type === "password") {
            passwordInput.type = "text";
            this.textContent = "ซ่อน";
        } else {
            passwordInput.type = "password";
            this.textContent = "ดู";
        }
    });
}

// =====================================
// แสดงข้อความแจ้งเตือน
// =====================================

function showMessage(message, color = "#e34d5b") {
    const messageElement = document.getElementById("message");

    if (!messageElement) return;

    messageElement.style.color = color;
    messageElement.textContent = message;
}

// =====================================
// VALUE HELPERS
// =====================================

function getText(value) {
    if (value === undefined || value === null) return "";
    return String(value).trim();
}

function getTechnicianId(technician) {
    return getText(
        technician.technicianId ||
        technician.id ||
        technician.techId ||
        technician.userId
    );
}

function getTechnicianPassword(technician) {
    if (
        technician.password !== undefined &&
        technician.password !== null &&
        String(technician.password) !== ""
    ) {
        return String(technician.password);
    }

    if (
        technician.pass !== undefined &&
        technician.pass !== null
    ) {
        return String(technician.pass);
    }

    return "";
}

// =====================================
// ตรวจสอบสถานะบัญชีช่าง
// =====================================

function isTechnicianActive(technician) {
    const status = getText(technician.status).toLowerCase();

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
// ค้นหาบัญชีช่าง
// =====================================

function findTechnician(username, password) {
    const technicians = getTechnicians();

    if (technicians === null) {
        return {
            error: "ไม่สามารถอ่านข้อมูลบัญชีช่างได้ กรุณาตรวจสอบ LocalStorage",
            technician: null
        };
    }

    const normalizedUsername = username.toLowerCase();

    const technician = technicians.find(function (tech) {
        return (
            getText(tech.username).toLowerCase() === normalizedUsername &&
            getTechnicianPassword(tech) === password
        );
    });

    return {
        error: null,
        technician: technician || null
    };
}

// =====================================
// ค้นหาบัญชีผู้ใช้งานทั่วไป
// =====================================

function findGeneralAccount(username, password, role) {
    const registeredUsers = getRegisteredUsers();

    if (registeredUsers === null) {
        return {
            error: "ไม่สามารถอ่านข้อมูลผู้ใช้งานได้ กรุณาตรวจสอบ LocalStorage",
            account: null
        };
    }

    const registeredAccount = registeredUsers.find(function (item) {
        const rawRole = getText(item.role || item.userType).toLowerCase();
        const accountRole = rawRole === "teacher" ? "user" : rawRole;

        return (
            getText(item.username).toLowerCase() === username.toLowerCase() &&
            getTechnicianPassword(item) === password &&
            accountRole === role
        );
    });

    const demoAccount = accounts.find(function (item) {
        return (
            item.username.toLowerCase() === username.toLowerCase() &&
            item.password === password &&
            item.role === role
        );
    });

    return {
        error: null,
        account: registeredAccount || demoAccount || null
    };
}

// =====================================
// สร้าง Session ของช่าง
// =====================================

function createTechnicianSession(technician) {
    const technicianId = getTechnicianId(technician);

    const displayName =
        technician.fullName ||
        technician.fullname ||
        technician.name ||
        technician.username;

    return {
        id: technicianId,
        userId: technicianId,
        technicianId,
        techId: technicianId,

        username: technician.username,

        fullname: displayName,
        fullName: displayName,
        name: displayName,

        phone: technician.phone || "",
        email: technician.email || "",
        department: technician.department || "",
        specialty: technician.specialty || "",

        image: technician.image || technician.profileImage || "",
        profileImage: technician.profileImage || technician.image || "",

        role: "technician",
        userType: "technician"
    };
}

// =====================================
// สร้าง Session ของผู้ใช้งานทั่วไป
// =====================================

function createGeneralSession(account) {
    const displayName =
        account.fullname ||
        account.fullName ||
        account.name ||
        account.username;

    return {
        ...account,

        id: account.id || account.userId || null,
        userId: account.userId || account.id || null,

        username: account.username,

        fullname: displayName,
        fullName: displayName,

        role: String(account.role || account.userType || "").toLowerCase() === "teacher"
            ? "user"
            : String(account.role || account.userType || "").toLowerCase(),
        userType: account.userType || account.role
    };
}

// =====================================
// บันทึก Session
// =====================================

function saveSession(account) {
    try {
        const safeAccount = { ...account };

        delete safeAccount.password;
        delete safeAccount.pass;

        localStorage.setItem(
            SESSION_KEY,
            JSON.stringify(safeAccount)
        );

        return true;

    } catch (error) {
        console.error("บันทึก Session ไม่สำเร็จ:", error);
        return false;
    }
}

// =====================================
// ระบบเข้าสู่ระบบ
// =====================================

const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const usernameInput = document.getElementById("username");
        const passwordInput = document.getElementById("password");
        const roleInput = document.getElementById("role");

        if (!usernameInput || !passwordInput || !roleInput) {
            showMessage("ไม่พบช่องกรอกข้อมูลเข้าสู่ระบบ");
            return;
        }

        const username = usernameInput.value.trim();
        const password = passwordInput.value;
        const role = roleInput.value.trim().toLowerCase();

        showMessage("");

        if (!username || !password || !role) {
            showMessage("กรุณากรอกข้อมูลให้ครบถ้วน");
            return;
        }

        let account = null;

        // =====================================
        // LOGIN TECHNICIAN
        // =====================================

        if (role === "technician" || role === "tech") {
            const result = findTechnician(username, password);

            if (result.error) {
                showMessage(result.error);
                return;
            }

            const technician = result.technician;

            if (!technician) {
                showMessage("ชื่อผู้ใช้หรือรหัสผ่านช่างไม่ถูกต้อง");
                return;
            }

            if (!isTechnicianActive(technician)) {
                showMessage(
                    "บัญชีช่างนี้ไม่พร้อมปฏิบัติงาน กรุณาติดต่อผู้ดูแลระบบ"
                );
                return;
            }

            account = createTechnicianSession(technician);

        } else {

            // =====================================
            // ADMIN / STAFF / USER / STUDENT
            // =====================================

            const result = findGeneralAccount(
                username,
                password,
                role
            );

            if (result.error) {
                showMessage(result.error);
                return;
            }

            if (!result.account) {
                showMessage("ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง");
                return;
            }

            account = createGeneralSession(result.account);
        }

        // =====================================
        // ตรวจสอบหน้าปลายทาง
        // =====================================

        const destination = dashboards[account.role];

        if (!destination) {
            showMessage("ไม่พบหน้าสำหรับผู้ใช้งานประเภทนี้");
            return;
        }

        // =====================================
        // บันทึก Session กลาง
        // =====================================

        if (!saveSession(account)) {
            showMessage("ไม่สามารถบันทึกข้อมูลเข้าสู่ระบบได้");
            return;
        }

        // =====================================
        // LOGIN SUCCESS
        // =====================================

        showMessage("เข้าสู่ระบบสำเร็จ!", "#159b70");

        alert("ยินดีต้อนรับเข้าสู่ระบบ");

        window.location.href = destination;
    });
}

// =====================================
// ลืมรหัสผ่าน
// =====================================

const forgotPassword = document.getElementById("forgotPassword");

if (forgotPassword) {
    forgotPassword.addEventListener("click", function (event) {
        event.preventDefault();

        alert("กรุณาติดต่อผู้ดูแลระบบเพื่อรีเซ็ตรหัสผ่าน");
    });
}
