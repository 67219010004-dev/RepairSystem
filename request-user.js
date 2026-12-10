
/* =====================================================
   RepairSystem - REQUEST USER
   ระบบแจ้งซ่อมสำหรับลูกค้า

   Shared Storage:
   - repairRequests
   - repairUser
   - selectedRepairId

   เชื่อมต่อกับ:
   - Staff
   - Technician
   - Tracking User
   - History User
===================================================== */

document.addEventListener("DOMContentLoaded", () => {

    // =================================================
    // CONFIG
    // =================================================

    const REQUEST_KEY = "repairRequests";
    const SESSION_KEY = "repairUser";
    const SELECTED_KEY = "selectedRepairId";

    const $ = id => document.getElementById(id);

    let imageData = "";
    let isSubmitting = false;

    const form = $("repairForm");

    if (!form) {
        console.error("[RepairSystem] ไม่พบ repairForm");
        return;
    }

    // =================================================
    // STORAGE HELPERS
    // =================================================

    function readArray(key) {
        try {
            const raw = localStorage.getItem(key);

            if (!raw) return [];

            const data = JSON.parse(raw);

            if (!Array.isArray(data)) {
                throw new Error(`${key} ไม่ใช่ Array`);
            }

            return data;

        } catch (error) {
            console.error(`[RepairSystem] อ่าน ${key} ไม่สำเร็จ`, error);
            return null;
        }
    }

    function saveArray(key, data) {
        localStorage.setItem(key, JSON.stringify(data));
    }

    function clean(value) {
        if (value === null || value === undefined) return "";

        return String(value).trim();
    }

    function fieldValue(id) {
        return clean($(id)?.value);
    }

    function getNow() {
        return new Date().toISOString();
    }

    // =================================================
    // SESSION
    // =================================================

    function getSession() {
        try {
            return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
        } catch (error) {
            console.error("[RepairSystem] Session ไม่ถูกต้อง", error);
            return null;
        }
    }

    const user = getSession();

    if (!user) {
        alert("กรุณาเข้าสู่ระบบก่อนแจ้งซ่อม");
        location.href = "login.html";
        return;
    }

    const displayName =
        clean(user.fullname) ||
        clean(user.fullName) ||
        clean(user.displayName) ||
        clean(user.name) ||
        clean(user.username) ||
        "ผู้ใช้งาน";

    const username = clean(user.username);
    const email = clean(user.email);

    const userId = clean(
        user.userId ||
        user.id ||
        user.accountId
    );

    const phone = clean(
        user.phone ||
        user.tel
    );

    // =================================================
    // REPORTER ROLE
    // =================================================

    function getReporterRole() {
        const value = clean(
            user.userType ||
            user.reporterType ||
            user.role
        ).toLowerCase();

        if (
            value === "student" ||
            value.includes("นักเรียน") ||
            value.includes("นักศึกษา")
        ) {
            return "student";
        }

        if (
            value === "teacher" ||
            value.includes("ครู") ||
            value.includes("อาจารย์")
        ) {
            return "teacher";
        }

        if (
            value === "staff" ||
            value.includes("เจ้าหน้าที่")
        ) {
            return "staff";
        }

        if (value === "admin") {
            return "admin";
        }

        return "user";
    }

    const reporterRole = getReporterRole();

    const displayType = {
        student: "นักเรียน / นักศึกษา",
        teacher: "ครู / บุคลากร",
        staff: "เจ้าหน้าที่",
        admin: "ผู้ดูแลระบบ",
        user: "ผู้ใช้งาน"
    }[reporterRole];

    // =================================================
    // INITIAL DISPLAY
    // =================================================

    if ($("headerName")) {
        $("headerName").textContent = displayName;
    }

    if ($("reporterName")) {
        $("reporterName").value = displayName;
    }

    if ($("reporterUsername")) {
        $("reporterUsername").value = username;
    }

    if ($("reporterEmail")) {
        $("reporterEmail").value = email;
    }

    if ($("reporterPhone")) {
        $("reporterPhone").value = phone;
    }

    if ($("currentDate")) {
        $("currentDate").textContent =
            new Date().toLocaleDateString("th-TH", {
                day: "numeric",
                month: "short",
                year: "numeric"
            });
    }

    // =================================================
    // SIDEBAR
    // =================================================

    const sidebar = $("sidebar");
    const overlay = $("sidebarOverlay");

    if ($("menuToggle") && sidebar && overlay) {
        $("menuToggle").addEventListener("click", () => {
            sidebar.classList.toggle("open");
            overlay.classList.toggle("show");
        });

        overlay.addEventListener("click", closeSidebar);

        document.querySelectorAll(".nav-link").forEach(link => {
            link.addEventListener("click", closeSidebar);
        });
    }

    function closeSidebar() {
        sidebar?.classList.remove("open");
        overlay?.classList.remove("show");
    }

    // =================================================
    // LOGOUT
    // =================================================

    $("logoutBtn")?.addEventListener("click", () => {
        if (confirm("คุณต้องการออกจากระบบใช่หรือไม่?")) {
            localStorage.removeItem(SESSION_KEY);
            location.href = "login.html";
        }
    });

    // =================================================
    // IMAGE PREVIEW
    // =================================================

    const imageInput = $("problemImage");
    const imagePreview = $("imagePreview");

    if (imageInput) {
        imageInput.addEventListener("change", event => {

            const file = event.target.files?.[0];

            if (imagePreview) {
                imagePreview.innerHTML = "";
            }

            imageData = "";

            if (!file) return;

            if (!["image/jpeg", "image/png"].includes(file.type)) {
                alert("กรุณาเลือกไฟล์ JPG หรือ PNG เท่านั้น");
                imageInput.value = "";
                return;
            }

            if (file.size > 2 * 1024 * 1024) {
                alert("รูปภาพต้องมีขนาดไม่เกิน 2 MB");
                imageInput.value = "";
                return;
            }

            const reader = new FileReader();

            reader.onload = event => {
                imageData = event.target.result;

                if (imagePreview) {
                    const img = document.createElement("img");

                    img.src = imageData;
                    img.alt = "ภาพประกอบปัญหา";

                    imagePreview.appendChild(img);
                }
            };

            reader.onerror = () => {
                alert("ไม่สามารถอ่านไฟล์รูปภาพได้");
                imageInput.value = "";
                imageData = "";
            };

            reader.readAsDataURL(file);
        });
    }

    // =================================================
    // RESET FORM
    // =================================================

    form.addEventListener("reset", () => {
        setTimeout(() => {
            imageData = "";

            if (imagePreview) {
                imagePreview.innerHTML = "";
            }

            if (imageInput) {
                imageInput.value = "";
            }
        }, 0);
    });

    // =================================================
    // GENERATE UNIQUE REPAIR CODE
    // =================================================

    function generateRepairCode(requests) {

        const now = new Date();

        const thaiYear = now.getFullYear() + 543;
        const yearShort = String(thaiYear).slice(-2);

        const prefix = `RP${yearShort}`;

        let maxNumber = 0;

        requests.forEach(request => {

            const code = clean(
                request.repairCode ||
                request.repairId ||
                request.jobNumber
            );

            const match = code.match(/^RP(\d{2})(\d{4,})$/);

            if (match && match[1] === yearShort) {
                maxNumber = Math.max(
                    maxNumber,
                    Number(match[2])
                );
            }
        });

        return `${prefix}${String(maxNumber + 1).padStart(4, "0")}`;
    }

    // =================================================
    // GENERATE ACTUAL REQUEST ID
    // =================================================

    function generateRequestId(requests) {

        let id;

        do {
            id = `REQ-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
        } while (
            requests.some(request => clean(request.id) === id)
        );

        return id;
    }

    // =================================================
    // CREATE INITIAL STATUS HISTORY
    // =================================================

    function createInitialHistory(now) {
        return [{
            status: "รอดำเนินการ",
            previousStatus: "",
            note: "ผู้ใช้งานส่งคำขอแจ้งซ่อม",
            updatedBy: displayName,
            updatedByName: displayName,
            updatedByRole: reporterRole,
            updatedAt: now
        }];
    }

    // =================================================
    // FORM VALIDATION
    // =================================================

    function validateForm() {

        const phoneValue = fieldValue("reporterPhone");

        if (!/^0\d{9}$/.test(phoneValue)) {
            alert("กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง 10 หลัก");
            $("reporterPhone")?.focus();
            return false;
        }

        if (!fieldValue("deviceType")) {
            alert("กรุณาเลือกประเภทอุปกรณ์");
            $("deviceType")?.focus();
            return false;
        }

        if (!fieldValue("problemTitle")) {
            alert("กรุณากรอกหัวข้อปัญหา");
            $("problemTitle")?.focus();
            return false;
        }

        if (!fieldValue("problemDetail")) {
            alert("กรุณากรอกรายละเอียดปัญหา");
            $("problemDetail")?.focus();
            return false;
        }

        if (!fieldValue("location")) {
            alert("กรุณากรอกสถานที่ตั้งอุปกรณ์");
            $("location")?.focus();
            return false;
        }

        return true;
    }

    // =================================================
    // SUBMIT REPAIR REQUEST
    // =================================================

    form.addEventListener("submit", event => {

        event.preventDefault();

        if (isSubmitting) return;

        if (!validateForm()) return;

        const requests = readArray(REQUEST_KEY);

        if (requests === null) {
            alert(
                "ไม่สามารถอ่านข้อมูลแจ้งซ่อมเดิมได้ เพื่อป้องกันข้อมูลสูญหาย ระบบจะไม่บันทึกทับข้อมูลเดิม"
            );
            return;
        }

        const now = getNow();

        const actualId = generateRequestId(requests);
        const repairCode = generateRepairCode(requests);

        const selectedPriority =
            document.querySelector('input[name="priority"]:checked');

        const priority = selectedPriority
            ? clean(selectedPriority.value)
            : "ปกติ";

        const deviceType = fieldValue("deviceType");
        const deviceName = fieldValue("deviceName");

        const problemTitle = fieldValue("problemTitle");
        const problemDetail = fieldValue("problemDetail");

        const reporterPhone = fieldValue("reporterPhone");

        // =================================================
        // REPAIR DATA
        // =================================================

        const repair = {

            // Primary ID
            id: actualId,

            // Display IDs
            repairId: repairCode,
            repairCode: repairCode,

            // Reporter
            userId: userId,
            username: username,
            email: email,

            reporterName: displayName,
            reporter: displayName,

            reporterRole: reporterRole,
            reporterType: reporterRole,
            userType: reporterRole,

            displayType: displayType,

            phone: reporterPhone,
            reporterPhone: reporterPhone,

            studentId: clean(user.studentId),
            department: clean(user.department),
            studentClass: clean(
                user.studentClass ||
                user.class
            ),

            // Device
            deviceType: deviceType,
            deviceName: deviceName,
            device: deviceName || deviceType,

            assetNumber: fieldValue("assetNumber"),
            location: fieldValue("location"),

            // Problem
            problemTitle: problemTitle,
            problem: problemTitle,
            problemDetail: problemDetail,

            priority: priority,
            image: imageData,

            // Assignment
            technicianId: "",
            technicianName: "",
            technicianUsername: "",

            assignedTechnicianId: "",
            assignedTechnicianName: "",
            assignedTechnicianUsername: "",

            assignedToId: "",
            assignedToName: "",
            assignedToUsername: "",

            techId: "",
            techName: "",
            techUsername: "",

            technician: "",
            assignedTo: "",

            // Status
            status: "รอดำเนินการ",
            repairStatus: "รอดำเนินการ",
            currentStatus: "รอดำเนินการ",
            workStatus: "รอดำเนินการ",

            statusNote: "ผู้ใช้งานส่งคำขอแจ้งซ่อม",
            latestNote: "ผู้ใช้งานส่งคำขอแจ้งซ่อม",

            statusHistory: createInitialHistory(now),

            // Assignment history
            assignmentHistory: [],

            // Parts
            partsUsed: [],
            partsHistory: [],

            // Dates
            createdAt: now,
            date: now,
            updatedAt: now
        };

        // =================================================
        // SAVE TO SHARED STORAGE
        // =================================================

        isSubmitting = true;

        const submitButton = form.querySelector(
            'button[type="submit"], input[type="submit"]'
        );

        const originalButtonText = submitButton
            ? submitButton.textContent
            : "";

        if (submitButton) {
            submitButton.disabled = true;
        }

        try {

            // เพิ่มรายการใหม่โดยเก็บรายการเดิมทั้งหมด
            const updatedRequests = [...requests, repair];

            saveArray(REQUEST_KEY, updatedRequests);

            // บันทึกรายการที่เพิ่งแจ้ง
            localStorage.setItem(SELECTED_KEY, actualId);

            alert(
                `ส่งคำขอแจ้งซ่อมเรียบร้อยแล้ว\nเลขที่งาน: ${repairCode}`
            );

            location.href = "tracking-user.html";

        } catch (error) {

            console.error("[RepairSystem] บันทึกคำขอไม่สำเร็จ", error);

            alert(
                "ไม่สามารถบันทึกข้อมูลได้ อาจมีพื้นที่ LocalStorage ไม่เพียงพอ กรุณาลองส่งใหม่โดยไม่แนบรูปภาพ"
            );

            isSubmitting = false;

            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = originalButtonText;
            }
        }
    });

    console.log("[RepairSystem] Request User พร้อมใช้งาน");
});
