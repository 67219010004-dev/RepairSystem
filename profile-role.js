/* RepairSystem - ข้อมูลส่วนตัว (Admin / Staff) */
(function () {
    "use strict";

    const ROLE_LABEL = { admin: "ผู้ดูแลระบบ", staff: "เจ้าหน้าที่" };
    const LOGIN_PAGE = "login.html";
    const $ = id => document.getElementById(id);

    function readJSON(key, fallback) {
        try {
            const v = JSON.parse(localStorage.getItem(key) || "null");
            return v && typeof v === "object" ? v : fallback;
        } catch (e) { return fallback; }
    }

    const session = readJSON("repairUser", null);
    const pageRole = document.body.dataset.role;

    if (!session || String(session.role || "").toLowerCase() !== pageRole) {
        window.location.href = LOGIN_PAGE;
        return;
    }

    const profileKey = "repairProfile_" + (session.username || pageRole);
    let profile = readJSON(profileKey, {});

    function value(field, fallback) {
        const v = profile[field] ?? session[field];
        return v ? String(v) : (fallback || "-");
    }

    function render() {
        const name = value("fullname", session.username || ROLE_LABEL[pageRole]);
        const initial = name.charAt(0).toUpperCase();

        ["staffName", "adminName", "profileName", "infoName"].forEach(id => { if ($(id)) $(id).textContent = name; });
        ["userAvatar", "largeAvatar"].forEach(id => { if ($(id)) $(id).textContent = initial; });
        $("profileUsername").textContent = "@" + (session.username || "-");
        $("infoUsername").textContent = session.username || "-";
        $("infoPhone").textContent = value("phone");
        $("infoEmail").textContent = value("email");
        $("infoDepartment").textContent = value("department");
        $("currentDate").textContent = new Date().toLocaleDateString("th-TH", { day: "numeric", month: "long", year: "numeric" });
    }

    function setForm(open) {
        $("editForm").classList.toggle("show", open);
        if (open) {
            $("fName").value = value("fullname", "") === "-" ? "" : value("fullname", "");
            $("fPhone").value = profile.phone || "";
            $("fEmail").value = profile.email || "";
            $("fDept").value = profile.department || "";
        }
    }

    function save() {
        const name = $("fName").value.trim();
        if (!name) { $("fName").focus(); return; }

        profile = {
            fullname: name,
            phone: $("fPhone").value.trim(),
            email: $("fEmail").value.trim(),
            department: $("fDept").value.trim()
        };
        localStorage.setItem(profileKey, JSON.stringify(profile));

        // อัปเดตชื่อใน session ให้หน้าอื่นแสดงชื่อใหม่
        localStorage.setItem("repairUser", JSON.stringify({ ...session, fullname: name }));
        session.fullname = name;

        render();
        setForm(false);
        $("saveMsg").textContent = "บันทึกข้อมูลเรียบร้อยแล้ว";
        setTimeout(() => { $("saveMsg").textContent = ""; }, 3000);
    }

    document.addEventListener("DOMContentLoaded", () => {
        render();

        $("editProfileBtn").addEventListener("click", () => setForm(true));
        $("cancelBtn").addEventListener("click", () => setForm(false));
        $("saveBtn").addEventListener("click", save);

        $("logoutBtn").addEventListener("click", e => {
            e.preventDefault();
            if (!confirm("คุณต้องการออกจากระบบหรือไม่?")) return;
            localStorage.removeItem("repairUser");
            window.location.href = LOGIN_PAGE;
        });

        const sidebar = $("sidebar");
        $("menuToggle")?.addEventListener("click", () => sidebar.classList.toggle("open"));
    });
})();
