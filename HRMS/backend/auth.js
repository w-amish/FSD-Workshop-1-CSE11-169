import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const deriveKey = promisify(scrypt)

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const key = await deriveKey(password, salt, 64)
  return salt + ':' + key.toString('hex')
}

export async function matches(password, stored) {
  const [salt, hash] = stored.split(':')
  const key = await deriveKey(password, salt, 64)
  return timingSafeEqual(key, Buffer.from(hash, 'hex'))
}
