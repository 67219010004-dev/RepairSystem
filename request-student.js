
/* =====================================================
   REQUEST STUDENT.JS
   ระบบแจ้งซ่อมสำหรับนักเรียน / นักศึกษา
   RepairSystem - CHONBURI TECHNICAL COLLEGE

   ข้อมูลกลาง:
   - repairUser
   - repairRequests
   - selectedRepairId

   เชื่อมต่อ:
   Student -> Staff -> Technician -> Admin
===================================================== */

document.addEventListener("DOMContentLoaded", () => {

    // =====================================
    // CONFIG
    // =====================================

    const REPAIR_KEY = "repairRequests";
    const SESSION_KEY = "repairUser";

    const $ = id => document.getElementById(id);

    // =====================================
    // อ่านข้อมูล LocalStorage
    // =====================================

    function readStorage(key, fallback = []) {
        try {
            const data = JSON.parse(
                localStorage.getItem(key) || JSON.stringify(fallback)
            );

            return data;
        } catch (error) {
            console.error("อ่านข้อมูลไม่สำเร็จ:", key, error);
            return fallback;
        }
    }

    function saveStorage(key, data) {
        localStorage.setItem(key, JSON.stringify(data));
    }

    // =====================================
    // ตรวจสอบ Session ผู้ใช้งาน
    // =====================================

    let user = readStorage(SESSION_KEY, null);

    if (!user || typeof user !== "object") {
        alert("กรุณาเข้าสู่ระบบก่อนแจ้งซ่อม");
        location.href = "login.html";
        return;
    }

    if (user.role !== "student" && user.userType !== "student") {
        alert("หน้านี้สำหรับนักเรียน / นักศึกษาเท่านั้น");
        location.href = "login.html";
        return;
    }

    // =====================================
    // ข้อมูลผู้แจ้งจากบัญชีที่เข้าสู่ระบบ
    // =====================================

    const reporterUserId = String(
        user.userId || user.id || ""
    );

    const reporterUsername = String(
        user.username || ""
    );

    const displayName =
        user.fullname ||
        user.fullName ||
        user.name ||
        user.username ||
        "";

    const studentId =
        user.studentId ||
        user.studentCode ||
        user.studentID ||
        user.code ||
        "";

    const initialDepartment =
        user.department ||
        user.departmentName ||
        user.major ||
        "";

    const initialClass =
        user.studentClass ||
        user.classLevel ||
        user.educationLevel ||
        user.level ||
        "";

    const initialEmail = user.email || "";
    const initialPhone = user.phone || user.tel || "";

    // =====================================
    // แสดงข้อมูลผู้ใช้งาน
    // =====================================

    if ($("headerName")) {
        $("headerName").textContent = "นักเรียน / นักศึกษา";
    }

    function setValue(id, value) {
        const element = $(id);
        if (element) element.value = value || "";
    }

    setValue("reporterName", displayName);
    setValue("reporterUsername", reporterUsername);
    setValue("studentId", studentId);
    setValue("studentClass", initialClass);
    setValue("reporterEmail", initialEmail);
    setValue("reporterPhone", initialPhone);

    // =====================================
    // เลือกแผนกจากข้อมูลบัญชี
    // =====================================

    const departmentSelect = $("department");

    function restoreDepartment() {
        if (!departmentSelect) return;

        const departmentExists = Array.from(
            departmentSelect.options
        ).some(option => option.value === initialDepartment);

        departmentSelect.value = departmentExists
            ? initialDepartment
            : "";
    }

    restoreDepartment();

    // =====================================
    // วันที่ปัจจุบัน
    // =====================================

    if ($("currentDate")) {
        $("currentDate").textContent =
            new Date().toLocaleDateString("th-TH", {
                day: "numeric",
                month: "short",
                year: "numeric"
            });
    }

    // =====================================
    // SIDEBAR
    // =====================================

    const sidebar = $("sidebar");
    const overlay = $("sidebarOverlay");
    const menuToggle = $("menuToggle");

    if (menuToggle && sidebar && overlay) {

        menuToggle.addEventListener("click", () => {
            sidebar.classList.toggle("open");
            overlay.classList.toggle("show");
        });

        function closeSidebar() {
            sidebar.classList.remove("open");
            overlay.classList.remove("show");
        }

        overlay.addEventListener("click", closeSidebar);

        document.querySelectorAll(".nav-link").forEach(link => {
            link.addEventListener("click", closeSidebar);
        });
    }

    // =====================================
    // ออกจากระบบ
    // =====================================

    const logoutBtn = $("logoutBtn");

    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {

            if (confirm("คุณต้องการออกจากระบบใช่หรือไม่?")) {
                localStorage.removeItem(SESSION_KEY);
                location.href = "login.html";
            }

        });
    }

    // =====================================
    // อ่านรายการแจ้งซ่อมกลาง
    // =====================================

    function getRepairRequests() {
        const data = readStorage(REPAIR_KEY, []);
        return Array.isArray(data) ? data : [];
    }

    // =====================================
    // สร้างเลขที่งานซ่อม
    // รูปแบบ RPYY0001
    // =====================================

    function generateRepairId(requests) {

        const date = new Date();
        const year = date.getFullYear() + 543;
        const yearShort = String(year).slice(-2);

        const prefix = `RP${yearShort}`;

        let maxNumber = 0;

        requests.forEach(request => {

            const ids = [
                request.id,
                request.repairId,
                request.repairCode,
                request.requestId,
                request.jobId,
                request.jobNumber,
                request.ticketNumber
            ];

            ids.forEach(id => {

                const value = String(id || "");

                if (value.startsWith(prefix)) {

                    const number = parseInt(
                        value.slice(prefix.length),
                        10
                    );

                    if (!isNaN(number)) {
                        maxNumber = Math.max(maxNumber, number);
                    }
                }

            });

        });

        return `${prefix}${String(maxNumber + 1).padStart(4, "0")}`;
    }

    // =====================================
    // รูปภาพประกอบ
    // =====================================

    let imageData = "";

    const problemImage = $("problemImage");
    const imagePreview = $("imagePreview");

    if (problemImage) {

        problemImage.addEventListener("change", event => {

            const file = event.target.files[0];

            if (imagePreview) {
                imagePreview.innerHTML = "";
            }

            imageData = "";

            if (!file) return;

            if (!["image/jpeg", "image/png"].includes(file.type)) {
                alert("กรุณาเลือกไฟล์ JPG หรือ PNG เท่านั้น");
                event.target.value = "";
                return;
            }

            if (file.size > 2 * 1024 * 1024) {
                alert("รูปภาพต้องมีขนาดไม่เกิน 2 MB");
                event.target.value = "";
                return;
            }

            const reader = new FileReader();

            reader.onload = e => {

                imageData = e.target.result;

                if (imagePreview) {

                    const img = document.createElement("img");

                    img.src = imageData;
                    img.alt = "ภาพประกอบปัญหา";

                    imagePreview.appendChild(img);
                }

            };

            reader.onerror = () => {

                alert("ไม่สามารถอ่านไฟล์รูปภาพได้");

                imageData = "";
                event.target.value = "";

            };

            reader.readAsDataURL(file);

        });

    }

    // =====================================
    // รีเซ็ตแบบฟอร์ม
    // =====================================

    const repairForm = $("repairForm");

    if (!repairForm) {
        console.error("ไม่พบ repairForm");
        return;
    }

    repairForm.addEventListener("reset", () => {

        setTimeout(() => {

            imageData = "";

            if (imagePreview) {
                imagePreview.innerHTML = "";
            }

            setValue("reporterName", displayName);
            setValue("reporterUsername", reporterUsername);
            setValue("studentId", studentId);
            setValue("studentClass", initialClass);
            setValue("reporterEmail", initialEmail);
            setValue("reporterPhone", initialPhone);

            restoreDepartment();

        }, 0);

    });

    // =====================================
    // ส่งคำขอแจ้งซ่อม
    // =====================================

    repairForm.addEventListener("submit", event => {

        event.preventDefault();

        // =====================================
        // อ่านข้อมูลจากฟอร์ม
        // =====================================

        const reporterName =
            $("reporterName")?.value.trim() || "";

        const currentStudentId =
            $("studentId")?.value.trim() || "";

        const department =
            $("department")?.value.trim() || "";

        const studentClass =
            $("studentClass")?.value.trim() || "";

        const email =
            $("reporterEmail")?.value.trim() || "";

        const phone =
            $("reporterPhone")?.value.trim() || "";

        const deviceType =
            $("deviceType")?.value.trim() || "";

        const deviceName =
            $("deviceName")?.value.trim() || "";

        const assetNumber =
            $("assetNumber")?.value.trim() || "";

        const repairLocation =
            $("location")?.value.trim() || "";

        const problemTitle =
            $("problemTitle")?.value.trim() || "";

        const problemDetail =
            $("problemDetail")?.value.trim() || "";

        // =====================================
        // ตรวจสอบข้อมูลผู้แจ้ง
        // =====================================

        if (!reporterName) {
            alert("กรุณากรอกชื่อ - นามสกุล");
            $("reporterName")?.focus();
            return;
        }

        if (!department) {
            alert("กรุณาเลือกแผนกวิชา");
            $("department")?.focus();
            return;
        }

        if (!studentClass) {
            alert("กรุณากรอกระดับชั้น / ห้อง");
            $("studentClass")?.focus();
            return;
        }

        if (!/^0\d{9}$/.test(phone)) {
            alert("กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง 10 หลัก");
            $("reporterPhone")?.focus();
            return;
        }

        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            alert("กรุณากรอกอีเมลให้ถูกต้อง");
            $("reporterEmail")?.focus();
            return;
        }

        // =====================================
        // ตรวจสอบข้อมูลอุปกรณ์
        // =====================================

        if (!deviceType || !deviceName || !repairLocation) {
            alert("กรุณากรอกข้อมูลอุปกรณ์และสถานที่ให้ครบถ้วน");
            return;
        }

        // =====================================
        // ตรวจสอบรายละเอียดปัญหา
        // =====================================

        if (!problemTitle || !problemDetail) {
            alert("กรุณากรอกหัวข้อปัญหาและรายละเอียดปัญหา");
            return;
        }

        // =====================================
        // ตรวจสอบระดับความเร่งด่วน
        // =====================================

        const priorityInput = document.querySelector(
            'input[name="priority"]:checked'
        );

        if (!priorityInput) {
            alert("กรุณาเลือกระดับความเร่งด่วน");
            return;
        }

        // =====================================
        // ตรวจสอบ Session อีกครั้ง
        // =====================================

        const currentUser = readStorage(SESSION_KEY, null);

        if (
            !currentUser ||
            currentUser.role !== "student" ||
            String(currentUser.username || "") !== reporterUsername
        ) {
            alert("Session หมดอายุ กรุณาเข้าสู่ระบบใหม่");
            localStorage.removeItem(SESSION_KEY);
            location.href = "login.html";
            return;
        }

        // =====================================
        // บันทึกคำขอแจ้งซ่อม
        // =====================================

        try {

            const requests = getRepairRequests();

            const repairId = generateRepairId(requests);
            const now = new Date().toISOString();

            // =====================================
            // ข้อมูลผู้แจ้ง
            // =====================================

            const repair = {

                // ---------------------------------
                // รหัสงาน
                // ---------------------------------

                id: repairId,
                repairId: repairId,
                repairCode: repairId,
                requestId: repairId,
                jobId: repairId,
                jobNumber: repairId,
                ticketNumber: repairId,

                // ---------------------------------
                // ข้อมูลบัญชีผู้แจ้ง
                // ---------------------------------

                userId: reporterUserId,
                reporterUserId: reporterUserId,

                username: reporterUsername,
                reporterUsername: reporterUsername,

                email: email,

                reporterName: reporterName,
                reporter: reporterName,

                reporterRole: "student",
                reporterType: "student",
                userType: "student",

                // ---------------------------------
                // ข้อมูลนักเรียน
                // ---------------------------------

                studentId: currentStudentId,
                department: department,
                departmentName: department,
                studentClass: studentClass,

                phone: phone,
                reporterPhone: phone,

                // ---------------------------------
                // ข้อมูลอุปกรณ์
                // ---------------------------------

                deviceType: deviceType,
                deviceName: deviceName,
                device: deviceName,

                assetNumber: assetNumber,
                location: repairLocation,
                repairLocation: repairLocation,

                // ---------------------------------
                // รายละเอียดปัญหา
                // ---------------------------------

                problemTitle: problemTitle,
                problem: problemTitle,
                problemDetail: problemDetail,

                priority: priorityInput.value,
                image: imageData,

                // ---------------------------------
                // ข้อมูลมอบหมายช่าง
                // เริ่มต้นยังไม่มีช่างรับผิดชอบ
                // ---------------------------------

                technician: "",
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

                assignedTo: "",

                assignedAt: "",
                assignedDate: "",
                assignedBy: "",

                // ---------------------------------
                // สถานะงาน
                // ---------------------------------

                status: "รอดำเนินการ",
                repairStatus: "รอดำเนินการ",
                currentStatus: "รอดำเนินการ",

                statusNote: "นักเรียนส่งคำขอแจ้งซ่อม",
                latestNote: "นักเรียนส่งคำขอแจ้งซ่อม",

                // ---------------------------------
                // ประวัติสถานะ
                // ---------------------------------

                statusHistory: [
                    {
                        status: "รอดำเนินการ",
                        previousStatus: "",

                        note: "นักเรียนส่งคำขอแจ้งซ่อม",

                        updatedBy: reporterName,
                        updatedById: reporterUserId,
                        updatedByUsername: reporterUsername,
                        updatedByRole: "student",

                        updatedAt: now
                    }
                ],

                // ---------------------------------
                // ประวัติการมอบหมายช่าง
                // ---------------------------------

                assignmentHistory: [],

                // ---------------------------------
                // ประวัติการเบิกอะไหล่
                // ---------------------------------

                partsUsed: [],
                partsHistory: [],

                // ---------------------------------
                // วันที่
                // ---------------------------------

                createdAt: now,
                date: now,

                updatedAt: now,
                lastUpdated: now

            };

            // =====================================
            // ป้องกันเลขที่งานซ้ำ
            // =====================================

            const duplicate = requests.some(item => {

                return [
                    item.id,
                    item.repairId,
                    item.repairCode,
                    item.requestId
                ].some(id => String(id || "") === repairId);

            });

            if (duplicate) {
                alert("เลขที่งานซ้ำ กรุณาลองส่งอีกครั้ง");
                return;
            }

            // =====================================
            // บันทึกข้อมูลกลาง repairRequests
            // =====================================

            requests.push(repair);

            saveStorage(REPAIR_KEY, requests);

            // =====================================
            // บันทึกงานที่เพิ่งสร้าง
            // =====================================

            localStorage.setItem(
                "selectedRepairId",
                repairId
            );

            localStorage.setItem(
                "selectedRepairJob",
                JSON.stringify(repair)
            );

            // =====================================
            // แจ้งผลสำเร็จ
            // =====================================

            alert(
                `ส่งคำขอแจ้งซ่อมเรียบร้อยแล้ว\nเลขที่งาน: ${repairId}`
            );

            // ไปหน้าติดตามงานของนักเรียน
            location.href = "tracking-student.html";

        } catch (error) {

            console.error(
                "บันทึกคำขอแจ้งซ่อมไม่สำเร็จ:",
                error
            );

            alert(
                "ไม่สามารถบันทึกข้อมูลได้ กรุณาลองใหม่อีกครั้ง หากแนบรูปภาพอยู่ให้ลองส่งโดยไม่แนบรูปภาพ"
            );

        }

    });

});
