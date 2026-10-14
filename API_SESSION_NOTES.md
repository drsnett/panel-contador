# API Session Notes — Panel Contador

Uso: contexto operativo local para esta sesión. No mover a MEMORY.md.

## Base local
- Base URL: `http://127.0.0.1:3003`
- Intención del proyecto: consumir la API por IP local / loopback, no por el dominio público con Cloudflare.

## Endpoints confirmados

### 1) Obtener configuración
```bash
curl -s http://127.0.0.1:3003/api/configuracion
```

### 2) Actualizar configuración
```bash
curl -s -X PUT http://127.0.0.1:3003/api/configuracion \
  -H 'Content-Type: application/json' \
  -d '{
    "dia_corte": 12,
    "escalas": [
      {"min":0,"max":200,"precio":6.17},
      {"min":201,"max":300,"precio":8.71},
      {"min":301,"max":700,"precio":13.04},
      {"min":701,"max":null,"precio":13.26}
    ]
  }'
```

### 3) Obtener lecturas
```bash
curl -s http://127.0.0.1:3003/api/lecturas
```

### 4) Registrar lectura
```bash
curl -s -X POST http://127.0.0.1:3003/api/lectura \
  -H 'Content-Type: application/json' \
  -d '{"fecha":"2026-04-30","lectura":250}'
```

### 5) Editar lectura
```bash
curl -s -X PUT http://127.0.0.1:3003/api/lectura/31 \
  -H 'Content-Type: application/json' \
  -d '{"lectura":255}'
```

### 6) Eliminar lectura
```bash
curl -s -X DELETE http://127.0.0.1:3003/api/lectura/31
```

### 7) Resumen del ciclo actual
```bash
curl -s http://127.0.0.1:3003/api/resumen-ciclo
```

### 8) Resumen con rango explícito
```bash
curl -s 'http://127.0.0.1:3003/api/resumen-ciclo?inicio=2026-03-12&fin=2026-04-11'
```

### 9) PRD/Wiki local
```bash
curl -s http://127.0.0.1:3003/api/wiki/prd
```

## Reglas operativas para esta sesión
- Usar siempre `127.0.0.1:3003` salvo que Dev indique otra IP/puerto local.
- No usar `contador.drsnet.ovh` para pruebas funcionales de API.
- Antes de operaciones de escritura sensibles, confirmar el payload si puede afectar datos reales.
- Para pruebas de escritura, preferir fechas de prueba y limpiar después.
- No guardar esto en `MEMORY.md` ni en `memory/*.md`.

## Respuestas observadas
- `POST /api/lectura` sin datos → `{"status":"error","message":"Fecha y lectura requeridos"}`
- `PUT /api/lectura/:id` con lectura inválida → `{"status":"error","message":"Lectura inválida"}`
- `PUT/DELETE` a id no existente → `{"status":"error","message":"Lectura no encontrada"}`

## Nota
Este archivo es operativo y temporal. Puede borrarse cuando ya no haga falta.
