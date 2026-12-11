import express from 'express'
import { fileURLToPath } from 'node:url'
import { createApp } from './app.js'
import { openDatabase } from './database.js'

const uri = process.env.MONGODB_URI
const db = await openDatabase(uri, fileURLToPath(new URL('./hrms.local.json', import.meta.url)))
const app = createApp(db)
app.use(express.static(fileURLToPath(new URL('../frontend/dist', import.meta.url))))
const port = Number(process.env.PORT || 3000)
app.listen(port, '127.0.0.1', () => {
  console.log('Open http://127.0.0.1:' + port, uri ? '(MongoDB)' : '(local file)')
})
