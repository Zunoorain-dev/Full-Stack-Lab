// Student Management System - Express application (no auth, in-memory data)

import express from 'express';
import { db } from './db.js';
import studentsRouter from './routes/students.routes.js';
import teachersRouter from './routes/teachers.routes.js';
import attendanceRouter from './routes/attendance.routes.js';
import marksRouter from './routes/marks.routes.js';
import { errorHandler, notFoundRoute } from './lib/errors.js';

export function createApp() {
  const app = express();

  app.use(express.json({ limit: '100kb' }));

  // simple request logger (skipped while testing)
  if (process.env.NODE_ENV !== 'test') {
    app.use((req, res, next) => {
      const started = Date.now();
      res.on('finish', () => console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - started} ms)`));
      next();
    });
  }

  // CORS so a front end on another port can use the API
  app.use((req, res, next) => {
    res.set({
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  app.get('/', (req, res) => {
    res.json({
      success: true,
      data: {
        name: 'Student Management System API',
        storage: 'in-memory',
        records: {
          students: db.students.count(),
          teachers: db.teachers.count(),
          attendance: db.attendance.count(),
          marks: db.marks.count()
        },
        routes: {
          students: '/api/students  (+ /:id/attendance, /:id/marks, /:id/report-card)',
          teachers: '/api/teachers',
          attendance: '/api/attendance  (+ POST /bulk)',
          marks: '/api/marks  (+ GET /stats/:course)'
        }
      }
    });
  });

  app.get('/health', (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

  app.use('/api/students', studentsRouter);
  app.use('/api/teachers', teachersRouter);
  app.use('/api/attendance', attendanceRouter);
  app.use('/api/marks', marksRouter);

  app.use(notFoundRoute);
  app.use(errorHandler);
  return app;
}
