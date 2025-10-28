
// =================================================================
//                      IMPORTS Y CONFIGURACIÓN
// =================================================================
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const path = require('path');
const { MercadoPagoConfig, Preference, Payment } = require('mercadopago');

const app = express();
// Cargar .env también desde /backend si no se encontró
if (!process.env.PORT && !process.env.MP_ACCESS_TOKEN) {
    try { require('dotenv').config({ path: path.join(__dirname, '.env') }); } catch(_) {}
}
// Intento adicional por si el .env está en la raíz del repo
if (!process.env.PORT && !process.env.MP_ACCESS_TOKEN) {
    try { require('dotenv').config({ path: path.join(__dirname, '..', '.env') }); } catch(_) {}
}

const PORT = process.env.PORT || 3000;
const MP_ACCESS_TOKEN = process.env.MP_ACCESS_TOKEN 
    || process.env.MERCADOPAGO_ACCESS_TOKEN 
    || process.env.ACCESS_TOKEN 
    || process.env.MP_TOKEN;
const PUBLIC_URL = process.env.PUBLIC_URL || process.env.PUBLIC_BASE_URL || process.env.BASE_URL || `http://localhost:${PORT}`; // fallback
const FRONTEND_URL = process.env.FRONTEND_URL || process.env.FRONTEND_BASE_URL || PUBLIC_URL; // para redirecciones del usuario (puede ser localhost)
const WEBHOOK_URL = process.env.WEBHOOK_URL || process.env.WEBHOOK_BASE_URL || PUBLIC_URL; // debe ser público (ngrok)

// Config Mercado Pago (SDK v2)
let mpClient = null;
if (MP_ACCESS_TOKEN) {
    mpClient = new MercadoPagoConfig({ accessToken: MP_ACCESS_TOKEN });
}

// Log de configuración MP (sin exponer secretos)
const tokenKey = process.env.MP_ACCESS_TOKEN ? 'MP_ACCESS_TOKEN'
    : process.env.MERCADOPAGO_ACCESS_TOKEN ? 'MERCADOPAGO_ACCESS_TOKEN'
    : process.env.ACCESS_TOKEN ? 'ACCESS_TOKEN'
    : process.env.MP_TOKEN ? 'MP_TOKEN' : null;
console.log(`[MP] configured=${!!MP_ACCESS_TOKEN} key=${tokenKey || 'none'} token_len=${MP_ACCESS_TOKEN ? MP_ACCESS_TOKEN.length : 0} public_url=${PUBLIC_URL}`);

// =================================================================
//                         MIDDLEWARES
// =================================================================
app.use(cors());
app.use(express.json());

// =================================================================
//                  SERVIR ARCHIVOS ESTÁTICOS/FRONTEND
// =================================================================
// Sirve los archivos estáticos desde la raíz del proyecto
app.use(express.static(path.join(__dirname, '..')));

// Ruta raíz para entregar la página principal
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'views', 'index_principal.html'));
});

// =================================================================
//                      CONEXIÓN A POSTGRESQL
// =================================================================
const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_DATABASE,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT,
});

// Verificación de la conexión a la base de datos
const checkDbConnection = async () => {
    try {
        await pool.query('SELECT NOW()');
        console.log('¡Conexión exitosa a la base de datos PostgreSQL!');
    } catch (err) {
        console.error('Error al conectar con la base de datos:', err.stack);
        process.exit(1);
    }
};

checkDbConnection();

// Crear tabla de contacto web si no existe
const ensureContactoWebTable = async () => {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS alfared.contacto_web (
                id_contacto SERIAL PRIMARY KEY,
                nombre VARCHAR(150) NOT NULL,
                email VARCHAR(150) NOT NULL,
                celular VARCHAR(30),
                mensaje TEXT NOT NULL,
                usuario_id INT REFERENCES alfared.usuarios(id_usuario) ON DELETE SET NULL,
                origen VARCHAR(50) DEFAULT 'web',
                fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);
    } catch (e) {
        console.error('No se pudo asegurar la tabla contacto_web:', e);
    }
};

ensureContactoWebTable();


// =================================================================
//                   MIDDLEWARES DE SEGURIDAD
// =================================================================

/**
 * Middleware para verificar el token JWT en rutas protegidas.
 */
const verifyToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Formato "Bearer TOKEN"

    if (!token) {
        return res.status(401).json({ success: false, error: 'Acceso denegado. No se proporcionó token.', code: 'NO_TOKEN' });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
        if (err) {
            return res.status(403).json({ success: false, error: 'Token inválido o expirado.', code: 'INVALID_TOKEN' });
        }
        req.user = decoded; // Agrega el payload del token al objeto request
        next();
    });
};

/**
 * Middleware para verificar roles de usuario.
 * @param {Array<string>} allowedRoles - Array de roles permitidos para la ruta.
 */
const checkRole = (allowedRoles) => {
    return (req, res, next) => {
        if (req.user && allowedRoles.includes(req.user.tipo)) {
            next();
        } else {
            res.status(403).json({ success: false, error: 'Acceso denegado. No tienes los permisos necesarios.', code: 'INSUFFICIENT_PERMISSIONS' });
        }
    };
};


// =================================================================
//                         RUTAS DE LA API
// =================================================================

const apiRouter = express.Router();
app.use('/api/alfared', apiRouter);
// --------------------------------------------------
// CONTACTO WEB (público)
// --------------------------------------------------
apiRouter.post('/contacto', async (req, res) => {
    const { nombre, email, celular, mensaje, usuario_id } = req.body || {};
    if (!nombre || !email || !mensaje) {
        return res.status(400).json({ success: false, error: 'nombre, email y mensaje son requeridos.', code: 'MISSING_FIELDS' });
    }
    try {
        const query = `INSERT INTO alfared.contacto_web (nombre, email, celular, mensaje, usuario_id) VALUES ($1, $2, $3, $4, $5) RETURNING id_contacto`;
        const result = await pool.query(query, [nombre, email, celular || null, mensaje, usuario_id || null]);
        res.status(201).json({ success: true, message: 'Contacto registrado', data: { id_contacto: result.rows[0].id_contacto } });
    } catch (error) {
        console.error('Error guardando contacto:', error);
        res.status(500).json({ success: false, error: 'Error interno del servidor.', code: 'DB_ERROR' });
    }
});

// ================================================================
// MERCADO PAGO: crear preferencia de pago para una factura
// ================================================================
apiRouter.post('/pagos/mercadopago/preferencia', async (req, res) => {
    try {
        if (!MP_ACCESS_TOKEN) {
            return res.status(500).json({ success: false, error: 'Falta MP_ACCESS_TOKEN en .env', code: 'MP_CONFIG_ERROR' });
        }
        const { factura_id } = req.body;
        if (!factura_id) {
            return res.status(400).json({ success: false, error: 'factura_id es requerido', code: 'MISSING_FIELDS' });
        }

        // Traer la factura
        const facturaRes = await pool.query('SELECT id_factura, usuario_id, monto, estado FROM alfared.facturas WHERE id_factura = $1', [factura_id]);
        if (facturaRes.rows.length === 0) {
            return res.status(404).json({ success: false, error: 'Factura no existe', code: 'NOT_FOUND' });
        }
        const factura = facturaRes.rows[0];
        if (factura.estado === 'PAGADA') {
            return res.status(400).json({ success: false, error: 'Factura ya pagada', code: 'ALREADY_PAID' });
        }

        const preference = {
            items: [
                {
                    id: String(factura.id_factura),
                    title: `Pago Factura #${factura.id_factura}`,
                    quantity: 1,
                    currency_id: 'COP',
                    unit_price: Number(factura.monto)
                }
            ],
            back_urls: {
                success: `${FRONTEND_URL}/views/pagos.html?paid=1`,
                failure: `${FRONTEND_URL}/views/pagos.html?paid=0`,
                pending: `${FRONTEND_URL}/views/pagos.html?paid=0`
            },
            auto_return: 'approved',
            notification_url: `${WEBHOOK_URL}/api/alfared/pagos/mercadopago/webhook`,
            statement_descriptor: 'ALFARED',
            external_reference: String(factura.id_factura)
        };

        const preferenceApi = new Preference(mpClient);
        const mpRes = await preferenceApi.create({ body: preference });
        const init_point = mpRes.init_point || mpRes.sandbox_init_point || (mpRes.body && (mpRes.body.init_point || mpRes.body.sandbox_init_point)) || null;
        return res.json({ success: true, data: { init_point } });
    } catch (error) {
        const details = error && error.response && error.response.body ? error.response.body : (error && error.message ? error.message : error);
        console.error('Error creando preferencia MP:', details);
        return res.status(500).json({ success: false, error: 'No se pudo crear la preferencia', details, code: 'MP_ERROR' });
    }
});

// Webhook de Mercado Pago
apiRouter.post('/pagos/mercadopago/webhook', express.json(), async (req, res) => {
    try {
        const { type, data } = req.body || {};
        const paymentId = (data && data.id) || req.query['data.id'] || req.query.id;
        if ((type === 'payment' || req.query.type === 'payment') && paymentId) {
            // Consultar detalle del pago
            const paymentApi = new Payment(mpClient);
            const payment = await paymentApi.get({ id: paymentId });
            const extRef = payment.external_reference || (payment.body && payment.body.external_reference);
            const status = payment.status || (payment.body && payment.body.status);

            if (extRef && status === 'approved') {
                const factura_id = parseInt(extRef, 10);
                const client = await pool.connect();
                try {
                    await client.query('BEGIN');
                    const amount = payment.transaction_amount || (payment.body && payment.body.transaction_amount) || null;
                    const pagoQuery = 'INSERT INTO alfared.pagos (factura_id, monto, metodo_pago, fecha_pago, estado) VALUES ($1, $2, $3, NOW(), \'COMPLETADO\')';
                    await client.query(pagoQuery, [factura_id, amount, 'mercadopago']);
                    await client.query('UPDATE alfared.facturas SET estado = \'PAGADA\' WHERE id_factura = $1', [factura_id]);
                    await client.query('COMMIT');
                } catch (e) {
                    await client.query('ROLLBACK');
                    console.error('Error confirmando pago MP:', e);
                } finally {
                    client.release();
                }
            }
        }
        res.sendStatus(200);
    } catch (error) {
        console.error('Webhook MP error:', error);
        res.sendStatus(200); // Evitar reintentos excesivos; logeamos
    }
});

// Página de retorno (opcional simple)
apiRouter.get('/pagos/mercadopago/retorno', (req, res) => {
    const { status } = req.query;
    const paid = status === 'success' || status === 'approved' || req.query.collection_status === 'approved';
    // Redirigir al frontend configurado (puede ser localhost)
    const redirectTo = `${FRONTEND_URL}/views/pagos.html?paid=${paid ? '1' : '0'}`;
    res.redirect(302, redirectTo);
});

// -------------------------
// RUTAS DE AUTENTICACIÓN
// -------------------------

// POST /api/alfared/auth/register
apiRouter.post('/auth/register', async (req, res) => {
    const { nombre, apellido, email, contrasena, rol_id } = req.body;

    if (!nombre || !apellido || !email || !contrasena || !rol_id) {
        return res.status(400).json({ success: false, error: 'Todos los campos son obligatorios.', code: 'MISSING_FIELDS' });
    }

    try {
        const salt = await bcrypt.genSalt(10);
        const contrasenaHash = await bcrypt.hash(contrasena, salt);

        const query = 'INSERT INTO alfared.usuarios (nombre, apellido, email, contrasena, rol_id) VALUES ($1, $2, $3, $4, $5) RETURNING id_usuario, email';
        const values = [nombre, apellido, email, contrasenaHash, rol_id];

        const result = await pool.query(query, values);

        res.status(201).json({
            success: true,
            message: 'Usuario registrado exitosamente.',
            data: result.rows[0]
        });

    } catch (error) {
        console.error('Error en el registro:', error);
        res.status(500).json({ success: false, error: 'Error interno del servidor.', code: 'DB_ERROR' });
    }
});

// POST /api/alfared/auth/login
apiRouter.post('/auth/login', async (req, res) => {
    const { email, contrasena } = req.body;

    if (!email || !contrasena) {
        return res.status(400).json({ success: false, error: 'Email y contraseña son obligatorios.', code: 'MISSING_CREDENTIALS' });
    }

    try {
        const query = `
            SELECT u.id_usuario, u.email, u.contrasena, r.nombre as rol_nombre
            FROM alfared.usuarios u
            JOIN alfared.roles r ON u.rol_id = r.id_rol
            WHERE u.email = $1 AND u.activo = TRUE`;
        
        const result = await pool.query(query, [email]);

        if (result.rows.length === 0) {
            return res.status(401).json({ success: false, error: 'Credenciales inválidas.', code: 'INVALID_CREDENTIALS' });
        }

        const usuario = result.rows[0];
        const contrasenaValida = await bcrypt.compare(contrasena, usuario.contrasena);

        if (!contrasenaValida) {
            return res.status(401).json({ success: false, error: 'Credenciales inválidas.', code: 'INVALID_CREDENTIALS' });
        }

        const tokenPayload = {
            id: usuario.id_usuario,
            email: usuario.email,
            tipo: usuario.rol_nombre.toLowerCase()
        };

        const token = jwt.sign(tokenPayload, process.env.JWT_SECRET, { expiresIn: '1h' });

        res.json({
            success: true,
            message: 'Login exitoso.',
            data: {
                token
            }
        });

    } catch (error) {
        console.error('Error en el login:', error);
        res.status(500).json({ success: false, error: 'Error interno del servidor.', code: 'DB_ERROR' });
    }
});


// -------------------------
// RUTAS DE USUARIOS (Protegida y solo para Admin)
// -------------------------

// GET /api/alfared/usuarios
apiRouter.get('/usuarios', [verifyToken, checkRole(['administrador'])], async (req, res) => {
    try {
        const result = await pool.query('SELECT id_usuario, nombre, apellido, email, rol_id, activo, fecha_registro FROM alfared.usuarios ORDER BY id_usuario');
        res.json({
            success: true,
            message: 'Usuarios obtenidos correctamente.',
            data: result.rows
        });
    } catch (error) {
        console.error('Error obteniendo usuarios:', error);
        res.status(500).json({ success: false, error: 'Error interno del servidor.', code: 'DB_ERROR' });
    }
});

// -------------------------
// RUTAS DE FACTURAS (Protegidas)
// -------------------------

// GET /api/alfared/facturas/:clienteId (PÚBLICA)
apiRouter.get('/facturas/:clienteId', async (req, res) => {
    const { clienteId } = req.params;
    try {
        const query = 'SELECT * FROM alfared.facturas WHERE usuario_id = $1 ORDER BY fecha_emision DESC';
        const result = await pool.query(query, [clienteId]);
        res.json({ success: true, message: `Facturas para el usuario ${clienteId} obtenidas.`, data: result.rows });
    } catch (error) {
        console.error('Error obteniendo facturas:', error);
        res.status(500).json({ success: false, error: 'Error interno del servidor.', code: 'DB_ERROR' });
    }
});

// POST /api/alfared/facturas (Solo Admin/Contador)
apiRouter.post('/facturas', [verifyToken, checkRole(['administrador', 'contador'])], async (req, res) => {
    const { usuario_id, monto, fecha_vencimiento } = req.body;
    
    if (!usuario_id || !monto || !fecha_vencimiento) {
        return res.status(400).json({ success: false, error: 'Faltan campos para crear la factura.', code: 'MISSING_FIELDS' });
    }

    try {
        const query = 'INSERT INTO alfared.facturas (usuario_id, monto, fecha_vencimiento, fecha_emision, estado) VALUES ($1, $2, $3, NOW(), \'PENDIENTE\') RETURNING *';
        const result = await pool.query(query, [usuario_id, monto, fecha_vencimiento]);
        res.status(201).json({
            success: true,
            message: 'Factura creada exitosamente.',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error creando factura:', error);
        res.status(500).json({ success: false, error: 'Error interno del servidor.', code: 'DB_ERROR' });
    }
});


// -------------------------
// RUTAS DE PAGOS (Protegidas)
// -------------------------

// POST /api/alfared/pagos (PÚBLICA)
apiRouter.post('/pagos', async (req, res) => {
    const { factura_id, monto, metodo_pago } = req.body;

    if (!factura_id || !monto || !metodo_pago) {
        return res.status(400).json({ success: false, error: 'Faltan campos para procesar el pago.', code: 'MISSING_FIELDS' });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // 1. Traer factura por ID
        const facturaQuery = 'SELECT * FROM alfared.facturas WHERE id_factura = $1';
        const facturaResult = await client.query(facturaQuery, [factura_id]);
        if (facturaResult.rows.length === 0) {
            throw new Error('La factura no existe.');
        }
        const factura = facturaResult.rows[0];
        if (factura.estado === 'PAGADA') {
            throw new Error('La factura ya ha sido pagada.');
        }

        // 2. Insertar el pago
        const pagoQuery = 'INSERT INTO alfared.pagos (factura_id, monto, metodo_pago, fecha_pago, estado) VALUES ($1, $2, $3, NOW(), \'COMPLETADO\') RETURNING *';
        const pagoResult = await client.query(pagoQuery, [factura_id, monto, metodo_pago]);

        // 3. Actualizar el estado de la factura
        const updateFacturaQuery = 'UPDATE alfared.facturas SET estado = \'PAGADA\' WHERE id_factura = $1';
        await client.query(updateFacturaQuery, [factura_id]);

        await client.query('COMMIT');

        res.status(201).json({ success: true, message: 'Pago procesado y registrado exitosamente.', data: pagoResult.rows[0] });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error procesando pago:', error);
        res.status(500).json({ success: false, error: error.message || 'Error interno del servidor.', code: 'TRANSACTION_ERROR' });
    } finally {
        client.release();
    }
});

// GET /api/alfared/pagos/:usuarioId
apiRouter.get('/pagos/:usuarioId', verifyToken, async (req, res) => {
    const { usuarioId } = req.params;
    const { id, tipo } = req.user;

    if (tipo === 'cliente' && parseInt(usuarioId) !== id) {
        return res.status(403).json({ success: false, error: 'No tienes permiso para ver estos pagos.', code: 'ACCESS_DENIED' });
    }
    
    try {
        const query = `
            SELECT p.* 
            FROM alfared.pagos p
            JOIN alfared.facturas f ON p.factura_id = f.id_factura
            WHERE f.usuario_id = $1 
            ORDER BY p.fecha_pago DESC`;
        const result = await pool.query(query, [usuarioId]);
        res.json({
            success: true,
            message: `Historial de pagos para el usuario ${usuarioId}.`,
            data: result.rows
        });
    } catch (error) {
        console.error('Error obteniendo pagos:', error);
        res.status(500).json({ success: false, error: 'Error interno del servidor.', code: 'DB_ERROR' });
    }
});


// -------------------------
// RUTAS DE PQRS (Protegidas)
// -------------------------

// POST /api/alfared/pqrs (PÚBLICA) - requiere solicitante_id según esquema
apiRouter.post('/pqrs', async (req, res) => {
    const { tipo, descripcion, solicitante_id } = req.body;
    if (!tipo || !descripcion || !solicitante_id) {
        return res.status(400).json({ success: false, error: 'tipo, descripcion y solicitante_id son requeridos.', code: 'MISSING_FIELDS' });
    }
    // Validar tipo contra el CHECK del esquema
    const tiposValidos = ['PETICION','QUEJA','RECLAMO','SUGERENCIA'];
    if (!tiposValidos.includes(tipo.toUpperCase())) {
        return res.status(400).json({ success: false, error: 'Tipo inválido. Use PETICION, QUEJA, RECLAMO o SUGERENCIA.', code: 'INVALID_TIPO' });
    }
    try {
        // Verificar que el usuario exista
        const u = await pool.query('SELECT id_usuario FROM alfared.usuarios WHERE id_usuario = $1', [solicitante_id]);
        if (u.rows.length === 0) {
            return res.status(404).json({ success: false, error: 'Usuario solicitante no existe.', code: 'USER_NOT_FOUND' });
        }
        const query = 'INSERT INTO alfared.pqrs (tipo, descripcion, fecha_creacion, estado, solicitante_id) VALUES ($1, $2, NOW(), \'PENDIENTE\', $3) RETURNING *';
        const result = await pool.query(query, [tipo.toUpperCase(), descripcion, solicitante_id]);
        res.status(201).json({ success: true, message: 'PQRS creada exitosamente.', data: result.rows[0] });
    } catch (error) {
        console.error('Error creando PQRS:', error);
        res.status(500).json({ success: false, error: 'Error interno del servidor.', code: 'DB_ERROR' });
    }
});

// GET /api/alfared/pqrs/usuario/:usuarioId
apiRouter.get('/pqrs/usuario/:usuarioId', verifyToken, async (req, res) => {
    const { usuarioId } = req.params;
    const { id, tipo } = req.user;

    if (tipo === 'cliente' && parseInt(usuarioId) !== id) {
        return res.status(403).json({ success: false, error: 'No tienes permiso para ver estas PQRS.', code: 'ACCESS_DENIED' });
    }

    try {
        const query = 'SELECT * FROM alfared.pqrs WHERE solicitante_id = $1 ORDER BY fecha_creacion DESC';
        const result = await pool.query(query, [usuarioId]);
        res.json({
            success: true,
            message: `PQRS para el usuario ${usuarioId}.`,
            data: result.rows
        });
    } catch (error) {
        console.error('Error obteniendo PQRS:', error);
        res.status(500).json({ success: false, error: 'Error interno del servidor.', code: 'DB_ERROR' });
    }
});


// -------------------------
// RUTA DE DASHBOARD (Protegida)
// -------------------------

// GET /api/alfared/dashboard/:usuarioId
apiRouter.get('/dashboard/:usuarioId', verifyToken, async (req, res) => {
    const { usuarioId } = req.params;
    const { id, tipo } = req.user;

    if (parseInt(usuarioId) !== id) {
        return res.status(403).json({ success: false, error: 'No tienes permiso para ver este dashboard.', code: 'ACCESS_DENIED' });
    }

    try {
        let dashboardData = {};
        if (tipo === 'cliente') {
            const facturasPendientes = await pool.query('SELECT COUNT(*) as total FROM alfared.facturas WHERE usuario_id = $1 AND estado = \'PENDIENTE\'', [id]);
            const pqrsActivas = await pool.query('SELECT COUNT(*) as total FROM alfared.pqrs WHERE solicitante_id = $1 AND estado IN (\'PENDIENTE\', \'EN_PROCESO\')', [id]);
            dashboardData = {
                facturas_pendientes: parseInt(facturasPendientes.rows[0].total),
                pqrs_activas: parseInt(pqrsActivas.rows[0].total)
            };
        } else if (tipo === 'administrador') {
            const totalUsuarios = await pool.query('SELECT COUNT(*) as total FROM alfared.usuarios');
            const pqrsPendientes = await pool.query('SELECT COUNT(*) as total FROM alfared.pqrs WHERE estado = \'PENDIENTE\'');
            dashboardData = {
                total_usuarios: parseInt(totalUsuarios.rows[0].total),
                pqrs_pendientes_global: parseInt(pqrsPendientes.rows[0].total)
            };
        }
        // Puedes añadir más lógica para 'contador' y 'tecnico'
        
        res.json({
            success: true,
            message: `Datos del dashboard para ${tipo}.`,
            data: dashboardData
        });

    } catch (error) {
        console.error('Error obteniendo datos del dashboard:', error);
        res.status(500).json({ success: false, error: 'Error interno del servidor.', code: 'DB_ERROR' });
    }
});


// =================================================================
//                MANEJO DE ERRORES Y ARRANQUE
// =================================================================

// Middleware para rutas no encontradas
app.use((req, res, next) => {
    res.status(404).json({ success: false, error: 'Ruta no encontrada.', code: 'NOT_FOUND' });
});

// Middleware de manejo de errores global
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ success: false, error: 'Error interno del servidor.', code: 'UNHANDLED_ERROR' });
});

// Iniciar el servidor
app.listen(PORT, () => {
    console.log(`Servidor API de AlfaRed corriendo en http://localhost:${PORT}`);
});
