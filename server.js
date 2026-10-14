const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./database');
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('./swagger.json');
const fs = require('fs');

const app = express();
const port = process.env.PORT || 3003;

// Versión del build — se actualiza con cada deploy
const APP_VERSION = Date.now().toString();

app.use(cors());
app.use(express.json());

// API: nunca cachear
app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    next();
});

// Endpoint de versión para que el SW pueda detectar cambios
app.get('/version.json', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({ version: APP_VERSION });
});

// index.html: servir dinámicamente con datos pre-renderizados y versión inyectada
app.get('/', async (req, res) => {
    const htmlPath = path.join(__dirname, 'public', 'index.html');
    let html = fs.readFileSync(htmlPath, 'utf8');

    // Pre-renderizar datos actuales del ciclo directamente en el HTML
    try {
        const config = await db.get('SELECT * FROM configuracion LIMIT 1');
        if (config) {
            const today = new Date();
            const diaCorte = config.dia_corte;
            const y = today.getFullYear(), m = today.getMonth(), d = today.getDate();
            let dateInicio, dateFin;
            if (d >= diaCorte) {
                dateInicio = new Date(y, m, diaCorte);
                dateFin = new Date(y, m + 1, diaCorte - 1);
            } else {
                dateInicio = new Date(y, m - 1, diaCorte);
                dateFin = new Date(y, m, diaCorte - 1);
            }
            const fmt = dt => `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
            const fIni = fmt(dateInicio), fFin = fmt(dateFin);

            const startRow = await db.get('SELECT lectura FROM lecturas WHERE fecha <= ? ORDER BY fecha DESC LIMIT 1', [fIni]);
            const endRow = await db.get('SELECT lectura FROM lecturas WHERE fecha <= ? ORDER BY fecha DESC LIMIT 1', [fFin]);
            let consumo = (startRow && endRow) ? Math.max(0, endRow.lectura - startRow.lectura) : 0;

            const escalas = JSON.parse(config.escalas);
            let costo = 0, resto = consumo;
            for (const e of escalas) {
                if (resto <= 0) break;
                const tam = e.max !== null ? (e.min === 0 ? e.max : e.max - e.min + 1) : Infinity;
                const uso = Math.min(resto, tam);
                costo += uso * e.precio;
                resto -= uso;
            }

            html = html
                .replace(/>0<\/span>(\s*<small>kWh<\/small>)/, `>${consumo.toFixed(1)}</span>$1`)
                .replace(/<span id="txtCostoEstimado">0\.00<\/span>/, `<span id="txtCostoEstimado">${costo.toFixed(2)}</span>`)
                .replace(/<span id="txtRangoCiclo">-- \/ --<\/span>/, `<span id="txtRangoCiclo">${fIni} al ${fFin}</span>`);
        }
    } catch(e) { /* Si falla el pre-render, el JS del cliente lo actualizará */ }

    // Inyectar versión y anti-cache en assets críticos
    html = html
        .replace(/app\.js\?v=[^"']+/, `app.js?v=${APP_VERSION}`)
        .replace(/index\.css\?v=[^"']+/, `index.css?v=${APP_VERSION}`)
        .replace(/<\/head>/, `<script>window.APP_VERSION='${APP_VERSION}';</script></head>`);

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Surrogate-Control', 'no-store');
    res.setHeader('CDN-Cache-Control', 'no-store');
    res.send(html);
});

// Archivos estáticos JS/CSS: cachear solo 1 hora (se invalidan con ?v= en cada deploy)
// index:false para que GET / lo maneje el route handler dinámico de arriba
app.use(express.static(path.join(__dirname, 'public'), {
    index: false,
    setHeaders(res, filePath) {
        if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-store');
        } else if (filePath.endsWith('.js') || filePath.endsWith('.css')) {
            res.setHeader('Cache-Control', 'public, max-age=3600');
        }
    }
}));

// -----------------------------------------
// RUTAS API
// -----------------------------------------

// Documentación de la API Swagger
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// Endpoint del módulo Wiki
app.get('/api/wiki/prd', (req, res) => {
    try {
        const prdPath = path.join(__dirname, 'PRD.md');
        if (fs.existsSync(prdPath)) {
            const data = fs.readFileSync(prdPath, 'utf8');
            res.json({ status: 'ok', data });
        } else {
            res.status(404).json({ status: 'error', message: 'Documento no encontrado' });
        }
    } catch (err) {
        res.status(500).json({ status: 'error', error: err.message });
    }
});
// -----------------------------------------

// 1. Obtener Configuración
app.get('/api/configuracion', async (req, res) => {
    try {
        const config = await db.get('SELECT * FROM configuracion LIMIT 1');
        if (config) {
            config.escalas = JSON.parse(config.escalas);
            res.json({ status: 'ok', data: config });
        } else {
            res.status(404).json({ status: 'error', message: 'Configuración no encontrada' });
        }
    } catch (err) {
        res.status(500).json({ status: 'error', error: err.message });
    }
});

// 2. Actualizar Configuración
app.put('/api/configuracion', async (req, res) => {
    try {
        const { dia_corte, escalas } = req.body;
        if (!dia_corte || !escalas) {
            return res.status(400).json({ status: 'error', message: 'Faltan parámetros' });
        }
        
        await db.run('UPDATE configuracion SET dia_corte = ?, escalas = ? WHERE id = 1', [
            dia_corte,
            JSON.stringify(escalas)
        ]);
        
        res.json({ status: 'ok', message: 'Configuración actualizada con éxito' });
    } catch (err) {
        res.status(500).json({ status: 'error', error: err.message });
    }
});

// 3. Obtener todas las lecturas
app.get('/api/lecturas', async (req, res) => {
    try {
        const lecturas = await db.all('SELECT * FROM lecturas ORDER BY fecha ASC');
        res.json({ status: 'ok', data: lecturas });
    } catch (err) {
        res.status(500).json({ status: 'error', error: err.message });
    }
});

// Helper para recalcular consumos desde una fecha en adelante
async function recalcularDesde(fechaStr) {
    const prev = await db.get('SELECT lectura FROM lecturas WHERE fecha < ? ORDER BY fecha DESC LIMIT 1', [fechaStr]);
    let ultimaLectura = prev ? prev.lectura : 0;
    
    const filas = await db.all('SELECT id, lectura FROM lecturas WHERE fecha >= ? ORDER BY fecha ASC', [fechaStr]);
    for (let f of filas) {
        let nuevoConsumo = f.lectura - ultimaLectura;
        if (nuevoConsumo < 0) nuevoConsumo = 0;
        await db.run('UPDATE lecturas SET consumo = ? WHERE id = ?', [nuevoConsumo, f.id]);
        ultimaLectura = f.lectura;
    }
}

// 4. Registrar Lectura
app.post('/api/lectura', async (req, res) => {
    try {
        const { fecha, lectura } = req.body;
        if (!fecha || lectura === undefined) {
            return res.status(400).json({ status: 'error', message: 'Fecha y lectura requeridos' });
        }

        const numLectura = parseFloat(lectura);
        const exist = await db.get('SELECT id FROM lecturas WHERE fecha = ?', [fecha]);

        if (exist) {
            return res.status(400).json({ status: 'error', message: 'Ya existe una lectura para esta fecha. Usa el botón de editar (✏️) en la tabla inferior.' });
        } else {
            await db.run('INSERT INTO lecturas (fecha, lectura, consumo) VALUES (?, ?, 0)', [fecha, numLectura]);
        }

        await recalcularDesde(fecha);
        
        // Cargar lectura recién calculada para retornarla
        const row = await db.get('SELECT consumo FROM lecturas WHERE fecha = ?', [fecha]);

        res.json({ status: 'ok', consumo_calculado: row.consumo });

    } catch (err) {
        res.status(500).json({ status: 'error', error: err.message });
    }
});

// 4.5. Eliminar Lectura
app.delete('/api/lectura/:id', async (req, res) => {
    try {
        const id = req.params.id;
        const row = await db.get('SELECT fecha FROM lecturas WHERE id = ?', [id]);
        if (!row) return res.status(404).json({ status: 'error', message: 'Lectura no encontrada' });
        
        await db.run('DELETE FROM lecturas WHERE id = ?', [id]);
        await recalcularDesde(row.fecha);
        
        res.json({ status: 'ok', message: 'Lectura eliminada' });
    } catch (err) {
        res.status(500).json({ status: 'error', error: err.message });
    }
});

// 4.6. Editar Lectura (solo valor cantidad)
app.put('/api/lectura/:id', async (req, res) => {
    try {
        const id = req.params.id;
        const numLectura = parseFloat(req.body.lectura);
        
        if (isNaN(numLectura)) return res.status(400).json({ status: 'error', message: 'Lectura inválida' });

        const row = await db.get('SELECT fecha FROM lecturas WHERE id = ?', [id]);
        if (!row) return res.status(404).json({ status: 'error', message: 'Lectura no encontrada' });

        await db.run('UPDATE lecturas SET lectura = ? WHERE id = ?', [numLectura, id]);
        await recalcularDesde(row.fecha);

        res.json({ status: 'ok', message: 'Lectura editada' });
    } catch (err) {
        res.status(500).json({ status: 'error', error: err.message });
    }
});


// 5. Obtener Resumen
app.get('/api/resumen-ciclo', async (req, res) => {
    try {
        const { inicio, fin } = req.query;
        
        const config = await db.get('SELECT * FROM configuracion LIMIT 1');
        if (!config) return res.status(404).json({ status: 'error', message: 'Config no encontrada' });
        
        const diaCorte = config.dia_corte;
        const escalas = JSON.parse(config.escalas);

        let fechaInicioStr, fechaFinStr;

        if (inicio && fin && inicio !== 'undefined' && fin !== 'undefined') {
            fechaInicioStr = inicio;
            fechaFinStr = fin;
        } else {
            // Determinar fecha_inicio y fecha_fin del ciclo *actual*
            const today = new Date();
            const y = today.getFullYear();
            const m = today.getMonth();
            const d = today.getDate();

            let dateInicio, dateFin;

            if (d >= diaCorte) {
                dateInicio = new Date(y, m, diaCorte);
                dateFin = new Date(y, m + 1, diaCorte - 1);
            } else {
                dateInicio = new Date(y, m - 1, diaCorte);
                dateFin = new Date(y, m, diaCorte - 1);
            }

            const formatDate = (dateObj) => {
                const year = dateObj.getFullYear();
                const month = String(dateObj.getMonth() + 1).padStart(2, '0');
                const day = String(dateObj.getDate()).padStart(2, '0');
                return `${year}-${month}-${day}`;
            };

            fechaInicioStr = formatDate(dateInicio);
            fechaFinStr = formatDate(dateFin);
        }

        // Obtener lecturas en este rango
        // En lugar de sumar los consumos individualmente que podrían estar fuera de fecha,
        // tomamos la lectura del último día registrado en el ciclo MENOS la última lectura de ANTES del ciclo (o la primerísima del ciclo).
        const startReadingRow = await db.get('SELECT lectura FROM lecturas WHERE fecha <= ? ORDER BY fecha DESC LIMIT 1', [fechaInicioStr]);
        const endReadingRow = await db.get('SELECT lectura FROM lecturas WHERE fecha <= ? ORDER BY fecha DESC LIMIT 1', [fechaFinStr]);

        let consumoTotal = 0;
        
        if (startReadingRow && endReadingRow) {
            // El consumo del ciclo es la diferencia entre la lectura final y la inicial del periodo.
            // Ocasionalmente, si empieza sin lecturas anteriores, usamos 0 como base (asumiendo que startReadingRow es esa misma u omitimos).
            consumoTotal = endReadingRow.lectura - startReadingRow.lectura;
        } else if (endReadingRow && !startReadingRow) {
            // Solo hay lectura hacia el final, sin nada anterior
            consumoTotal = endReadingRow.lectura; 
            // O sumamos los consumos registrados en ese periodo
            const sumRow = await db.get('SELECT SUM(consumo) as total FROM lecturas WHERE fecha >= ? AND fecha <= ?', [fechaInicioStr, fechaFinStr]);
            consumoTotal = sumRow.total || 0;
        }

        // En caso que el total sea menor a 0 (errores de consistencia), cap a 0
        if (consumoTotal < 0) consumoTotal = 0;

        // Calcular costo
        let costoTotal = 0;
        let consumoRestante = consumoTotal;

        for (let escala of escalas) {
            const min = escala.min;
            const max = escala.max !== null ? escala.max : Infinity;
            const precio = escala.precio;

            if (consumoRestante > 0) {
                const rangoEscala = max - min + 1; // Ej: min 0, max 200 -> 200 - 0 = 200 de rango. (Usualmente la escala es "hasta 200")
                // Corrida: min 0, max 200 => cap 200.
                const gap = (escala.max !== null) ? (escala.max - escala.min + 1) : Infinity;
                
                // Si la escala dice {min:0, max:200}, asume un tamaño de 200. {min:201, max:300} -> tamaño de 100.
                let tamañoTramo;
                if (escala.min === 0) tamañoTramo = escala.max;
                else if (escala.max !== null) tamañoTramo = escala.max - escala.min + 1;
                else tamañoTramo = Infinity;

                if (consumoRestante >= tamañoTramo) {
                    costoTotal += tamañoTramo * precio;
                    consumoRestante -= tamañoTramo;
                } else {
                    costoTotal += consumoRestante * precio;
                    consumoRestante = 0;
                }
            }
        }

        res.json({
            status: 'ok',
            data: {
                fecha_inicio: fechaInicioStr,
                fecha_fin: fechaFinStr,
                consumo_total: consumoTotal,
                costo_estimado: costoTotal.toFixed(2)
            }
        });

    } catch (err) {
        res.status(500).json({ status: 'error', error: err.message });
    }
});

// 6. Restablecer Contador (borrar todas las lecturas)
app.delete('/api/reset/lecturas', async (req, res) => {
    try {
        await db.run('DELETE FROM lecturas');
        res.json({ status: 'ok', message: 'Todas las lecturas han sido eliminadas' });
    } catch (err) {
        res.status(500).json({ status: 'error', error: err.message });
    }
});

// 7. Restablecer Datos General (lecturas + config a valores por defecto)
app.delete('/api/reset/todo', async (req, res) => {
    try {
        await db.run('DELETE FROM lecturas');
        const defaultEscalas = JSON.stringify([
            { min: 0, max: 200, precio: 6.17 },
            { min: 201, max: 300, precio: 8.71 },
            { min: 301, max: 700, precio: 13.04 },
            { min: 701, max: null, precio: 13.26 }
        ]);
        await db.run('UPDATE configuracion SET dia_corte = 1, escalas = ? WHERE id = 1', [defaultEscalas]);
        res.json({ status: 'ok', message: 'Todos los datos han sido restablecidos' });
    } catch (err) {
        res.status(500).json({ status: 'error', error: err.message });
    }
});

// Iniciar servidor
app.listen(port, () => {
    console.log(`🚀 Panel Consumo Eléctrico corriendo en el puerto ${port}`);
});
