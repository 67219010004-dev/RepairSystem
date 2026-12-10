/* RepairSystem 2.0 - shared role profile and dashboard date consistency */
(function () {
    "use strict";

    function readSession() {
        try {
            const value = JSON.parse(localStorage.getItem("repairUser") || "null");
            return value && typeof value === "object" ? value : null;
        } catch (error) {
            console.warn("[RepairSystem] อ่าน Session ไม่สำเร็จ", error);
            return null;
        }
    }

    function displayName(user) {
        return String(user.fullname || user.fullName || user.name || user.username || "ผู้ใช้งาน").trim();
    }

    function dateText(role) {
        const options = { day: "numeric", month: "long", year: "numeric" };
        if (role === "student" || role === "user") options.month = "short";
        if (role === "technician") options.weekday = "long";
        return new Date().toLocaleDateString("th-TH", options);
    }

    function applySharedChrome() {
        const user = readSession();
        if (!user) return;
        const role = String(user.role || "").toLowerCase();
        const name = displayName(user);
        const initial = name.charAt(0).toUpperCase();

        // Technician pages resolve the display name from repairTechnicians via tech-resolver.js.
        // Do not overwrite that resolved identity with the login username here.
        if (role !== "technician") {
            ["staffName", "sidebarStaffName", "topStaffName", "adminName", "headerName", "topUserName", "welcomeName", "topName", "profileName"].forEach(id => {
                const element = document.getElementById(id);
                if (element && element.textContent !== name) element.textContent = name;
            });
            ["userAvatar", "topAvatar", "profileAvatar", "staffAvatar"].forEach(id => {
                const element = document.getElementById(id);
                if (element && element.textContent !== initial) element.textContent = initial;
            });
        }

        const formatted = dateText(role);
        ["currentDate", "welcomeDate"].forEach(id => {
            const element = document.getElementById(id);
            if (element && element.textContent !== formatted) element.textContent = formatted;
        });
    }

    function start() {
        applySharedChrome();
        // Some legacy pages update their header/date after loading data; keep the shared format consistent.
        const observer = new MutationObserver(() => applySharedChrome());
        observer.observe(document.body, { childList: true, subtree: true, characterData: true });
        window.addEventListener("storage", event => {
            if (event.key === "repairUser") applySharedChrome();
        });
        window.addEventListener("pageshow", applySharedChrome);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
    else start();
})();
