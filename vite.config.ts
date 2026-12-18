import { defineConfig } from 'vite'

// base './' ให้ไฟล์ใน dist เปิดได้จากโฟลเดอร์ย่อย เช่นบน itch.io
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 1500 } })
