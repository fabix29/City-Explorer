import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
// ATENȚIE: importul de mai jos trebuie să arate ca în server/index.js de la lucrarea 5
// (același fișier și același nume pentru pool-ul MariaDB). Schimbă-l dacă la tine e altfel.
import { pool } from '../db.js'

const router = Router()

// POST /api/auth/inregistrare
router.post('/inregistrare', async (req, res) => {
  const { email, parola } = req.body ?? {}

  if (typeof email !== 'string' || !email.includes('@')) {
    return res.status(400).json({ eroare: 'Emailul trebuie să conțină @.' })
  }
  if (typeof parola !== 'string' || parola.length < 8) {
    return res.status(400).json({ eroare: 'Parola trebuie să aibă cel puțin 8 caractere.' })
  }

  // La fișă, punctul 2, rândul 3: aici se schimbă temporar 10 în 12, apoi înapoi în 10.
  const hash = await bcrypt.hash(parola, 10)

  try {
    const [rezultat] = await pool.query(
      'INSERT INTO utilizatori (email, parola_hash) VALUES (?, ?)',
      [email, hash],
    )
    res.status(201).json({ id: String(rezultat.insertId), email })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ eroare: 'Există deja un cont cu acest email.' })
    }
    throw error // orice altceva ajunge la Express și devine 500
  }
})

// POST /api/auth/autentificare
router.post('/autentificare', async (req, res) => {
  const { email, parola } = req.body ?? {}
  const MESAJ = 'Email sau parolă greșite.' // același text pentru ambele feluri de eșec

  if (typeof email !== 'string' || typeof parola !== 'string') {
    return res.status(401).json({ eroare: MESAJ })
  }

  const [randuri] = await pool.query(
    'SELECT id, email, parola_hash FROM utilizatori WHERE email = ?',
    [email],
  )
  const utilizator = randuri[0]

  if (!utilizator) {
    return res.status(401).json({ eroare: MESAJ })
  }

  const corecta = await bcrypt.compare(parola, utilizator.parola_hash)
  if (!corecta) {
    return res.status(401).json({ eroare: MESAJ })
  }

  const token = jwt.sign(
    { sub: String(utilizator.id), email: utilizator.email },
    process.env.JWT_SECRET,
    { expiresIn: '2h' },
  )
  res.json({ token, email: utilizator.email })
})

export default router