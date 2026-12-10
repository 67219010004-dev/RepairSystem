
/* =====================================================
   RepairSystem - DATA MIGRATION
   Standardize LocalStorage for all system roles

   Shared storage:
   - repairRequests
   - repairTechnicians

   Rules:
   - Preserve existing data
   - Never clear LocalStorage
   - Never change passwords
   - Keep actual request ID separate from display code
   - Match technician by ID first
   - Safe to run repeatedly
   - Never overwrite data when storage is invalid
===================================================== */

document.addEventListener("DOMContentLoaded", () => {

    const KEYS = {
        requests: "repairRequests",
        technicians: "repairTechnicians"
    };

    // =================================================
    // COMMON HELPERS
    // =================================================

    function readStorage(key) {
        const raw = localStorage.getItem(key);

        if (raw === null) return [];

        try {
            return JSON.parse(raw);
        } catch (error) {
            console.error(
                `[RepairSystem] อ่าน ${key} ไม่สำเร็จ หยุด Migration`,
                error
            );
            return null;
        }
    }

    function saveStorage(key, data) {
        try {
            const newValue = JSON.stringify(data);
            const oldValue = localStorage.getItem(key);

            if (oldValue !== newValue) {
                localStorage.setItem(key, newValue);
            }

            return true;

        } catch (error) {
            console.error(
                `[RepairSystem] บันทึก ${key} ไม่สำเร็จ`,
                error
            );
            return false;
        }
    }

    function text(value) {
        if (value === null || value === undefined) return "";
        if (typeof value === "object") return "";
        return String(value).trim();
    }

    function firstValue(...values) {
        for (const value of values) {
            const result = text(value);
            if (result) return result;
        }
        return "";
    }

    function normalize(value) {
        return text(value).toLowerCase();
    }

    function getObjectName(value) {
        if (typeof value === "string") return value.trim();

        if (!value || typeof value !== "object") return "";

        return firstValue(
            value.fullname,
            value.fullName,
            value.technicianName,
            value.name,
            value.username
        );
    }

    function getObjectId(value) {
        if (!value || typeof value !== "object") return "";

        return firstValue(
            value.technicianId,
            value.assignedTechnicianId,
            value.techId,
            value.id,
            value.userId
        );
    }

    function getObjectUsername(value) {
        if (!value || typeof value !== "object") return "";

        return firstValue(
            value.technicianUsername,
            value.assignedTechnicianUsername,
            value.techUsername,
            value.username
        );
    }

    // =================================================
    // STATUS NORMALIZATION
    // =================================================

    function normalizeStatus(value) {
        const status = text(value);

        if (!status) return "รอดำเนินการ";

        const map = {
            "รอรับเรื่อง": "รอตรวจสอบ",
            "แจ้งซ่อมใหม่": "รอตรวจสอบ",
            "รอตรวจสอบ": "รอตรวจสอบ",
            "รอดำเนินการ": "รอดำเนินการ",

            "รับเครื่องแล้ว": "รับเครื่องแล้ว",
            "กำลังตรวจสอบ": "กำลังตรวจสอบ",
            "รอลูกค้าอนุมัติ": "รอลูกค้าอนุมัติ",
            "กำลังซ่อม": "กำลังซ่อม",
            "รออะไหล่": "รออะไหล่",

            "ซ่อมเสร็จแล้ว": "ซ่อมเสร็จ",
            "เสร็จสิ้น": "ซ่อมเสร็จ",
            "เสร็จสิ้นแล้ว": "ซ่อมเสร็จ",
            "ซ่อมเสร็จ": "ซ่อมเสร็จ",

            "ชำระเงินแล้ว": "ชำระเงินแล้ว",
            "ส่งมอบแล้ว": "ส่งมอบแล้ว",

            "ไม่รับซ่อม": "ไม่รับซ่อม",
            "ยกเลิกงาน": "ยกเลิก",
            "ยกเลิก": "ยกเลิก"
        };

        return map[status] || status;
    }

    // =================================================
    // REPORTER ROLE
    // =================================================

    function normalizeReporterRole(value) {
        const role = normalize(value);

        if (
            role === "student" ||
            role.includes("นักเรียน") ||
            role.includes("นักศึกษา")
        ) return "student";

        if (
            role === "teacher" ||
            role.includes("ครู") ||
            role.includes("อาจารย์")
        ) return "teacher";

        if (
            role === "staff" ||
            role.includes("เจ้าหน้าที่")
        ) return "staff";

        if (
            role === "admin" ||
            role.includes("ผู้ดูแล")
        ) return "admin";

        return "user";
    }

    // =================================================
    // 1. MIGRATE TECHNICIANS
    // =================================================

    function migrateTechnicians(technicians) {
        return technicians.map(tech => {
            if (!tech || typeof tech !== "object" || Array.isArray(tech)) {
                return tech;
            }

            const item = { ...tech };

            const id = firstValue(
                item.technicianId,
                item.techId,
                item.id,
                item.userId
            );

            const name = firstValue(
                item.fullname,
                item.fullName,
                item.technicianName,
                item.name,
                item.username
            );

            const username = firstValue(
                item.username,
                item.technicianUsername,
                item.techUsername
            );

            if (id) {
                item.id = id;
                item.technicianId = id;
                item.techId = id;
            }

            if (name) {
                item.fullname = name;
                item.fullName = name;
                item.name = name;
                item.technicianName = name;
            }

            if (username) {
                item.username = username;
                item.technicianUsername = username;
                item.techUsername = username;
            }

            // ห้ามแก้ไข password หรือ pass
            return item;
        });
    }

    // =================================================
    // 2. MATCH TECHNICIAN
    // =================================================

    function findAssignedTechnician(request, technicians) {

        const oldTechnician = request.technician;
        const oldAssignedTechnician = request.assignedTechnician;
        const oldAssignedTo = request.assignedTo;
        const oldRepairTechnician = request.repairTechnician;

        const technicianId = firstValue(
            request.technicianId,
            request.assignedTechnicianId,
            request.assignedToId,
            request.techId,
            getObjectId(oldTechnician),
            getObjectId(oldAssignedTechnician),
            getObjectId(oldAssignedTo),
            getObjectId(oldRepairTechnician)
        );

        const technicianUsername = firstValue(
            request.technicianUsername,
            request.assignedTechnicianUsername,
            request.assignedToUsername,
            request.techUsername,
            getObjectUsername(oldTechnician),
            getObjectUsername(oldAssignedTechnician),
            getObjectUsername(oldAssignedTo),
            getObjectUsername(oldRepairTechnician),
            typeof oldAssignedTo === "string" ? oldAssignedTo : ""
        );

        const technicianName = firstValue(
            request.technicianName,
            request.assignedTechnicianName,
            request.assignedToName,
            request.techName,
            getObjectName(oldTechnician),
            getObjectName(oldAssignedTechnician),
            getObjectName(oldAssignedTo),
            getObjectName(oldRepairTechnician)
        );

        // มี ID ให้จับคู่ด้วย ID เท่านั้น
        if (technicianId) {
            const matched = technicians.find(tech => {
                if (!tech || typeof tech !== "object") return false;

                const id = firstValue(
                    tech.technicianId,
                    tech.techId,
                    tech.id,
                    tech.userId
                );

                return id === technicianId;
            });

            return {
                matched: matched || null,
                technicianId,
                technicianUsername,
                technicianName
            };
        }

        // ไม่มี ID จึงใช้ Username
        if (technicianUsername) {
            const matched = technicians.find(tech => {
                if (!tech || typeof tech !== "object") return false;

                const username = firstValue(
                    tech.username,
                    tech.technicianUsername,
                    tech.techUsername
                );

                return normalize(username) === normalize(technicianUsername);
            });

            return {
                matched: matched || null,
                technicianId: "",
                technicianUsername,
                technicianName
            };
        }

        // ไม่มีทั้ง ID และ Username ใช้ชื่อได้เมื่อพบเพียงคนเดียว
        if (technicianName) {
            const matches = technicians.filter(tech => {
                if (!tech || typeof tech !== "object") return false;

                const name = firstValue(
                    tech.fullname,
                    tech.fullName,
                    tech.technicianName,
                    tech.name
                );

                return normalize(name) === normalize(technicianName);
            });

            return {
                matched: matches.length === 1 ? matches[0] : null,
                technicianId: "",
                technicianUsername: "",
                technicianName
            };
        }

        return {
            matched: null,
            technicianId: "",
            technicianUsername: "",
            technicianName: ""
        };
    }

    // =================================================
    // 3. STATUS HISTORY
    // =================================================

    function getHistoryStatus(request) {
        const history = Array.isArray(request.statusHistory)
            ? request.statusHistory
            : Array.isArray(request.history)
                ? request.history
                : [];

        // ตรวจสอบสถานะจากประวัติรายการล่าสุดก่อน
        for (let i = history.length - 1; i >= 0; i--) {
            const entry = history[i];

            if (!entry || typeof entry !== "object") continue;

            const status = firstValue(
                entry.status,
                entry.newStatus,
                entry.repairStatus,
                entry.currentStatus
            );

            if (status) return normalizeStatus(status);
        }

        return "";
    }

    function migrateStatusHistory(request, currentStatus) {
        let history = [];

        if (Array.isArray(request.statusHistory)) {
            history = request.statusHistory;
        } else if (Array.isArray(request.history)) {
            history = request.history;
        }

        const migratedHistory = history.map(entry => {
            if (typeof entry === "string") {
                return {
                    status: currentStatus,
                    previousStatus: "",
                    note: entry,
                    updatedBy: "ระบบ",
                    updatedByRole: "system",
                    updatedAt: firstValue(
                        request.updatedAt,
                        request.createdAt,
                        request.date
                    )
                };
            }

            const old = entry && typeof entry === "object"
                ? entry
                : {};

            return {
                ...old,

                status: normalizeStatus(
                    firstValue(
                        old.status,
                        old.newStatus,
                        old.repairStatus,
                        old.currentStatus,
                        currentStatus
                    )
                ),

                previousStatus: old.previousStatus || old.oldStatus
                    ? normalizeStatus(
                        firstValue(old.previousStatus, old.oldStatus)
                    )
                    : "",

                note: firstValue(
                    old.note,
                    old.statusNote,
                    old.action,
                    old.description
                ),

                updatedBy: firstValue(
                    old.updatedBy,
                    old.updatedByName,
                    old.user,
                    "ระบบ"
                ),

                updatedByRole: firstValue(
                    old.updatedByRole,
                    old.role,
                    "system"
                ),

                updatedAt: firstValue(
                    old.updatedAt,
                    old.date,
                    old.timestamp,
                    request.updatedAt,
                    request.createdAt,
                    request.date
                )
            };
        });

        if (migratedHistory.length === 0) {
            migratedHistory.push({
                status: currentStatus,
                previousStatus: "",
                note: "บันทึกสถานะเริ่มต้นจากข้อมูลเดิม",
                updatedBy: "ระบบ",
                updatedByRole: "system",
                updatedAt: firstValue(
                    request.createdAt,
                    request.date,
                    request.updatedAt
                )
            });
        }

        return migratedHistory;
    }

    // =================================================
    // 4. MIGRATE REPAIR REQUESTS
    // =================================================

    function migrateRequests(requests, technicians) {
        const migrated = requests.map((request, index) => {
            if (
                !request ||
                typeof request !== "object" ||
                Array.isArray(request)
            ) {
                return request;
            }

            const item = { ...request };

            // -----------------------------------------
            // ACTUAL ID / DISPLAY CODE
            // -----------------------------------------

            const actualId = firstValue(
                item.id,
                item.requestId,
                item.jobId,
                item.repairId,
                item.repairCode,
                item.repairNumber,
                `OLD-${String(index + 1).padStart(4, "0")}`
            );

            item.id = actualId;

            const displayCode = firstValue(
                item.repairCode,
                item.repairId,
                item.repairNumber,
                item.jobNumber,
                actualId
            );

            item.repairId = displayCode;
            item.repairCode = displayCode;

            // -----------------------------------------
            // REPORTER
            // -----------------------------------------

            item.reporterName = firstValue(
                item.reporterName,
                typeof item.reporter === "string" ? item.reporter : "",
                item.fullname,
                item.fullName,
                item.displayName,
                item.username
            );

            item.reporter = firstValue(
                typeof item.reporter === "string" ? item.reporter : "",
                item.reporterName
            );

            item.username = firstValue(item.username);

            item.userId = firstValue(
                item.userId,
                item.customerId
            );

            item.email = firstValue(item.email);

            item.phone = firstValue(
                item.phone,
                item.reporterPhone,
                item.tel
            );

            const reporterRole = normalizeReporterRole(
                firstValue(
                    item.reporterRole,
                    item.reporterType,
                    item.userType,
                    item.role
                )
            );

            item.reporterRole = reporterRole;
            item.reporterType = reporterRole;

            if (!item.userType) {
                item.userType = reporterRole;
            }

            item.studentId = firstValue(
                item.studentId,
                item.studentCode
            );

            item.department = firstValue(
                item.department,
                item.major
            );

            item.studentClass = firstValue(
                item.studentClass,
                item.class,
                item.className
            );

            // -----------------------------------------
            // DEVICE
            // -----------------------------------------

            const deviceType = firstValue(
                item.deviceType,
                item.deviceName,
                item.device,
                item.equipment
            );

            item.deviceType = deviceType;

            item.deviceName = firstValue(
                item.deviceName,
                item.device,
                deviceType
            );

            item.device = firstValue(
                item.device,
                item.deviceName,
                deviceType
            );

            item.assetNumber = firstValue(
                item.assetNumber,
                item.assetId,
                item.serialNumber
            );

            item.location = firstValue(
                item.location,
                item.room,
                item.building
            );

            // -----------------------------------------
            // PROBLEM
            // -----------------------------------------

            const problem = firstValue(
                item.problemDetail,
                item.problem,
                item.problemTitle,
                item.description
            );

            item.problemTitle = firstValue(
                item.problemTitle,
                problem
            );

            item.problem = firstValue(
                item.problem,
                problem
            );

            item.problemDetail = firstValue(
                item.problemDetail,
                problem
            );

            item.priority = firstValue(
                item.priority,
                "ปกติ"
            );

            // -----------------------------------------
            // STATUS
            // -----------------------------------------

            const historyStatus = getHistoryStatus(item);

            const status = normalizeStatus(
                firstValue(
                    historyStatus,
                    item.status,
                    item.repairStatus,
                    item.currentStatus,
                    item.workStatus,
                    item.statusName
                )
            );

            item.status = status;
            item.repairStatus = status;
            item.currentStatus = status;
            item.workStatus = status;

            item.statusNote = firstValue(
                item.statusNote,
                item.latestNote
            );

            item.latestNote = firstValue(
                item.latestNote,
                item.statusNote
            );

            // -----------------------------------------
            // TECHNICIAN ASSIGNMENT
            // -----------------------------------------

            const assignment = findAssignedTechnician(
                item,
                technicians
            );

            const matched = assignment.matched;

            const technicianId = matched
                ? firstValue(
                    matched.technicianId,
                    matched.techId,
                    matched.id,
                    matched.userId
                )
                : assignment.technicianId;

            const technicianUsername = matched
                ? firstValue(
                    matched.username,
                    matched.technicianUsername,
                    matched.techUsername,
                    assignment.technicianUsername
                )
                : assignment.technicianUsername;

            const technicianName = matched
                ? firstValue(
                    matched.fullname,
                    matched.fullName,
                    matched.technicianName,
                    matched.name,
                    assignment.technicianName
                )
                : assignment.technicianName;

            item.technicianId = technicianId;
            item.technicianName = technicianName;
            item.technicianUsername = technicianUsername;

            item.assignedTechnicianId = technicianId;
            item.assignedTechnicianName = technicianName;
            item.assignedTechnicianUsername = technicianUsername;

            item.assignedToId = technicianId;
            item.assignedToName = technicianName;
            item.assignedToUsername = technicianUsername;

            item.techId = technicianId;
            item.techName = technicianName;
            item.techUsername = technicianUsername;

            // รองรับหน้าเก่า
            item.technician = technicianName;
            item.assignedTo = technicianUsername;

            // -----------------------------------------
            // DATES
            // -----------------------------------------

            // วันที่แจ้งซ่อมต้องไม่ใช้ updatedAt มาแทน
            const createdAt = firstValue(
                item.createdAt,
                item.date,
                item.repairDate
            );

            if (createdAt) {
                item.createdAt = createdAt;

                if (!item.date) {
                    item.date = createdAt;
                }
            }

            // ไม่สร้าง updatedAt ปลอม
            // เก็บค่าเดิมไว้ หากไม่มีจะไม่เพิ่มค่าใหม่

            // -----------------------------------------
            // STATUS HISTORY
            // -----------------------------------------

            item.statusHistory = migrateStatusHistory(
                item,
                status
            );

            return item;
        });

        return migrated;
    }

    // =================================================
    // 5. RUN MIGRATION
    // =================================================

    try {
        // อ่านข้อมูลทั้งสองชุดก่อน
        // ถ้าชุดใดเสียหาย จะไม่เขียนทับอีกชุดหนึ่ง

        const originalTechnicians = readStorage(KEYS.technicians);
        const originalRequests = readStorage(KEYS.requests);

        if (
            originalTechnicians === null ||
            originalRequests === null
        ) {
            console.warn(
                "[RepairSystem] Migration หยุดทำงาน เนื่องจากอ่านข้อมูลไม่สำเร็จ"
            );
            return;
        }

        if (
            !Array.isArray(originalTechnicians) ||
            !Array.isArray(originalRequests)
        ) {
            console.error(
                "[RepairSystem] รูปแบบข้อมูลไม่ถูกต้อง หยุด Migration เพื่อป้องกันข้อมูลสูญหาย"
            );
            return;
        }

        // เตรียมข้อมูลในหน่วยความจำก่อน
        const migratedTechnicians = migrateTechnicians(
            originalTechnicians
        );

        const migratedRequests = migrateRequests(
            originalRequests,
            migratedTechnicians
        );

        // บันทึกข้อมูลช่าง
        if (!saveStorage(KEYS.technicians, migratedTechnicians)) {
            console.error(
                "[RepairSystem] ไม่สามารถบันทึกข้อมูลช่างได้"
            );
            return;
        }

        // บันทึกรายการแจ้งซ่อม
        if (!saveStorage(KEYS.requests, migratedRequests)) {
            console.error(
                "[RepairSystem] ไม่สามารถบันทึกรายการแจ้งซ่อมได้"
            );
            return;
        }

        console.log(
            "[RepairSystem] Data migration completed successfully",
            {
                technicians: migratedTechnicians.length,
                requests: migratedRequests.length
            }
        );

    } catch (error) {
        console.error(
            "[RepairSystem] Data migration failed",
            error
        );
    }

});
