/* =====================================================
   RepairSystem - SUPABASE SYNC
   ทำให้ข้อมูลที่เคยเก็บใน LocalStorage ถูกแชร์ข้ามเครื่องผ่าน Supabase
   - โหลดข้อมูลล่าสุดจาก Supabase ก่อนหน้าเว็บทำงาน
   - ทุกครั้งที่หน้าเว็บบันทึกข้อมูลที่แชร์ จะอัปโหลดขึ้น Supabase อัตโนมัติ
   - เช็กข้อมูลใหม่จากเครื่องอื่นทุก 5 วินาที
   ไม่ต้องแก้โค้ดหน้าอื่น แต่ต้องโหลดต่อจาก session-tab.js และก่อนสคริปต์อื่นๆ
   ตารางที่ใช้: public.app_data (ดู supabase-setup.sql)
===================================================== */
(function () {
    "use strict";

    const cfg = window.SUPABASE_CONFIG;
    if (!cfg || !cfg.key || cfg.key.indexOf("PASTE") === 0) {
        console.warn("[RepairSync] ยังไม่ได้ใส่ Supabase key ใน supabase-config.js ระบบจะใช้ LocalStorage ในเครื่องเท่านั้น");
        return;
    }

    // คีย์ที่แชร์ร่วมกันทุกเครื่อง (repairUser และ selectedRepairId เป็นของแต่ละแท็บ จึงไม่แชร์)
    const SHARED = [
        "repairRequests", "repairTechnicians", "repairWithdrawals", "repairParts",
        "registeredUsers", "repairSettings", "repairNotifications", "repairEquipment"
    ];
    const isShared = k => SHARED.indexOf(k) !== -1;

    const proto = Storage.prototype;
    const rawGet = proto.getItem;
    const rawSet = proto.setItem;
    const rawRemove = proto.removeItem;
    const ls = window.localStorage;

    const TABLE = cfg.url.replace(/\/+$/, "") + "/rest/v1/app_data";
    const baseHeaders = { apikey: cfg.key, "Content-Type": "application/json" };
    if (cfg.key.indexOf("eyJ") === 0) baseHeaders.Authorization = "Bearer " + cfg.key; // คีย์แบบ JWT เดิม

    const known = {};      // key -> เวลา updated_at (ms) ที่เครื่องนี้รู้
    const pending = {};    // key -> timer ของการอัปโหลดที่รออยู่

    const ms = t => (t ? new Date(t).getTime() : 0);
    const toLocal = value => JSON.stringify(value);

    // ---------- โหลดครั้งแรกแบบ synchronous ก่อนที่หน้าเว็บจะอ่านข้อมูล ----------
    function loadAllSync() {
        try {
            const x = new XMLHttpRequest();
            x.open("GET", TABLE + "?select=key,value,updated_at", false);
            Object.keys(baseHeaders).forEach(h => x.setRequestHeader(h, baseHeaders[h]));
            x.send();
            if (x.status !== 200) throw new Error("HTTP " + x.status + " " + x.responseText);
            return JSON.parse(x.responseText);
        } catch (e) {
            console.warn("[RepairSync] โหลดข้อมูลจาก Supabase ไม่สำเร็จ ใช้ข้อมูลในเครื่องแทน", e);
            return null;
        }
    }

    function applyRemote(row) {
        known[row.key] = ms(row.updated_at);
        if (row.value === null || row.value === undefined) rawRemove.call(ls, row.key);
        else rawSet.call(ls, row.key, toLocal(row.value));
    }

    // ---------- อัปโหลด ----------
    function push(key) {
        delete pending[key];
        let value = null;
        const raw = rawGet.call(ls, key);
        if (raw !== null) {
            try { value = JSON.parse(raw); } catch (e) { value = raw; }
        }
        const now = new Date();
        known[key] = now.getTime();

        fetch(TABLE + "?on_conflict=key", {
            method: "POST",
            headers: { ...baseHeaders, Prefer: "resolution=merge-duplicates,return=minimal" },
            body: JSON.stringify([{ key, value, updated_at: now.toISOString() }])
        }).then(res => {
            if (!res.ok) return res.text().then(t => { throw new Error("HTTP " + res.status + " " + t); });
        }).catch(e => console.warn("[RepairSync] อัปโหลด " + key + " ไม่สำเร็จ", e));
    }

    function schedulePush(key) {
        clearTimeout(pending[key]);
        pending[key] = setTimeout(() => push(key), 400);
    }

    // ---------- ดักการบันทึกข้อมูล ----------
    proto.setItem = function (k, v) {
        const r = rawSet.call(this, k, v);
        if (this === ls && isShared(k)) schedulePush(k);
        return r;
    };
    proto.removeItem = function (k) {
        const r = rawRemove.call(this, k);
        if (this === ls && isShared(k)) schedulePush(k);
        return r;
    };

    // ---------- เริ่มต้น ----------
    const rows = loadAllSync();
    if (rows) {
        const remoteKeys = {};
        rows.forEach(row => {
            if (!isShared(row.key)) return;
            remoteKeys[row.key] = true;
            applyRemote(row);
        });
        // คีย์ที่ยังไม่มีบน Supabase แต่มีในเครื่องนี้ ให้อัปโหลดขึ้นไปเป็นข้อมูลตั้งต้น
        SHARED.forEach(k => {
            if (!remoteKeys[k] && rawGet.call(ls, k) !== null) schedulePush(k);
        });
    }

    // ---------- เช็กข้อมูลใหม่จากเครื่องอื่น ----------
    let polling = false;
    function poll() {
        if (polling || document.hidden) return;
        polling = true;
        fetch(TABLE + "?select=key,updated_at", { headers: baseHeaders })
            .then(r => (r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status))))
            .then(list => {
                const changed = list.filter(row =>
                    isShared(row.key) && !pending[row.key] && ms(row.updated_at) > (known[row.key] || 0)
                );
                if (!changed.length) return;
                const keys = changed.map(r => r.key).join(",");
                return fetch(TABLE + "?select=key,value,updated_at&key=in.(" + keys + ")", { headers: baseHeaders })
                    .then(r => r.json())
                    .then(full => full.forEach(row => {
                        if (pending[row.key]) return; // เครื่องนี้เพิ่งแก้ไข ไม่ทับ
                        applyRemote(row);
                        try { window.dispatchEvent(new StorageEvent("storage", { key: row.key })); } catch (e) { /* ignore */ }
                    }));
            })
            .catch(e => console.warn("[RepairSync] เช็กข้อมูลใหม่ไม่สำเร็จ", e))
            .finally(() => { polling = false; });
    }
    setInterval(poll, 5000);
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("online", poll);

    // กันข้อมูลที่รออัปโหลดหายตอนปิดหน้า
    window.addEventListener("pagehide", () => Object.keys(pending).forEach(push));

    window.RepairSync = { shared: SHARED.slice(), pollNow: poll };
})();
