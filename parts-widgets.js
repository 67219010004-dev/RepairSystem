/* =====================================================
   RepairSystem - PARTS WIDGETS (แดชบอร์ด Admin / Staff / ช่าง)
   แสดง "อะไหล่ใกล้หมด / หมดสต็อก" พร้อมรูป และ "เบิกล่าสุด"
   อ่านจากคลังกลางเดียวกับหน้าอะไหล่ทุก role (repairParts / repairWithdrawals)
===================================================== */
(function () {
    const P = window.FixItParts;
    if (!P) return;

    const file = decodeURIComponent(location.pathname.split("/").pop() || "");
    const CONFIG = {
        "dashboard-admin.html": { href: "parts-admin.html", label: "ไปหน้าจัดการอะไหล่", recent: true },
        "dashboard-staff.html": { href: "parts-staff.html", label: "ไปหน้าจัดการอะไหล่", recent: true },
        "dashboard-technician.html": { href: "parts-technician.html", label: "ไปหน้าเบิกอะไหล่", recent: false }
    };
    const cfg = CONFIG[file];
    if (!cfg) return;

    function fmt(v) {
        const d = new Date(v);
        return !v || isNaN(d) ? "-" : d.toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    }

    function mount() {
        let box = document.getElementById("partsWidget");
        if (box) return box;

        const anchor = document.querySelector(".content > .welcome-section") || document.querySelector(".content");
        if (!anchor) return null;

        box = document.createElement("section");
        box.id = "partsWidget";
        box.style.cssText = "margin:18px 0;padding:18px 20px;background:#fff;border:1px solid #e2e8f0;border-radius:16px;box-shadow:0 2px 10px rgba(15,23,42,.04);";

        if (anchor.classList.contains("welcome-section")) anchor.insertAdjacentElement("afterend", box);
        else anchor.insertAdjacentElement("afterbegin", box);
        return box;
    }

    function render() {
        const box = mount();
        if (!box) return;

        const parts = P.readParts();
        const low = P.lowStock(parts);
        const recent = cfg.recent
            ? P.readWithdrawals().sort((a, b) => new Date(b.createdAt || b.withdrawnAt || 0) - new Date(a.createdAt || a.withdrawnAt || 0)).slice(0, 4)
            : [];

        const lowRows = low.slice(0, 6).map(p => {
            const q = Number(p.quantity ?? p.stock ?? 0) || 0;
            const out = q <= 0;
            return '<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #f1f5f9;">' +
                P.thumb(p, 40, p.name) +
                '<div style="flex:1;min-width:0;"><strong>' + P.esc(p.name || p.partName || "-") + '</strong><br><small style="color:#64748b;">ขั้นต่ำ ' + P.esc(p.minStock ?? 5) + ' ' + P.esc(p.unit || "ชิ้น") + '</small></div>' +
                '<span style="padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;background:' + (out ? "#fee2e2" : "#fef3c7") + ';color:' + (out ? "#b91c1c" : "#b45309") + ';">' + (out ? "หมด" : "เหลือ " + q) + '</span></div>';
        }).join("");

        const recentRows = recent.map(w => {
            const part = P.findPart(w, parts);
            return '<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #f1f5f9;">' +
                P.thumb(part, 40, w.partName) +
                '<div style="flex:1;min-width:0;"><strong>' + P.esc(w.partName || "-") + ' × ' + P.esc(w.quantity ?? 0) + '</strong><br><small style="color:#64748b;">' + P.esc(w.technicianName || w.withdrawnBy || "-") + ' • งาน ' + P.esc(w.repairCode || w.repairId || "-") + '</small></div>' +
                '<small style="color:#94a3b8;white-space:nowrap;">' + P.esc(fmt(w.createdAt || w.withdrawnAt)) + '</small></div>';
        }).join("");

        const cols = cfg.recent ? "repeat(auto-fit,minmax(280px,1fr))" : "1fr";

        box.innerHTML =
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">' +
            '<h3 style="margin:0;font-size:17px;"><i class="fa-solid fa-boxes-stacked"></i> สถานะอะไหล่</h3>' +
            '<a href="' + cfg.href + '" style="font-size:14px;font-weight:600;text-decoration:none;">' + cfg.label + ' →</a></div>' +
            '<div style="display:grid;grid-template-columns:' + cols + ';gap:24px;">' +
            '<div><div style="font-weight:700;margin-bottom:4px;">อะไหล่ใกล้หมด / หมดสต็อก (' + low.length + ')</div>' +
            (lowRows || '<div style="padding:14px;color:#16a34a;">อะไหล่ทุกรายการมีสต็อกเพียงพอ</div>') + '</div>' +
            (cfg.recent
                ? '<div><div style="font-weight:700;margin-bottom:4px;">ช่างเบิกล่าสุด</div>' +
                  (recentRows || '<div style="padding:14px;color:#94a3b8;">ยังไม่มีการเบิกอะไหล่</div>') + '</div>'
                : "") +
            '</div>';
    }

    document.addEventListener("DOMContentLoaded", render);
    window.addEventListener("storage", e => {
        if (e.key === "repairParts" || e.key === "repairWithdrawals" || e.key === null) render();
    });
    window.addEventListener("focus", render);
})();
