/* =====================================================
   RepairSystem - PARTS SHARED
   ตัวช่วยกลางเรื่องรูปอะไหล่ ใช้ร่วมกันทั้ง Admin / Staff / Technician
   - รองรับรูปแบบ URL (http/https), รูปที่อัปโหลดจากเครื่อง (data:image) และไฟล์รูปในโฟลเดอร์
   - ทุกหน้าอ่านรูปจากคลังกลาง (repairParts) เสมอ ไม่เก็บรูปซ้ำในรายการเบิก
===================================================== */
(function () {
    const PARTS_KEY = "repairParts";

    function t(v) {
        if (v === undefined || v === null || typeof v === "object") return "";
        return String(v).trim();
    }

    function esc(v) {
        return String(v ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function getSrc(part) {
        if (!part || typeof part !== "object") return "";
        return [part.image, part.imageUrl, part.photo, part.img, part.picture]
            .map(t).find(Boolean) || "";
    }

    function isSafe(url) {
        url = t(url);
        if (!url) return false;
        if (/^data:image\/(png|jpe?g|gif|webp|bmp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(url)) return true;
        if (/^https?:\/\/[^\s"'<>]+$/i.test(url)) return true;
        if (/^(\.\/|\.\.\/|\/)?[\w\-.%\/ ]+\.(png|jpe?g|gif|webp|bmp)$/i.test(url)) return true;
        return false;
    }

    function readParts() {
        try {
            const data = JSON.parse(localStorage.getItem(PARTS_KEY) || "[]");
            return Array.isArray(data) ? data : [];
        } catch (e) {
            return [];
        }
    }

    // หาอะไหล่ในคลังกลางจากข้อมูลรายการเบิก (รหัสภายใน > รหัสอะไหล่ > ชื่อ)
    function findPart(record, parts) {
        parts = Array.isArray(parts) ? parts : readParts();
        if (!record) return null;

        const id = t(record.partId);
        const code = t(record.partCode);
        const name = t(record.partName || record.name).toLowerCase();

        return (
            (id && parts.find(p => t(p.id || p.partId) === id)) ||
            (code && parts.find(p => t(p.code || p.partCode) === code)) ||
            (name && parts.find(p => t(p.name || p.partName || p.title).toLowerCase() === name)) ||
            null
        );
    }

    // คืน HTML รูปขนาดเล็ก (thumbnail) พร้อม placeholder ถ้าไม่มีรูป / โหลดรูปไม่ได้
    function thumb(part, size, alt) {
        size = size || 46;
        const src = getSrc(part);
        const box = "display:inline-flex;align-items:center;justify-content:center;" +
            "width:" + size + "px;height:" + size + "px;border-radius:10px;overflow:hidden;" +
            "background:#eef2f7;color:#94a3b8;border:1px solid #e2e8f0;flex-shrink:0;";
        const ph = '<i class="fa-solid fa-box-open"></i>';

        if (!isSafe(src)) {
            return '<span class="part-thumb" style="' + box + '">' + ph + "</span>";
        }

        return '<span class="part-thumb" style="' + box + '">' +
            '<img src="' + esc(src) + '" alt="' + esc(alt || "รูปอะไหล่") + '" ' +
            'style="width:100%;height:100%;object-fit:cover;display:block;" ' +
            "onerror=\"this.outerHTML='" + ph.replace(/"/g, "&quot;") + "';\">" +
            "</span>";
    }

    // =====================================================
    // อะไหล่ตัวอย่าง: ใส่ให้อัตโนมัติ "ครั้งแรกเท่านั้น" ตอนที่ยังไม่เคยมีข้อมูลอะไหล่เลย
    // (ถ้า Admin/Staff ลบจนว่างแล้ว จะไม่ใส่กลับมาอีก) แก้ไข/ลบได้ที่หน้าจัดการอะไหล่
    // =====================================================
    function svgImage(label, color) {
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">' +
            '<rect width="240" height="240" rx="28" fill="' + color + '"/>' +
            '<rect x="40" y="70" width="160" height="100" rx="12" fill="rgba(255,255,255,.88)"/>' +
            '<rect x="56" y="86" width="128" height="14" rx="4" fill="' + color + '"/>' +
            '<g fill="' + color + '"><rect x="56" y="118" width="14" height="40"/><rect x="80" y="118" width="14" height="40"/><rect x="104" y="118" width="14" height="40"/><rect x="128" y="118" width="14" height="40"/><rect x="152" y="118" width="14" height="40"/></g>' +
            '<text x="120" y="212" font-family="Arial,sans-serif" font-size="26" font-weight="700" text-anchor="middle" fill="#fff">' + label + '</text></svg>';
        return "data:image/svg+xml;base64," + btoa(svg);
    }

    function seedPartsIfNeverCreated() {
        try {
            if (localStorage.getItem(PARTS_KEY) !== null) return;

            const now = new Date().toISOString();
            const base = [
                ["PRT-001", "RAM DDR4 8GB", "อุปกรณ์คอมพิวเตอร์", 12, 5, "ชิ้น", 850, "RAM", "#2563eb"],
                ["PRT-002", "SSD 256GB SATA", "อุปกรณ์คอมพิวเตอร์", 8, 5, "ชิ้น", 790, "SSD", "#0891b2"],
                ["PRT-003", "Power Supply 500W", "อุปกรณ์คอมพิวเตอร์", 4, 5, "ตัว", 690, "PSU", "#ea580c"],
                ["PRT-004", "สาย LAN CAT6 (3 เมตร)", "เครือข่าย", 20, 5, "เส้น", 59, "LAN", "#16a34a"],
                ["PRT-005", "เมาส์ USB", "อุปกรณ์ต่อพ่วง", 15, 5, "อัน", 120, "MOUSE", "#7c3aed"],
                ["PRT-006", "คีย์บอร์ด USB", "อุปกรณ์ต่อพ่วง", 0, 5, "อัน", 190, "KEYBOARD", "#db2777"]
            ].map(function (r, i) {
                const img = svgImage(r[7], r[8]);
                return {
                    id: r[0], code: r[0], partCode: r[0],
                    name: r[1], partName: r[1], category: r[2],
                    quantity: r[3], stock: r[3], minStock: r[4], unit: r[5], price: r[6],
                    image: img, imageUrl: img,
                    description: "อะไหล่ตัวอย่าง", createdAt: now
                };
            });

            localStorage.setItem(PARTS_KEY, JSON.stringify(base));
        } catch (e) {
            console.error("ใส่อะไหล่ตัวอย่างไม่สำเร็จ", e);
        }
    }

    seedPartsIfNeverCreated();

    // =====================================================
    // อะไหล่ที่ใช้ในงานซ่อม (ดึงจากรายการเบิกของช่าง) ใช้แสดงในหน้ารายละเอียดงานของทุก role
    // =====================================================
    const WITHDRAWALS_KEY = "repairWithdrawals";

    function readWithdrawals() {
        try {
            const d = JSON.parse(localStorage.getItem(WITHDRAWALS_KEY) || "[]");
            return Array.isArray(d) ? d : [];
        } catch (e) { return []; }
    }

    function repairKeys(r) {
        if (!r) return [];
        return [r.id, r.requestId, r.repairId, r.repairCode, r.code, r.jobId, r.repairRequestId, r.repairJobId]
            .map(t).filter(Boolean);
    }

    // รวมอะไหล่ของงานจาก partsUsed ในใบงาน + รายการเบิกส่วนกลาง (ตัดซ้ำด้วยรหัสการเบิก)
    function usedList(repair) {
        const keys = repairKeys(repair);
        if (!keys.length) return [];

        const seen = new Set();
        const out = [];

        const push = item => {
            if (!item) return;
            const key = t(item.id) || [item.partId, item.createdAt || item.withdrawnAt, item.quantity].join("|");
            if (seen.has(key)) return;
            seen.add(key);
            out.push(item);
        };

        (Array.isArray(repair.partsUsed) ? repair.partsUsed : []).forEach(push);

        readWithdrawals().forEach(w => {
            if (repairKeys(w).some(k => keys.includes(k))) push(w);
        });

        return out.sort((a, b) =>
            new Date(a.createdAt || a.withdrawnAt || 0) - new Date(b.createdAt || b.withdrawnAt || 0)
        );
    }

    function money(n) {
        return Number(n || 0).toLocaleString("th-TH", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    }

    // opts.price = แสดงราคา/ค่าอะไหล่รวม (Admin/Staff) , opts.who = แสดงชื่อช่างผู้เบิก
    function usedHTML(repair, opts) {
        opts = opts || {};
        const list = usedList(repair);
        const parts = readParts();

        const head = '<div style="display:flex;align-items:center;gap:8px;margin:0 0 10px;font-weight:700;">' +
            '<i class="fa-solid fa-screwdriver-wrench"></i> อะไหล่ที่ใช้ในงานซ่อมนี้</div>';

        if (!list.length) {
            return head + '<div style="padding:14px;border:1px dashed #cbd5e1;border-radius:12px;color:#94a3b8;text-align:center;">ยังไม่มีการเบิกอะไหล่สำหรับงานนี้</div>';
        }

        let total = 0;
        const rows = list.map(w => {
            const part = findPart(w, parts);
            const qty = Number(w.quantity ?? w.withdrawQuantity ?? 0) || 0;
            const unitPrice = Number(part && part.price) || 0;
            total += unitPrice * qty;
            const name = w.partName || w.name || (part && (part.name || part.partName)) || "-";
            const meta = [];
            if (opts.who && (w.technicianName || w.withdrawnBy)) meta.push("ช่าง: " + esc(w.technicianName || w.withdrawnBy));
            if (w.reason) meta.push(esc(w.reason));

            return '<div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid #eef2f7;">' +
                thumb(part, 48, name) +
                '<div style="flex:1;min-width:0;"><strong>' + esc(name) + '</strong>' +
                (meta.length ? '<br><small style="color:#64748b;">' + meta.join(" • ") + '</small>' : "") + '</div>' +
                '<div style="text-align:right;white-space:nowrap;">' +
                '<strong>' + esc(qty) + ' ' + esc(w.unit || (part && part.unit) || "ชิ้น") + '</strong>' +
                (opts.price && unitPrice ? '<br><small style="color:#64748b;">฿' + money(unitPrice * qty) + '</small>' : "") +
                '</div></div>';
        }).join("");

        const foot = opts.price && total
            ? '<div style="display:flex;justify-content:space-between;padding-top:10px;font-weight:700;"><span>ค่าอะไหล่รวม</span><span>฿' + money(total) + '</span></div>'
            : "";

        return head + rows + foot;
    }

    // วาง/อัปเดตบล็อกอะไหล่ในกล่องรายละเอียด (before = วางก่อน element นี้ ถ้าไม่ระบุจะต่อท้าย)
    function mountUsed(container, repair, opts) {
        if (!container) return;
        opts = opts || {};
        let box = container.querySelector(":scope > #partsUsedBlock") || document.getElementById("partsUsedBlock");
        if (!box || !container.contains(box)) {
            box = document.createElement("div");
            box.id = "partsUsedBlock";
            box.style.cssText = "margin-top:18px;padding-top:14px;border-top:1px solid #e2e8f0;";
            if (opts.before && opts.before.parentElement === container) container.insertBefore(box, opts.before);
            else container.appendChild(box);
        }
        box.innerHTML = usedHTML(repair, opts);
    }

    // รายการอะไหล่ใกล้หมด/หมดสต็อก
    function lowStock(parts) {
        parts = Array.isArray(parts) ? parts : readParts();
        return parts.filter(p => {
            const q = Number(p.quantity ?? p.stock ?? 0) || 0;
            const m = Number(p.minStock ?? 5);
            return q <= (Number.isFinite(m) ? m : 5);
        }).sort((a, b) => (Number(a.quantity ?? a.stock ?? 0) || 0) - (Number(b.quantity ?? b.stock ?? 0) || 0));
    }

    window.FixItParts = { getSrc, isSafe, readParts, findPart, thumb, esc, readWithdrawals, usedList, usedHTML, mountUsed, lowStock };
})();
