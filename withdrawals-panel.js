/* =====================================================
   RepairSystem - WITHDRAWALS PANEL (Admin / Staff)
   แสดง "ประวัติการเบิกอะไหล่ของช่าง" ต่อท้ายตารางจัดการอะไหล่
   อ่านจาก repairWithdrawals (ที่ช่างเบิก) + รูปจากคลังกลาง repairParts
   อัปเดตอัตโนมัติเมื่อช่างเบิกอะไหล่ (storage / focus)
===================================================== */
(function () {
    const WD_KEY = "repairWithdrawals";
    const P = window.FixItParts;
    if (!P) return;

    function read(key) {
        try {
            const d = JSON.parse(localStorage.getItem(key) || "[]");
            return Array.isArray(d) ? d : [];
        } catch (e) { return []; }
    }

    function fmt(v) {
        const d = new Date(v);
        if (!v || isNaN(d)) return "-";
        return d.toLocaleString("th-TH", {
            day: "numeric", month: "short", year: "numeric",
            hour: "2-digit", minute: "2-digit"
        });
    }

    function mount() {
        const anchorTable = document.getElementById("partsTable");
        if (!anchorTable) return null;

        let panel = document.getElementById("withdrawalsPanel");
        if (panel) return panel;

        const host =
            anchorTable.closest("section.panel, .panel, .table-card, .card") ||
            anchorTable.closest(".table-wrapper")?.parentElement;
        if (!host || !host.parentElement) return null;

        panel = document.createElement("section");
        panel.id = "withdrawalsPanel";
        panel.className = host.className || "";
        panel.style.marginTop = "24px";
        panel.innerHTML = `
            <style>
                #withdrawalsPanel .wd-head{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:18px 22px 8px;flex-wrap:wrap}
                #withdrawalsPanel .wd-head h3{margin:0;font-size:18px}
                #withdrawalsPanel .wd-head small{color:#64748b}
                #withdrawalsPanel .wd-tablewrap{overflow-x:auto;padding:0 12px 12px}
                #withdrawalsPanel table{width:100%;border-collapse:collapse;min-width:760px}
                #withdrawalsPanel th,#withdrawalsPanel td{padding:10px 12px;text-align:left;border-bottom:1px solid #eef2f7;vertical-align:middle}
                #withdrawalsPanel .wd-part{display:flex;align-items:center;gap:10px}
                #withdrawalsPanel .wd-empty{text-align:center;color:#94a3b8;padding:28px}
                #withdrawalsPanel .wd-badge{display:inline-block;padding:3px 10px;border-radius:999px;background:#dcfce7;color:#15803d;font-size:12px}
            </style>
            <div class="wd-head">
                <div>
                    <h3><i class="fa-solid fa-hand-holding-box"></i> ประวัติการเบิกอะไหล่ของช่าง</h3>
                    <small id="wdSummary">กำลังโหลด...</small>
                </div>
            </div>
            <div class="wd-tablewrap">
                <table>
                    <thead>
                        <tr>
                            <th>วันที่เบิก</th>
                            <th>อะไหล่</th>
                            <th>จำนวน</th>
                            <th>รหัสงานซ่อม</th>
                            <th>ช่างผู้เบิก</th>
                            <th>สถานะ</th>
                        </tr>
                    </thead>
                    <tbody id="wdBody"></tbody>
                </table>
            </div>`;
        host.parentElement.insertBefore(panel, host.nextSibling);
        return panel;
    }

    function render() {
        if (!mount()) return;

        const parts = P.readParts();
        const list = read(WD_KEY).sort((a, b) =>
            new Date(b.createdAt || b.withdrawnAt || 0) - new Date(a.createdAt || a.withdrawnAt || 0)
        );

        const body = document.getElementById("wdBody");
        const summary = document.getElementById("wdSummary");
        const total = list.reduce((s, w) => s + (Number(w.quantity) || 0), 0);
        summary.textContent = list.length
            ? `ทั้งหมด ${list.length} รายการ • เบิกรวม ${total.toLocaleString("th-TH")} ชิ้น (แสดง 50 รายการล่าสุด)`
            : "ยังไม่มีการเบิกอะไหล่";

        if (!list.length) {
            body.innerHTML = '<tr><td colspan="6" class="wd-empty">ยังไม่มีประวัติการเบิกอะไหล่จากช่าง</td></tr>';
            return;
        }

        body.innerHTML = list.slice(0, 50).map(w => {
            const part = P.findPart(w, parts);
            const name = w.partName || w.name || (part && (part.name || part.partName)) || "-";
            return `<tr>
                <td>${P.esc(fmt(w.createdAt || w.withdrawnAt))}</td>
                <td><div class="wd-part">${P.thumb(part, 44, name)}<div><strong>${P.esc(name)}</strong><br><small style="color:#64748b">${P.esc(w.partCode || (part && (part.code || part.id)) || "")}</small></div></div></td>
                <td>${P.esc(w.quantity ?? 0)} ${P.esc(w.unit || "ชิ้น")}</td>
                <td>${P.esc(w.repairCode || w.repairId || "-")}</td>
                <td>${P.esc(w.technicianName || w.withdrawnBy || "-")}</td>
                <td><span class="wd-badge">${P.esc(w.status || "เบิกแล้ว")}</span></td>
            </tr>`;
        }).join("");
    }

    document.addEventListener("DOMContentLoaded", () => {
        render();
        // รอให้สคริปต์หน้าหลักสร้างตารางเสร็จ แล้ววาดซ้ำอีกครั้งเพื่อความชัวร์
        setTimeout(render, 400);
    });
    window.addEventListener("storage", e => {
        if (e.key === WD_KEY || e.key === "repairParts" || e.key === null) render();
    });
    window.addEventListener("focus", render);
})();
