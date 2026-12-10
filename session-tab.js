/* =====================================================
   RepairSystem - SESSION PER TAB
   แยก "ผู้ที่ล็อกอินอยู่" (repairUser) ให้เป็นของแต่ละแท็บ
   เดิมเก็บใน localStorage ช่องเดียวทั้งเบราว์เซอร์ ทำให้พอล็อกอิน role อื่น
   ในอีกแท็บ แท็บที่เปิดค้างไว้จะถูกเด้งออกไปหน้า login
   ตอนนี้: การล็อกอินเก็บใน sessionStorage (แยกรายแท็บ)
           ข้อมูลอื่นทั้งหมด (อะไหล่ งานซ่อม ช่าง ฯลฯ) ยังแชร์ผ่าน localStorage เหมือนเดิม
   ต้องโหลดไฟล์นี้เป็นสคริปต์แรกของทุกหน้า
===================================================== */
(function () {
    const KEY = "repairUser";

    try {
        const proto = Storage.prototype;
        const rawGet = proto.getItem;
        const rawSet = proto.setItem;
        const rawRemove = proto.removeItem;

        proto.getItem = function (k) {
            if (this === window.localStorage && k === KEY) return rawGet.call(window.sessionStorage, KEY);
            return rawGet.call(this, k);
        };

        proto.setItem = function (k, v) {
            if (this === window.localStorage && k === KEY) return rawSet.call(window.sessionStorage, KEY, v);
            return rawSet.call(this, k, v);
        };

        proto.removeItem = function (k) {
            if (this === window.localStorage && k === KEY) return rawRemove.call(window.sessionStorage, KEY);
            return rawRemove.call(this, k);
        };

        // เก็บกวาด session เก่าที่ค้างอยู่ใน localStorage จากเวอร์ชันก่อน
        rawRemove.call(window.localStorage, KEY);
    } catch (e) {
        console.error("แยก session รายแท็บไม่สำเร็จ", e);
    }
})();
