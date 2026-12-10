
/* =============================================
   RepairSystem - PROFILE TECHNICIAN
   ใช้ข้อมูลกลาง repairTechnicians / repairRequests
   ============================================= */

const SESSION_KEY = "repairUser";
const TECHNICIAN_KEY = "repairTechnicians";
const REQUEST_KEY = "repairRequests";

let currentUser = null;
let currentTechnician = null;

document.addEventListener("DOMContentLoaded", initializeProfile);


// =============================================
// INITIALIZE
// =============================================

function initializeProfile() {
    currentUser = readStorage(SESSION_KEY, null);

    if (!currentUser) {
        alert("กรุณาเข้าสู่ระบบก่อน");
        window.location.href = "login.html";
        return;
    }

    const role = String(currentUser.role || "").toLowerCase();

    if (!["technician", "tech"].includes(role)) {
        alert("คุณไม่มีสิทธิ์เข้าถึงหน้านี้");
        window.location.href = "login.html";
        return;
    }

    currentTechnician = findCurrentTechnician();

    if (!currentTechnician) {
        alert("ไม่พบข้อมูลบัญชีช่าง กรุณาติดต่อผู้ดูแลระบบ");
        window.location.href = "login.html";
        return;
    }

    renderProfile();
    updateCurrentDate();
    loadSidebarJobCount();

    setupSidebar();
    setupEvents();
}


// =============================================
// STORAGE
// =============================================

function readStorage(key, fallback = []) {
    const raw = localStorage.getItem(key);

    if (raw === null) return fallback;

    try {
        return JSON.parse(raw);
    } catch (error) {
        console.error("Storage error:", key, error);
        return null;
    }
}

function saveStorage(key, data) {
    try {
        localStorage.setItem(key, JSON.stringify(data));
        return true;
    } catch (error) {
        console.error("Save storage error:", key, error);
        alert("ไม่สามารถบันทึกข้อมูลได้ กรุณาตรวจสอบพื้นที่จัดเก็บข้อมูล");
        return false;
    }
}


// =============================================
// VALUE HELPERS
// =============================================

function getFirstValue(values) {
    const value = values.find(item =>
        item !== undefined &&
        item !== null &&
        String(item).trim() !== ""
    );

    return value !== undefined ? String(value).trim() : "";
}

function getUsername(user) {
    return getFirstValue([
        user?.username,
        user?.userName
    ]);
}

function getTechnicianId(tech) {
    return getFirstValue([
        tech?.technicianId,
        tech?.id,
        tech?.userId,
        tech?.accountId
    ]);
}

function getSessionId() {
    return getFirstValue([
        currentUser?.technicianId,
        currentUser?.id,
        currentUser?.userId,
        currentUser?.accountId
    ]);
}


// =============================================
// FIND CURRENT TECHNICIAN
// ใช้ ID เป็นหลัก
// =============================================

function findCurrentTechnician() {
    const technicians = readStorage(TECHNICIAN_KEY, []);
    return window.FixItResolveTechnician(currentUser, technicians);
}


// =============================================
// FIND TECHNICIAN INDEX
// =============================================

function findTechnicianIndex(technicians) {
    const myId = getTechnicianId(currentTechnician);
    const myUsername = getUsername(currentTechnician).toLowerCase();

    if (myId) {
        const index = technicians.findIndex(tech =>
            getTechnicianId(tech) === myId
        );

        if (index !== -1) return index;
    }

    if (myUsername) {
        return technicians.findIndex(tech =>
            getUsername(tech).toLowerCase() === myUsername
        );
    }

    return -1;
}


// =============================================
// PROFILE DATA
// =============================================

function getProfileData() {
    const tech = currentTechnician;
    const user = currentUser;

    return {
        name:
            tech.fullName ||
            tech.fullname ||
            tech.technicianName ||
            tech.name ||
            user.fullName ||
            user.fullname ||
            user.technicianName ||
            user.name ||
            user.username ||
            "ช่างเทคนิค",

        username:
            tech.username ||
            user.username ||
            "-",

        id:
            tech.technicianId ||
            tech.employeeId ||
            tech.id ||
            tech.userId ||
            user.technicianId ||
            user.employeeId ||
            user.id ||
            "-",

        phone:
            tech.phone ||
            tech.tel ||
            user.phone ||
            user.tel ||
            "-",

        email:
            tech.email ||
            user.email ||
            "-",

        department:
            tech.department ||
            user.department ||
            "แผนกเทคโนโลยีสารสนเทศ",

        image:
            tech.image ||
            tech.profileImage ||
            user.image ||
            user.profileImage ||
            ""
    };
}


// =============================================
// RENDER PROFILE
// =============================================

function renderProfile() {
    const data = getProfileData();

    setText("staffName", data.name);
    setText("profileName", data.name);
    setText("profileUsername", "@" + data.username);

    setText("profileId", data.id);
    setText("profileDepartment", data.department);

    setText("infoName", data.name);
    setText("infoUsername", data.username);
    setText("infoPhone", data.phone);
    setText("infoEmail", data.email);
    setText("infoDepartment", data.department);

    renderAvatar("userAvatar", data.image, data.name);
    renderAvatar("largeAvatar", data.image, data.name);
}


// =============================================
// AVATAR
// =============================================

function renderAvatar(id, image, name) {
    const element = document.getElementById(id);

    if (!element) return;

    element.innerHTML = "";

    if (image) {
        const img = document.createElement("img");

        img.src = image;
        img.alt = "Profile";
        img.style.width = "100%";
        img.style.height = "100%";
        img.style.objectFit = "cover";

        img.onerror = () => {
            element.textContent = getInitial(name);
        };

        element.appendChild(img);
    } else {
        element.textContent = getInitial(name);
    }
}

function getInitial(name) {
    const value = String(name || "").trim();

    return value ? value.charAt(0).toUpperCase() : "T";
}


// =============================================
// SIDEBAR JOB COUNT
// =============================================

function loadSidebarJobCount() {
    const requests = readStorage(REQUEST_KEY, []);

    if (!Array.isArray(requests)) {
        console.error("ข้อมูล repairRequests ไม่ถูกต้อง");
        return;
    }

    const myJobs = requests.filter(isMyJob);

    const activeJobs = myJobs.filter(job =>
        !isFinishedStatus(getRepairStatus(job))
    );

    setText("sidebarJobCount", activeJobs.length);
}


// =============================================
// CHECK JOB OWNER
// =============================================

function isMyJob(job) {
    if (!job || typeof job !== "object") return false;

    const myId = getTechnicianId(currentTechnician);
    const myUsername = getUsername(currentTechnician).toLowerCase();

    const idFields = [
        "technicianId",
        "assignedTechnicianId",
        "techId",
        "assignedToId"
    ];

    const usernameFields = [
        "technicianUsername",
        "assignedTechnicianUsername",
        "techUsername",
        "assignedToUsername"
    ];

    const jobIds = idFields
        .map(field => getFirstValue([job[field]]))
        .filter(Boolean);

    const jobUsernames = usernameFields
        .map(field => getFirstValue([job[field]]).toLowerCase())
        .filter(Boolean);

    // ถ้างานมี ID ให้ตรวจสอบ ID เท่านั้น
    if (jobIds.length > 0) {
        return Boolean(myId && jobIds.includes(myId));
    }

    // งานเก่าที่ไม่มี ID จึงใช้ Username
    if (jobUsernames.length > 0) {
        return Boolean(
            myUsername && jobUsernames.includes(myUsername)
        );
    }

    return false;
}


// =============================================
// REPAIR STATUS
// =============================================

function getRepairStatus(job) {
    return (
        job.status ||
        job.repairStatus ||
        job.currentStatus ||
        job.workStatus ||
        job.statusName ||
        "รอดำเนินการ"
    );
}

function normalizeStatus(status) {
    const value = String(status || "").trim();

    const aliases = {
        "completed": "ซ่อมเสร็จ",
        "complete": "ซ่อมเสร็จ",
        "finished": "ซ่อมเสร็จ",
        "done": "ซ่อมเสร็จ",
        "delivered": "ส่งมอบแล้ว",
        "paid": "ชำระเงินแล้ว",
        "rejected": "ไม่รับซ่อม",
        "cancelled": "ยกเลิก"
    };

    return aliases[value.toLowerCase()] || value;
}

function isFinishedStatus(status) {
    return [
        "ซ่อมเสร็จ",
        "ชำระเงินแล้ว",
        "ส่งมอบแล้ว",
        "ไม่รับซ่อม",
        "ยกเลิก",
        "เสร็จสิ้น",
        "เสร็จสิ้นแล้ว"
    ].includes(normalizeStatus(status));
}


// =============================================
// OPEN EDIT PROFILE
// =============================================

function openProfileModal() {
    const data = getProfileData();

    setValue(
        "editName",
        data.name === "ช่างเทคนิค" ? "" : data.name
    );

    setValue("editPhone", data.phone === "-" ? "" : data.phone);
    setValue("editEmail", data.email === "-" ? "" : data.email);
    setValue("editDepartment", data.department);

    openModal("profileModal");
}


// =============================================
// SAVE PROFILE
// =============================================

function saveProfile(event) {
    event.preventDefault();

    const name = getValue("editName").trim();
    const phone = getValue("editPhone").trim();
    const email = getValue("editEmail").trim();
    const department = getValue("editDepartment").trim();

    if (!name) {
        alert("กรุณากรอกชื่อ-นามสกุล");
        return;
    }

    if (phone && !/^[0-9]{9,10}$/.test(phone)) {
        alert("กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง");
        return;
    }

    if (
        email &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
        alert("กรุณากรอกอีเมลให้ถูกต้อง");
        return;
    }

    const technicians = readStorage(TECHNICIAN_KEY, []);

    if (!Array.isArray(technicians)) {
        alert("ไม่สามารถอ่านข้อมูลช่างได้ กรุณาตรวจสอบ LocalStorage");
        return;
    }

    const index = findTechnicianIndex(technicians);

    if (index === -1) {
        alert("ไม่พบข้อมูลบัญชีช่างในระบบ");
        return;
    }

    const oldTechnician = technicians[index];

    technicians[index] = {
        ...oldTechnician,
        fullName: name,
        fullname: name,
        name: name,
        phone,
        email,
        department
    };

    if (!saveStorage(TECHNICIAN_KEY, technicians)) return;

    currentTechnician = technicians[index];

    // อัปเดต Session โดยไม่เก็บรหัสผ่านลง Session
    currentUser = {
        ...currentUser,
        fullname: name,
        fullName: name,
        name,
        phone,
        email,
        department
    };

    if (!saveStorage(SESSION_KEY, currentUser)) {
        alert("บันทึกข้อมูลช่างแล้ว แต่ไม่สามารถอัปเดต Session ได้");
        return;
    }

    renderProfile();
    closeModal("profileModal");

    alert("บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว");
}


// =============================================
// CHANGE PASSWORD
// =============================================

function changePassword(event) {
    event.preventDefault();

    const oldPassword = getValue("oldPassword");
    const newPassword = getValue("newPassword");
    const confirmPassword = getValue("confirmPassword");

    const storedPassword =
        currentTechnician.password ??
        currentTechnician.pass;

    if (
        storedPassword === undefined ||
        storedPassword === null ||
        String(storedPassword) === ""
    ) {
        alert("ไม่พบข้อมูลรหัสผ่าน กรุณาติดต่อผู้ดูแลระบบ");
        return;
    }

    if (String(storedPassword) !== oldPassword) {
        alert("รหัสผ่านเดิมไม่ถูกต้อง");
        return;
    }

    if (newPassword.length < 6) {
        alert("รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร");
        return;
    }

    if (newPassword !== confirmPassword) {
        alert("รหัสผ่านใหม่ไม่ตรงกัน");
        return;
    }

    if (newPassword === oldPassword) {
        alert("กรุณาใช้รหัสผ่านใหม่ที่แตกต่างจากรหัสผ่านเดิม");
        return;
    }

    const technicians = readStorage(TECHNICIAN_KEY, []);

    if (!Array.isArray(technicians)) {
        alert("ไม่สามารถอ่านข้อมูลช่างได้ กรุณาตรวจสอบ LocalStorage");
        return;
    }

    const index = findTechnicianIndex(technicians);

    if (index === -1) {
        alert("ไม่พบข้อมูลบัญชีช่าง");
        return;
    }

    // บันทึกทั้ง password และ pass เพื่อรองรับข้อมูลเก่า
    technicians[index] = {
        ...technicians[index],
        password: newPassword,
        pass: newPassword
    };

    if (!saveStorage(TECHNICIAN_KEY, technicians)) return;

    currentTechnician = technicians[index];

    document.getElementById("passwordForm")?.reset();

    closeModal("passwordModal");

    alert("เปลี่ยนรหัสผ่านเรียบร้อยแล้ว กรุณาใช้รหัสผ่านใหม่ในการเข้าสู่ระบบครั้งถัดไป");
}


// =============================================
// MODAL
// =============================================

function openModal(id) {
    document.getElementById(id)?.classList.add("show");
}

function closeModal(id) {
    document.getElementById(id)?.classList.remove("show");
}


// =============================================
// SIDEBAR RESPONSIVE
// =============================================

function setupSidebar() {
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("sidebarOverlay");
    const toggle = document.getElementById("menuToggle");

    toggle?.addEventListener("click", () => {
        sidebar?.classList.toggle("open");
        overlay?.classList.toggle("show");
    });

    overlay?.addEventListener("click", () => {
        sidebar?.classList.remove("open");
        overlay?.classList.remove("show");
    });
}


// =============================================
// EVENTS
// =============================================

function setupEvents() {
    document.getElementById("editProfileBtn")
        ?.addEventListener("click", openProfileModal);

    document.getElementById("editInfoBtn")
        ?.addEventListener("click", openProfileModal);

    document.getElementById("changePasswordBtn")
        ?.addEventListener("click", () => {
            document.getElementById("passwordForm")?.reset();
            openModal("passwordModal");
        });

    document.getElementById("profileForm")
        ?.addEventListener("submit", saveProfile);

    document.getElementById("passwordForm")
        ?.addEventListener("submit", changePassword);

    document.querySelectorAll("[data-close]").forEach(button => {
        button.addEventListener("click", () => {
            closeModal(button.dataset.close);
        });
    });

    document.querySelectorAll(".profile-modal").forEach(modal => {
        modal.addEventListener("click", event => {
            if (event.target === modal) {
                modal.classList.remove("show");
            }
        });
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            document.querySelectorAll(".profile-modal.show").forEach(modal => {
                modal.classList.remove("show");
            });
        }
    });

    document.getElementById("logoutBtn")
        ?.addEventListener("click", event => {
            event.preventDefault();

            if (confirm("คุณต้องการออกจากระบบใช่หรือไม่?")) {
                localStorage.removeItem(SESSION_KEY);
                window.location.href = "login.html";
            }
        });
}


// =============================================
// DATE
// =============================================

function updateCurrentDate() {
    const date = new Date().toLocaleDateString("th-TH", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });

    setText("currentDate", date);
    setText("welcomeDate", date);
}


// =============================================
// GENERAL HELPERS
// =============================================

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value ?? "-";
    }
}

function getValue(id) {
    return document.getElementById(id)?.value || "";
}

function setValue(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.value = value ?? "";
    }
}


// =============================================
// STORAGE SYNC
// =============================================

window.addEventListener("storage", event => {
    if (event.key === TECHNICIAN_KEY) {
        const updatedTechnician = findCurrentTechnician();

        if (updatedTechnician) {
            currentTechnician = updatedTechnician;
            renderProfile();
            loadSidebarJobCount();
        }
    }

    if (event.key === REQUEST_KEY) {
        loadSidebarJobCount();
    }
});

window.addEventListener("focus", () => {
    const updatedTechnician = findCurrentTechnician();

    if (updatedTechnician) {
        currentTechnician = updatedTechnician;
        renderProfile();
    }

    loadSidebarJobCount();
});
