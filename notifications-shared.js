/* =====================================================
   RepairSystem 2.0 - NOTIFICATIONS (Phase 1)
   ระบบแจ้งเตือนกลางสำหรับทุก Role (admin / staff / technician / user / student)

   หลักการ
   - ไม่แก้ตรรกะเดิมของหน้าต่าง ๆ: ตัวนี้ "เฝ้าดู" repairRequests / repairParts /
     repairWithdrawals แล้วเทียบกับภาพถ่าย (snapshot) ครั้งก่อน เพื่อสร้างแจ้งเตือน
   - เก็บแจ้งเตือนใน repairNotifications (ประวัติ ไม่ลบเมื่ออ่านแล้ว จำกัด 500 รายการ)
   - snapshot เก็บใน repairSettings.notifSnapshot (ไม่ชนกับข้อมูลเดิม)
   - กันซ้ำด้วย dedupeKey
   - ครั้งแรกที่รันจะ "ตั้งฐาน" จากข้อมูลเดิม ไม่สร้างแจ้งเตือนย้อนหลังท่วมระบบ
     (ยกเว้นอะไหล่ที่ต่ำกว่าขั้นต่ำอยู่แล้ว จะแจ้งให้ Admin/Staff หนึ่งครั้ง)
   - ต้องโหลดหลัง session-tab.js
===================================================== */
(function () {
    "use strict";

    if (window.FixItNotify) return;

    var KEY_NOTI = "repairNotifications";
    var KEY_SETTINGS = "repairSettings";
    var KEY_REQ = "repairRequests";
    var KEY_PARTS = "repairParts";
    var KEY_WD = "repairWithdrawals";
    var KEY_TECH = "repairTechnicians";
    var KEY_SESSION = "repairUser";
    var MAX_ITEMS = 500;

    var DONE_STATUSES = ["ซ่อมเสร็จ", "ซ่อมเสร็จแล้ว", "เสร็จสิ้น", "ส่งมอบแล้ว", "ปิดงาน"];

    // ---------------------------------------------------
    // helpers
    // ---------------------------------------------------
    function t(v) {
        if (v === undefined || v === null || typeof v === "object") return "";
        return String(v).trim();
    }

    function lower(v) { return t(v).toLowerCase(); }

    function esc(v) {
        return String(v == null ? "" : v)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    // อ่านแบบปลอดภัย: ถ้า JSON พัง คืน null (ห้ามเขียนทับข้อมูลเดิม)
    function readJSON(key, fallback) {
        var raw;
        try { raw = localStorage.getItem(key); } catch (e) { return null; }
        if (raw === null || raw === undefined) return fallback;
        try { return JSON.parse(raw); } catch (e) {
            console.error("[RepairSystem Notify] อ่าน " + key + " ไม่สำเร็จ", e);
            return null;
        }
    }

    function writeJSON(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); return true; }
        catch (e) { console.error("[RepairSystem Notify] เขียน " + key + " ไม่สำเร็จ", e); return false; }
    }

    function normRole(r) {
        r = lower(r);
        if (r === "tech") return "technician";
        if (r === "teacher") return "user";
        return r;
    }

    function getSession() {
        var s = readJSON(KEY_SESSION, null);
        return s && typeof s === "object" ? s : null;
    }

    function uniq(arr) {
        var seen = {}; var out = [];
        arr.forEach(function (x) { if (x && !seen[x]) { seen[x] = 1; out.push(x); } });
        return out;
    }

    // ตัวระบุของผู้ใช้ที่ล็อกอินอยู่ (id / username ฯลฯ) ใช้จับคู่ผู้รับแจ้งเตือน
    function viewerKeys(session) {
        var keys = [];
        [session.id, session.userId, session.technicianId, session.techId, session.accountId,
            session.code, session.username, session.studentId].forEach(function (v) { keys.push(lower(v)); });

        if (normRole(session.role) === "technician") {
            var roster = readJSON(KEY_TECH, []);
            if (Array.isArray(roster)) {
                var mine = uniq(keys);
                roster.forEach(function (item) {
                    if (!item || typeof item !== "object") return;
                    var ids = [item.id, item.userId, item.technicianId, item.techId, item.accountId,
                        item.code, item.username].map(lower).filter(Boolean);
                    if (ids.some(function (x) { return mine.indexOf(x) !== -1; })) {
                        keys = keys.concat(ids);
                    }
                });
            }
        }
        return uniq(keys);
    }

    function requestId(r) {
        return t(r.id) || t(r.repairId) || t(r.requestId) || t(r.jobId);
    }

    function requestCode(r) {
        return t(r.repairCode) || t(r.repairId) || t(r.jobNumber) || t(r.ticketNumber) || requestId(r);
    }

    function techKeysOfRequest(r) {
        return uniq([r.technicianId, r.assignedTechnicianId, r.assignedToId, r.techId,
            r.technicianUsername, r.assignedTechnicianUsername, r.assignedToUsername, r.techUsername]
            .map(lower));
    }

    function techNameOfRequest(r) {
        return t(r.technicianName) || t(r.assignedTechnicianName) || t(r.assignedToName) || t(r.techName);
    }

    function reporterKeysOfRequest(r) {
        return uniq([r.userId, r.reporterUserId, r.username, r.reporterUsername].map(lower));
    }

    function isDone(status) { return DONE_STATUSES.indexOf(t(status)) !== -1; }

    function partId(p) { return t(p.id) || t(p.partId) || t(p.code) || t(p.partCode); }
    function partName(p) { return t(p.name) || t(p.partName) || t(p.title) || partId(p); }
    function partQty(p) {
        var n = Number(p.quantity !== undefined ? p.quantity : p.stock);
        return isFinite(n) ? n : 0;
    }
    function partMin(p) {
        var n = Number(p.minStock !== undefined ? p.minStock : p.minimumStock);
        return isFinite(n) && n >= 0 ? n : 0;
    }

    // ---------------------------------------------------
    // storage ของแจ้งเตือน
    // ---------------------------------------------------
    function loadNotifications() {
        var list = readJSON(KEY_NOTI, []);
        return Array.isArray(list) ? list : null;
    }

    function genId() {
        return "NT-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
    }

    // เพิ่มแจ้งเตือนหลายรายการในครั้งเดียว (อ่านสดก่อนเขียน + กันซ้ำด้วย dedupeKey)
    function addNotifications(items) {
        if (!items.length) return 0;
        var list = loadNotifications();
        if (list === null) return 0; // ข้อมูลเสีย ห้ามเขียนทับ

        var exist = {};
        list.forEach(function (n) { if (n && n.dedupeKey) exist[n.dedupeKey] = 1; });

        var added = 0;
        var now = new Date().toISOString();
        items.forEach(function (n) {
            if (n.dedupeKey && exist[n.dedupeKey]) return;
            if (n.dedupeKey) exist[n.dedupeKey] = 1;
            list.push({
                id: genId(),
                recipientRole: n.recipientRole,
                recipientKeys: n.recipientKeys || [],
                type: n.type,
                title: n.title,
                message: n.message,
                repairId: n.repairId || "",
                link: n.link || "",
                dedupeKey: n.dedupeKey || "",
                read: false,
                readAt: "",
                createdAt: now
            });
            added++;
        });

        if (!added) return 0;

        if (list.length > MAX_ITEMS) {
            // ตัดรายการที่อ่านแล้วและเก่าที่สุดก่อน
            var over = list.length - MAX_ITEMS;
            var kept = [];
            list.forEach(function (n) {
                if (over > 0 && n.read) { over--; return; }
                kept.push(n);
            });
            list = kept.slice(-MAX_ITEMS);
        }

        writeJSON(KEY_NOTI, list);
        return added;
    }

    // ---------------------------------------------------
    // ปลายทางเมื่อกดแจ้งเตือน (ตาม Role)
    // ---------------------------------------------------
    var LINKS = {
        newRequest: { staff: "requests-staff.html", admin: "repairs-admin.html" },
        assigned: { technician: "jobs-technician.html", staff: "tracking-staff.html", admin: "repairs-admin.html" },
        status: {
            staff: "tracking-staff.html", admin: "repairs-admin.html", technician: "tracking-technician.html",
            user: "tracking-user.html", student: "tracking-student.html"
        },
        withdrawal: { staff: "parts-staff.html", admin: "parts-admin.html" },
        lowStock: { staff: "parts-staff.html", admin: "parts-admin.html" }
    };

    // ---------------------------------------------------
    // snapshot
    // ---------------------------------------------------
    function loadSettings() {
        // ถ้าไม่มีค่าเดิมให้เริ่มด้วย object ว่างได้
        // แต่ถ้ามีข้อมูลผิดรูปแบบ/เป็น array ให้หยุด เพื่อไม่เขียนทับข้อมูลเดิม
        var raw = null;
        try { raw = localStorage.getItem(KEY_SETTINGS); } catch (e) { return null; }
        if (raw === null) return {};
        var s;
        try { s = JSON.parse(raw); } catch (e) {
            console.error("[RepairSystem Notify] อ่าน " + KEY_SETTINGS + " ไม่สำเร็จ", e);
            return null;
        }
        if (!s || typeof s !== "object" || Array.isArray(s)) {
            console.error("[RepairSystem Notify] " + KEY_SETTINGS + " มีรูปแบบไม่ถูกต้อง หยุดเขียนทับ");
            return null;
        }
        return s;
    }

    function buildSnapshot(requests, parts, wds) {
        var snap = { requests: {}, parts: {}, withdrawals: [], at: new Date().toISOString() };
        requests.forEach(function (r) {
            if (!r || typeof r !== "object") return;
            var id = requestId(r);
            if (!id) return;
            snap.requests[id] = { status: t(r.status), tech: techKeysOfRequest(r).join("|") };
        });
        parts.forEach(function (p) {
            if (!p || typeof p !== "object") return;
            var id = partId(p);
            if (!id) return;
            snap.parts[id] = { qty: partQty(p), min: partMin(p) };
        });
        wds.forEach(function (w) { if (w && w.id) snap.withdrawals.push(String(w.id)); });
        return snap;
    }

    // ---------------------------------------------------
    // สแกนการเปลี่ยนแปลง -> สร้างแจ้งเตือน
    // ---------------------------------------------------
    var scanning = false;

    function scan() {
        if (scanning) return;
        scanning = true;
        try {
            var requests = readJSON(KEY_REQ, []);
            var parts = readJSON(KEY_PARTS, []);
            var wds = readJSON(KEY_WD, []);
            var settings = loadSettings();

            // ข้อมูลใดอ่านไม่ได้ -> หยุด ไม่เดา ไม่เขียนทับ
            if (!Array.isArray(requests) || !Array.isArray(parts) || !Array.isArray(wds) || settings === null) return;

            var prev = settings.notifSnapshot;
            var next = buildSnapshot(requests, parts, wds);
            var out = [];

            if (!prev || typeof prev !== "object") {
                // ตั้งฐานครั้งแรก: ไม่แจ้งย้อนหลัง ยกเว้นอะไหล่ที่ต่ำกว่าขั้นต่ำอยู่แล้ว
                parts.forEach(function (p) {
                    if (!p || typeof p !== "object") return;
                    var id = partId(p);
                    if (!id) return;
                    var q = partQty(p), m = partMin(p);
                    if (q <= m) pushLowStock(out, p, id, q, m);
                });
            } else {
                diffRequests(out, prev.requests || {}, requests);
                diffWithdrawals(out, prev.withdrawals || [], wds);
                diffParts(out, prev.parts || {}, parts);
            }

            addNotifications(out);

            // อัปเดต snapshot (อ่าน settings สดอีกครั้งเพื่อไม่ทับค่าอื่น)
            var fresh = loadSettings();
            if (fresh !== null) {
                fresh.notifSnapshot = next;
                writeJSON(KEY_SETTINGS, fresh);
            }
        } catch (e) {
            console.error("[RepairSystem Notify] scan ผิดพลาด", e);
        } finally {
            scanning = false;
        }
    }

    function staffAdmin(out, base) {
        ["staff", "admin"].forEach(function (role) {
            var o = {};
            for (var k in base) o[k] = base[k];
            o.recipientRole = role;
            o.dedupeKey = base.dedupeKey + ":" + role;
            o.link = (base.linkMap && base.linkMap[role]) || "";
            delete o.linkMap;
            out.push(o);
        });
    }

    function diffRequests(out, prevReq, requests) {
        requests.forEach(function (r) {
            if (!r || typeof r !== "object") return;
            var id = requestId(r);
            if (!id) return;

            var code = requestCode(r);
            var status = t(r.status);
            var techKeys = techKeysOfRequest(r);
            var techStr = techKeys.join("|");
            var before = prevReq[id];

            // 1) งานใหม่
            if (!before) {
                staffAdmin(out, {
                    type: "new_request",
                    title: "มีรายการแจ้งซ่อมใหม่",
                    message: "งาน " + code + (t(r.deviceName) ? " (" + t(r.deviceName) + ")" : "") +
                        " แจ้งโดย " + (t(r.reporterName) || t(r.reporter) || "ผู้ใช้งาน"),
                    repairId: id,
                    dedupeKey: "new:" + id,
                    linkMap: LINKS.newRequest
                });
                return;
            }

            // 2) มอบหมาย / เปลี่ยนช่าง
            if (techStr && techStr !== before.tech) {
                var tname = techNameOfRequest(r) || "ช่าง";
                out.push({
                    recipientRole: "technician", recipientKeys: techKeys,
                    type: "assigned", title: "คุณได้รับมอบหมายงานใหม่",
                    message: "งาน " + code + (t(r.deviceName) ? " (" + t(r.deviceName) + ")" : "") + " ถูกมอบหมายให้คุณ",
                    repairId: id, link: LINKS.assigned.technician,
                    dedupeKey: "assign:" + id + ":" + techStr
                });
                var rk = reporterKeysOfRequest(r);
                if (rk.length) {
                    out.push({
                        recipientRole: normRole(r.reporterRole || r.reporterType || r.userType) === "student" ? "student" : "user",
                        recipientKeys: rk, type: "assigned_info", title: "งานซ่อมของคุณมีช่างรับผิดชอบแล้ว",
                        message: "งาน " + code + " มอบหมายให้ " + tname + " แล้ว", repairId: id,
                        link: normRole(r.reporterRole || r.reporterType || r.userType) === "student" ? LINKS.status.student : LINKS.status.user,
                        dedupeKey: "assigninfo:" + id + ":" + techStr
                    });
                }
                staffAdmin(out, {
                    type: "assigned_info", title: "มอบหมายงานช่างแล้ว",
                    message: "งาน " + code + " มอบหมายให้ " + tname,
                    repairId: id, dedupeKey: "assigninfo:" + id + ":" + techStr, linkMap: LINKS.assigned
                });
            }

            // 3) สถานะเปลี่ยน
            if (status && status !== before.status) {
                var doneNow = isDone(status);
                var tn = techNameOfRequest(r);
                var msg = "งาน " + code + " เปลี่ยนสถานะเป็น \"" + status + "\"" + (tn ? " โดย " + tn : "");
                var type = doneNow ? "repair_done" : "status_update";
                var title = doneNow ? "ซ่อมเสร็จแล้ว" : "ช่างอัปเดตสถานะงานซ่อม";
                var dk = (doneNow ? "done:" : "status:") + id + ":" + status;

                staffAdmin(out, {
                    type: type, title: title, message: msg, repairId: id, dedupeKey: dk, linkMap: LINKS.status
                });

                var rk2 = reporterKeysOfRequest(r);
                if (rk2.length) {
                    var rrole = normRole(r.reporterRole || r.reporterType || r.userType) === "student" ? "student" : "user";
                    out.push({
                        recipientRole: rrole, recipientKeys: rk2, type: type, title: title,
                        message: msg, repairId: id, link: LINKS.status[rrole], dedupeKey: dk + ":reporter"
                    });
                }
            }
        });
    }

    function diffWithdrawals(out, prevIds, wds) {
        var seen = {};
        prevIds.forEach(function (x) { seen[x] = 1; });
        wds.forEach(function (w) {
            if (!w || !w.id || seen[String(w.id)]) return;
            staffAdmin(out, {
                type: "withdrawal", title: "มีการเบิกอะไหล่",
                message: (t(w.technicianName) || t(w.withdrawnBy) || "ช่าง") + " เบิก " + (t(w.partName) || "อะไหล่") +
                    " จำนวน " + (Number(w.quantity) || 0) + " " + (t(w.unit) || "ชิ้น") +
                    (t(w.repairCode) ? " สำหรับงาน " + t(w.repairCode) : ""),
                repairId: t(w.repairRequestId) || t(w.repairJobId),
                dedupeKey: "wd:" + w.id, linkMap: LINKS.withdrawal
            });
        });
    }

    function pushLowStock(out, p, id, q, m) {
        var empty = q <= 0;
        staffAdmin(out, {
            type: "low_stock",
            title: empty ? "อะไหล่หมดสต็อก" : "อะไหล่ใกล้หมด",
            message: partName(p) + " เหลือ " + q + " " + (t(p.unit) || "ชิ้น") + " (ขั้นต่ำ " + m + ")",
            repairId: "", dedupeKey: "low:" + id + ":" + (empty ? "empty" : "low") + ":" + q,
            linkMap: LINKS.lowStock
        });
    }

    function diffParts(out, prevParts, parts) {
        parts.forEach(function (p) {
            if (!p || typeof p !== "object") return;
            var id = partId(p);
            if (!id) return;
            var q = partQty(p), m = partMin(p);
            var before = prevParts[id];
            if (!before) return;
            var wasLow = before.qty <= before.min;
            var isLow = q <= m;
            var wasEmpty = before.qty <= 0;
            var isEmpty = q <= 0;
            // แจ้งเมื่อ "ข้ามเส้น" เข้าสู่ภาวะใกล้หมด หรือหมดสต็อก เท่านั้น (กันแจ้งซ้ำ)
            if ((isLow && !wasLow) || (isEmpty && !wasEmpty)) pushLowStock(out, p, id, q, m);
        });
    }

    // ---------------------------------------------------
    // ดึงแจ้งเตือนของผู้ใช้ปัจจุบัน
    // ---------------------------------------------------
    function mineFor(session, list) {
        var role = normRole(session.role);
        var keys = viewerKeys(session);
        return list.filter(function (n) {
            if (!n || normRole(n.recipientRole) !== role) return false;
            var rk = Array.isArray(n.recipientKeys) ? n.recipientKeys : [];
            if (!rk.length) return role === "admin" || role === "staff";
            return rk.some(function (k) { return keys.indexOf(lower(k)) !== -1; });
        });
    }

    function getMine() {
        var s = getSession();
        var list = loadNotifications();
        if (!s || !list) return [];
        return mineFor(s, list).sort(function (a, b) {
            return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        });
    }

    function unreadCount() {
        return getMine().filter(function (n) { return !n.read; }).length;
    }

    function markRead(ids, value) {
        var list = loadNotifications();
        if (!list) return;
        var set = {}; ids.forEach(function (i) { set[i] = 1; });
        var now = new Date().toISOString();
        var changed = false;
        list.forEach(function (n) {
            if (n && set[n.id] && n.read !== value) {
                n.read = value; n.readAt = value ? now : ""; changed = true;
            }
        });
        if (changed) writeJSON(KEY_NOTI, list);
    }

    function markAllRead() {
        markRead(getMine().filter(function (n) { return !n.read; }).map(function (n) { return n.id; }), true);
    }

    function openNotification(n) {
        markRead([n.id], true);
        if (n.repairId) {
            try { localStorage.setItem("selectedRepairId", n.repairId); } catch (e) { /* ignore */ }
        }
        if (n.link) window.location.href = n.link;
        else render();
    }

    // ---------------------------------------------------
    // UI
    // ---------------------------------------------------
    var ICONS = {
        new_request: "fa-inbox", assigned: "fa-user-gear", assigned_info: "fa-user-check",
        status_update: "fa-arrows-rotate", repair_done: "fa-circle-check",
        withdrawal: "fa-boxes-packing", low_stock: "fa-triangle-exclamation"
    };

    var CSS = "" +
        ".fxn-wrap{position:relative;display:inline-flex;align-items:center;margin-right:12px;font-family:inherit}" +
        ".fxn-btn{position:relative;width:42px;height:42px;border-radius:12px;border:1px solid #e2e8f0;background:#fff;color:#334155;cursor:pointer;font-size:17px;display:inline-flex;align-items:center;justify-content:center}" +
        ".fxn-btn:hover{background:#f1f5f9}" +
        ".fxn-badge{position:absolute;top:-6px;right:-6px;min-width:19px;height:19px;padding:0 5px;border-radius:10px;background:#ef4444;color:#fff;font-size:11px;font-weight:700;display:none;align-items:center;justify-content:center;line-height:1}" +
        ".fxn-panel{position:absolute;top:50px;right:0;width:360px;max-width:92vw;background:#fff;border:1px solid #e2e8f0;border-radius:14px;box-shadow:0 12px 32px rgba(15,23,42,.18);z-index:10000;display:none;overflow:hidden}" +
        ".fxn-panel.open{display:block}" +
        ".fxn-head{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-bottom:1px solid #eef2f7;font-weight:700;color:#0f172a}" +
        ".fxn-link{background:none;border:none;color:#2563eb;cursor:pointer;font-size:12px;padding:0;font-family:inherit}" +
        ".fxn-list{max-height:380px;overflow:auto}" +
        ".fxn-item{display:flex;gap:10px;padding:11px 14px;border-bottom:1px solid #f1f5f9;cursor:pointer;text-align:left;background:#fff;width:100%;border-left:0;border-right:0;border-top:0;font-family:inherit}" +
        ".fxn-item:hover{background:#f8fafc}" +
        ".fxn-item.unread{background:#eff6ff}" +
        ".fxn-ico{flex:0 0 34px;height:34px;border-radius:10px;background:#e0e7ff;color:#3730a3;display:flex;align-items:center;justify-content:center}" +
        ".fxn-item.low_stock .fxn-ico{background:#fee2e2;color:#b91c1c}" +
        ".fxn-item.repair_done .fxn-ico{background:#dcfce7;color:#166534}" +
        ".fxn-body{min-width:0;flex:1}" +
        ".fxn-title{font-size:13px;font-weight:700;color:#0f172a}" +
        ".fxn-msg{font-size:12.5px;color:#475569;margin-top:2px;word-break:break-word}" +
        ".fxn-time{font-size:11px;color:#94a3b8;margin-top:3px}" +
        ".fxn-dot{width:8px;height:8px;border-radius:50%;background:#2563eb;flex:0 0 8px;margin-top:6px}" +
        ".fxn-empty{padding:28px 14px;text-align:center;color:#94a3b8;font-size:13px}" +
        ".fxn-foot{padding:10px 14px;text-align:center;border-top:1px solid #eef2f7}" +
        ".fxn-modal{position:fixed;inset:0;background:rgba(15,23,42,.5);z-index:10001;display:none;align-items:center;justify-content:center;padding:16px}" +
        ".fxn-modal.open{display:flex}" +
        ".fxn-box{background:#fff;border-radius:16px;width:560px;max-width:100%;max-height:86vh;display:flex;flex-direction:column;overflow:hidden}" +
        ".fxn-tabs{display:flex;gap:8px;padding:10px 14px;border-bottom:1px solid #eef2f7}" +
        ".fxn-tab{border:1px solid #e2e8f0;background:#fff;border-radius:999px;padding:5px 14px;font-size:12.5px;cursor:pointer;font-family:inherit}" +
        ".fxn-tab.on{background:#2563eb;color:#fff;border-color:#2563eb}" +
        ".fxn-floating{position:fixed;top:14px;right:18px;z-index:9999}";

    var ui = {};
    var filterMode = "all";

    function timeText(iso) {
        var d = new Date(iso);
        if (isNaN(d.getTime())) return "";
        var diff = Math.floor((Date.now() - d.getTime()) / 1000);
        if (diff < 60) return "เมื่อสักครู่";
        if (diff < 3600) return Math.floor(diff / 60) + " นาทีที่แล้ว";
        if (diff < 86400) return Math.floor(diff / 3600) + " ชั่วโมงที่แล้ว";
        return d.toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" });
    }

    function itemHTML(n) {
        return '<button type="button" class="fxn-item ' + esc(n.type) + (n.read ? "" : " unread") + '" data-id="' + esc(n.id) + '">' +
            '<span class="fxn-ico"><i class="fa-solid ' + (ICONS[n.type] || "fa-bell") + '"></i></span>' +
            '<span class="fxn-body"><div class="fxn-title">' + esc(n.title) + '</div>' +
            '<div class="fxn-msg">' + esc(n.message) + '</div>' +
            '<div class="fxn-time">' + esc(timeText(n.createdAt)) + '</div></span>' +
            (n.read ? "" : '<span class="fxn-dot"></span>') + '</button>';
    }

    function bindItems(root, mine) {
        root.querySelectorAll(".fxn-item").forEach(function (el) {
            el.addEventListener("click", function () {
                var n = mine.filter(function (x) { return x.id === el.getAttribute("data-id"); })[0];
                if (n) openNotification(n);
            });
        });
    }

    function render() {
        if (!ui.btn) return;
        var mine = getMine();
        var unread = mine.filter(function (n) { return !n.read; }).length;

        ui.badge.style.display = unread ? "inline-flex" : "none";
        ui.badge.textContent = unread > 99 ? "99+" : String(unread);

        var recent = mine.slice(0, 8);
        ui.list.innerHTML = recent.length
            ? recent.map(itemHTML).join("")
            : '<div class="fxn-empty"><i class="fa-regular fa-bell-slash"></i><br>ยังไม่มีการแจ้งเตือน</div>';
        bindItems(ui.list, mine);

        if (ui.modal.classList.contains("open")) renderHistory(mine);
    }

    function renderHistory(mine) {
        mine = mine || getMine();
        var shown = filterMode === "unread" ? mine.filter(function (n) { return !n.read; }) : mine;
        ui.histList.innerHTML = shown.length
            ? shown.map(itemHTML).join("")
            : '<div class="fxn-empty">ไม่มีรายการ</div>';
        bindItems(ui.histList, mine);
        ui.tabs.forEach(function (tb) { tb.classList.toggle("on", tb.getAttribute("data-f") === filterMode); });
    }

    function mount() {
        var session = getSession();
        if (!session) return;
        if (!document.body) return;

        var st = document.createElement("style");
        st.textContent = CSS;
        document.head.appendChild(st);

        var wrap = document.createElement("div");
        wrap.className = "fxn-wrap";
        wrap.innerHTML =
            '<button type="button" class="fxn-btn" id="fxnBtn" aria-label="การแจ้งเตือน" title="การแจ้งเตือน">' +
            '<i class="fa-regular fa-bell"></i><span class="fxn-badge" id="fxnBadge">0</span></button>' +
            '<div class="fxn-panel" id="fxnPanel">' +
            '<div class="fxn-head"><span>การแจ้งเตือน</span><button type="button" class="fxn-link" id="fxnReadAll">อ่านทั้งหมดแล้ว</button></div>' +
            '<div class="fxn-list" id="fxnList"></div>' +
            '<div class="fxn-foot"><button type="button" class="fxn-link" id="fxnHistory">ดูประวัติการแจ้งเตือนทั้งหมด</button></div></div>';

        var host = document.querySelector(".topbar-right");
        if (host) host.insertBefore(wrap, host.firstChild);
        else { wrap.classList.add("fxn-floating"); document.body.appendChild(wrap); }

        var modal = document.createElement("div");
        modal.className = "fxn-modal";
        modal.innerHTML =
            '<div class="fxn-box"><div class="fxn-head"><span>ประวัติการแจ้งเตือน</span>' +
            '<span><button type="button" class="fxn-link" id="fxnReadAll2">อ่านทั้งหมดแล้ว</button> &nbsp; ' +
            '<button type="button" class="fxn-link" id="fxnClose" style="color:#64748b">ปิด</button></span></div>' +
            '<div class="fxn-tabs"><button type="button" class="fxn-tab on" data-f="all">ทั้งหมด</button>' +
            '<button type="button" class="fxn-tab" data-f="unread">ยังไม่อ่าน</button></div>' +
            '<div class="fxn-list" id="fxnHistList" style="max-height:none;flex:1"></div></div>';
        document.body.appendChild(modal);

        ui.btn = wrap.querySelector("#fxnBtn");
        ui.badge = wrap.querySelector("#fxnBadge");
        ui.panel = wrap.querySelector("#fxnPanel");
        ui.list = wrap.querySelector("#fxnList");
        ui.modal = modal;
        ui.histList = modal.querySelector("#fxnHistList");
        ui.tabs = Array.prototype.slice.call(modal.querySelectorAll(".fxn-tab"));

        ui.btn.addEventListener("click", function (e) {
            e.stopPropagation();
            ui.panel.classList.toggle("open");
            render();
        });
        document.addEventListener("click", function (e) {
            if (!wrap.contains(e.target)) ui.panel.classList.remove("open");
        });
        wrap.querySelector("#fxnReadAll").addEventListener("click", function () { markAllRead(); render(); });
        modal.querySelector("#fxnReadAll2").addEventListener("click", function () { markAllRead(); render(); });
        wrap.querySelector("#fxnHistory").addEventListener("click", function () {
            ui.panel.classList.remove("open");
            modal.classList.add("open");
            renderHistory();
        });
        modal.querySelector("#fxnClose").addEventListener("click", function () { modal.classList.remove("open"); });
        modal.addEventListener("click", function (e) { if (e.target === modal) modal.classList.remove("open"); });
        ui.tabs.forEach(function (tb) {
            tb.addEventListener("click", function () { filterMode = tb.getAttribute("data-f"); renderHistory(); });
        });

        render();
    }

    // ---------------------------------------------------
    // เริ่มทำงาน: สแกนตอนโหลด / เมื่อข้อมูลเปลี่ยน / ทุก 3 วินาที
    // ---------------------------------------------------
    var WATCH = {}; WATCH[KEY_REQ] = 1; WATCH[KEY_PARTS] = 1; WATCH[KEY_WD] = 1;
    var timer = null;

    function schedule() {
        clearTimeout(timer);
        timer = setTimeout(function () { scan(); render(); }, 60);
    }

    try {
        var rawSet = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
            var r = rawSet.apply(this, arguments);
            if (this === window.localStorage && WATCH[k]) schedule();
            return r;
        };
    } catch (e) { /* ignore */ }

    function start() {
        if (!getSession()) return; // หน้า login / ยังไม่ล็อกอิน ไม่ทำอะไร
        scan();
        mount();
        window.addEventListener("storage", function (e) {
            if (!e.key || WATCH[e.key]) scan();
            if (!e.key || e.key === KEY_NOTI) render();
        });
        setInterval(function () { scan(); render(); }, 3000);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();

    window.FixItNotify = {
        scan: scan,
        getMine: getMine,
        unreadCount: unreadCount,
        markAllRead: markAllRead,
        _internals: { addNotifications: addNotifications, mineFor: mineFor, viewerKeys: viewerKeys }
    };
})();
