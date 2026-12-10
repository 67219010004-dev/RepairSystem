/* =====================================================
   RepairSystem - TECH RESOLVER (ตัวกลางหาข้อมูลช่างที่ล็อกอินอยู่)
   ทุกหน้าฝั่งช่างเรียกใช้ตัวเดียวกัน เพื่อไม่ให้บางหน้า
   หาช่างไม่เจอแล้วเด้งกลับไปหน้า login
===================================================== */
(function () {
    function t(v) {
        if (v === undefined || v === null || typeof v === "object") return "";
        return String(v).trim();
    }

    function ids(o) {
        if (!o || typeof o !== "object") return [];
        return [o.technicianId, o.techId, o.userId, o.id, o.accountId, o.code]
            .map(t).filter(Boolean);
    }

    function names(o) {
        if (!o || typeof o !== "object") return [];
        return [o.username, o.technicianUsername, o.techUsername]
            .map(v => t(v).toLowerCase()).filter(Boolean);
    }

    // หาช่างจากทะเบียนช่าง: ลอง ID ก่อน แล้วค่อย username (ตรงกันอย่างใดอย่างหนึ่งก็ใช้ได้)
    // ถ้าไม่เจอเลย แต่ session เป็นช่างจริง -> ใช้ข้อมูลใน session แทน ไม่เด้งออก
    window.FixItResolveTechnician = function (session, list) {
        if (!session || typeof session !== "object") return null;

        const roster = Array.isArray(list) ? list : [];
        const myIds = ids(session);
        const myNames = names(session);

        let found = roster.find(item => ids(item).some(id => myIds.includes(id)));

        if (!found) {
            found = roster.find(item => names(item).some(n => myNames.includes(n)));
        }

        if (found) return found;

        const role = t(session.role).toLowerCase();
        if (["technician", "tech"].includes(role) && (myIds.length || myNames.length)) {
            return Object.assign({}, session);
        }

        return null;
    };
})();
