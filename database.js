const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'database.sqlite');

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error al conectar con la base de datos SQLite:', err.message);
    } else {
        console.log('Conectado a la base de datos SQLite.');
        db.run('PRAGMA foreign_keys = ON'); // Opcional, pero buena práctica
        initDb();
    }
});

function initDb() {
    db.serialize(() => {
        // Crear tabla de lecturas
        db.run(`CREATE TABLE IF NOT EXISTS lecturas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            fecha DATE UNIQUE NOT NULL,
            lectura REAL NOT NULL,
            consumo REAL NOT NULL
        )`);

        // Crear tabla de configuración
        db.run(`CREATE TABLE IF NOT EXISTS configuracion (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            dia_corte INTEGER NOT NULL,
            escalas TEXT NOT NULL
        )`);

        // Insertar configuración por defecto si no existe
        db.get('SELECT COUNT(*) AS count FROM configuracion', (err, row) => {
            if (err) {
                console.error(err);
                return;
            }
            if (row.count === 0) {
                const defaultEscalas = JSON.stringify([
                    { min: 0, max: 200, precio: 6.17 },
                    { min: 201, max: 300, precio: 8.71 },
                    { min: 301, max: 700, precio: 13.04 },
                    { min: 701, max: null, precio: 13.26 }
                ]);
                db.run('INSERT INTO configuracion (dia_corte, escalas) VALUES (?, ?)', [1, defaultEscalas], (err) => {
                    if (err) console.error('Error insertando config por defecto', err);
                    else console.log('Configuración por defecto insertada.');
                });
            }
        });
    });
}

// Funciones helper promitificadas para facilitar el uso en Express
const dbAsync = {
    get: (query, params = []) => {
        return new Promise((resolve, reject) => {
            db.get(query, params, (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    },
    all: (query, params = []) => {
        return new Promise((resolve, reject) => {
            db.all(query, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    },
    run: (query, params = []) => {
        return new Promise((resolve, reject) => {
            db.run(query, params, function(err) {
                if (err) reject(err);
                else resolve({ lastID: this.lastID, changes: this.changes });
            });
        });
    }
};

module.exports = dbAsync;
