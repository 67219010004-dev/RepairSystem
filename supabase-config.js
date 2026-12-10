/* RepairSystem - ตั้งค่า Supabase
   ใส่ "Publishable key" (ขึ้นต้นด้วย sb_publishable_ ...) แทนข้อความด้านล่าง
   ห้ามใส่ secret key หรือ service_role key ลงในไฟล์นี้เด็ดขาด เพราะไฟล์นี้เปิดดูได้โดยทุกคน */
window.SUPABASE_CONFIG = {
    url: "https://ejzcfsdnzylwjkmnktio.supabase.co",
    key: "PASTE_PUBLISHABLE_KEY_HERE"
};
