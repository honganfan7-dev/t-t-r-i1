# ELYSIA – Thế Giới Nhỏ Bé

Game nhập vai phiêu lưu kết hợp Idle 3D phong cách Stylized Cozy chạy trực tiếp trên trình duyệt, xây dựng bằng React, TypeScript, Three.js, Zustand, Tailwind CSS và Dexie (IndexedDB).

## Tính năng chính

- **3 khu vực 3D liên thông:** Làng Thiên Đường (*Haven*), Rừng Thì Thầm (*Whispering Forest*) và Hang Pha Lê (*Crystal Cave*).
- **Chiến đấu & Cộng hưởng Nguyên tố:** Đòn đánh combo 3 nhịp, kỹ năng Hỏa / Thủy / Phong / Lôi / Thổ cùng các phản ứng nguyên tố (*Bão Băng*, *Vụ Nổ Hơi Nước*, *Lốc Xoáy Lửa*, *Điện Cảm*, *Quá Tải*, *Kết Tinh*) và chế độ Tự Đánh hỗ trợ.
- **Vòng lặp Cozy RPG khép kín:** Thu thập tài nguyên, câu cá, trồng thảo dược tại Vườn Mira, rèn trang bị tại Bàn Rèn, giao dịch cùng Finn, nâng cấp Cây Cổ Thụ Tâm Linh và đối đầu Boss Hộ Vệ Pha Lê.
- **Lưu trữ cục bộ:** Hệ thống tối đa 3 hồ sơ nhân vật lưu trên IndexedDB kèm chức năng xuất/nhập file sao lưu JSON.

## Cài đặt & Chạy cục bộ

```bash
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`.

## Build & Kiểm tra

```bash
npm run lint
npm run build
npx tsx --test src/game/*.test.ts src/db/*.test.ts src/engine/*.test.ts src/world/*.test.ts
```
