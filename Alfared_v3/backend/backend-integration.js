// ===== INTEGRACIÓN CON BACKEND ALFARED =====

// Configuración de la API
const API_BASE_URL = '/api/alfared';

// Clase para manejar las llamadas al backend
class AlfaredAPI {
    static async request(endpoint, options = {}) {
        const url = `${API_BASE_URL}${endpoint}`;
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        };

        try {
            const response = await fetch(url, config);
            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.error || 'Error en la solicitud');
            }
            
            return data;
        } catch (error) {
            console.error('Error en API:', error);
            throw error;
        }
    }

    // Métodos para usuarios (Factory Method)
    static async crearUsuario(userData) {
        return this.request('/usuarios', {
            method: 'POST',
            body: JSON.stringify(userData)
        });
    }

    static async obtenerUsuarios() {
        return this.request('/usuarios');
    }

    static async login(email, password) {
        return this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
        });
    }

    // Métodos para facturas
    static async obtenerFacturasCliente(clienteId) {
        return this.request(`/facturas/${clienteId}`);
    }

    static async crearFactura(facturaData) {
        return this.request('/facturas', {
            method: 'POST',
            body: JSON.stringify(facturaData)
        });
    }

    // Métodos para pagos (Proxy Pattern)
    static async procesarPago(pagoData) {
        return this.request('/pagos', {
            method: 'POST',
            body: JSON.stringify(pagoData)
        });
    }

    static async obtenerHistorialPagos(usuarioId) {
        return this.request(`/pagos/${usuarioId}`);
    }

    // Métodos para órdenes de trabajo (Observer Pattern)
    static async crearOrdenTrabajo(ordenData) {
        return this.request('/ordenes', {
            method: 'POST',
            body: JSON.stringify(ordenData)
        });
    }

    static async actualizarEstadoOrden(ordenId, estado, tecnicoId) {
        return this.request(`/ordenes/${ordenId}/estado`, {
            method: 'PUT',
            body: JSON.stringify({ estado, tecnicoId })
        });
    }

    static async obtenerOrdenesTecnico(tecnicoId) {
        return this.request(`/ordenes/${tecnicoId}`);
    }

    // Métodos para planes
    static async obtenerPlanes() {
        return this.request('/planes');
    }

    // Método para dashboard
    static async obtenerDashboard(usuarioId) {
        return this.request(`/dashboard/${usuarioId}`);
    }
}

// Integración mejorada con el sistema frontend
class AlfaredSystemIntegrated extends AlfaredSystem {
    constructor() {
        super();
        this.currentUser = null;
        this.loadCurrentUser();
    }

    loadCurrentUser() {
        const userData = sessionStorage.getItem('currentUser');
        if (userData) {
            this.currentUser = JSON.parse(userData);
        }
    }

    saveCurrentUser(user) {
        this.currentUser = user;
        sessionStorage.setItem('currentUser', JSON.stringify(user));
    }

    clearCurrentUser() {
        this.currentUser = null;
        sessionStorage.removeItem('currentUser');
    }

    // Override del método de autenticación para usar el backend
    async autenticarUsuarioBackend(email, password) {
        try {
            const response = await AlfaredAPI.login(email, password);
            const usuario = response.usuario;
            
            this.saveCurrentUser(usuario);
            console.log(`Usuario ${usuario.nombre} autenticado exitosamente desde backend`);
            
            return usuario;
        } catch (error) {
            console.error('Error en autenticación:', error);
            throw error;
        }
    }

    // Override del método de procesamiento de pagos para usar el backend
    async procesarPagoBackend(monto, metodoPago) {
        if (!this.currentUser) {
            throw new Error('Debe iniciar sesión para realizar pagos');
        }

        try {
            const pagoData = {
                usuarioId: this.currentUser.id,
                monto: monto,
                metodoPago: metodoPago
            };

            const response = await AlfaredAPI.procesarPago(pagoData);
            
            // Notificar a observadores locales
            NotificationCenter.notify('pago_procesado', response.pago);
            
            return response.pago;
        } catch (error) {
            console.error('Error al procesar pago:', error);
            throw error;
        }
    }

    // Método para obtener facturas desde el backend
    async obtenerFacturasBackend() {
        if (!this.currentUser || this.currentUser.tipo !== 'cliente') {
            throw new Error('Solo los clientes pueden consultar facturas');
        }

        try {
            const facturas = await AlfaredAPI.obtenerFacturasCliente(this.currentUser.id);
            return facturas;
        } catch (error) {
            console.error('Error al obtener facturas:', error);
            throw error;
        }
    }

    // Método para crear facturas (para contadores)
    async crearFacturaBackend(clienteId, servicios, monto) {
        if (!this.currentUser || this.currentUser.tipo !== 'contador') {
            throw new Error('Solo los contadores pueden crear facturas');
        }

        try {
            const facturaData = {
                clienteId: clienteId,
                servicios: servicios,
                monto: monto
            };

            const response = await AlfaredAPI.crearFactura(facturaData);
            
            // Notificar a observadores locales
            NotificationCenter.notify('nueva_factura', response.factura);
            
            return response.factura;
        } catch (error) {
            console.error('Error al crear factura:', error);
            throw error;
        }
    }

    // Método para actualizar órdenes (para técnicos)
    async actualizarOrdenBackend(ordenId, nuevoEstado) {
        if (!this.currentUser || this.currentUser.tipo !== 'tecnico') {
            throw new Error('Solo los técnicos pueden actualizar órdenes');
        }

        try {
            const response = await AlfaredAPI.actualizarEstadoOrden(ordenId, nuevoEstado, this.currentUser.id);
            
            // Notificar a observadores locales
            NotificationCenter.notify('orden_actualizada', {
                ordenId: ordenId,
                nuevoEstado: nuevoEstado,
                tecnico: this.currentUser.nombre
            });
            
            return response.orden;
        } catch (error) {
            console.error('Error al actualizar orden:', error);
            throw error;
        }
    }

    // Método para obtener dashboard personalizado
    async obtenerDashboardBackend() {
        if (!this.currentUser) {
            throw new Error('Debe iniciar sesión para acceder al dashboard');
        }

        try {
            const dashboard = await AlfaredAPI.obtenerDashboard(this.currentUser.id);
            return dashboard;
        } catch (error) {
            console.error('Error al obtener dashboard:', error);
            throw error;
        }
    }
}

// Reemplazar el sistema global con la versión integrada
let alfaredSystemIntegrated = null;

// Configuración mejorada de eventos
document.addEventListener('DOMContentLoaded', function() {
    alfaredSystemIntegrated = new AlfaredSystemIntegrated();
    console.log('Sistema AlfaRed integrado con backend inicializado');
    
    // Configurar eventos mejorados
    configurarEventosLoginBackend();
    configurarEventosPagosBackend();
    configurarEventosPlanes();
    
    // Verificar si hay usuario logueado
    if (alfaredSystemIntegrated.currentUser) {
        mostrarOpcionesUsuarioBackend(alfaredSystemIntegrated.currentUser);
    }
});

function configurarEventosLoginBackend() {
    const loginForm = document.querySelector('.login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const email = loginForm.querySelector('input[type="email"]').value;
            const password = loginForm.querySelector('input[type="password"]').value;
            
            if (!email || !password) {
                mostrarMensaje('Por favor complete todos los campos', 'error');
                return;
            }

            try {
                mostrarMensaje('Iniciando sesión...', 'info');
                
                const usuario = await alfaredSystemIntegrated.autenticarUsuarioBackend(email, password);
                mostrarMensaje(`Bienvenido ${usuario.nombre}`, 'success');
                
                // Ocultar formulario de login
                loginForm.classList.remove('active');
                
                // Limpiar campos
                loginForm.querySelector('input[type="email"]').value = '';
                loginForm.querySelector('input[type="password"]').value = '';
                
                // Mostrar opciones según el tipo de usuario
                mostrarOpcionesUsuarioBackend(usuario);
                
            } catch (error) {
                mostrarMensaje(`Error: ${error.message}`, 'error');
            }
        });
    }
}

function configurarEventosPagosBackend() {
    // Agregar botones de pago a los planes
    const planesContainer = document.querySelector('#pricing .box-container');
    if (planesContainer) {
        const planes = planesContainer.querySelectorAll('.box');
        planes.forEach((plan, index) => {
            const botonPlan = plan.querySelector('.btn');
            if (botonPlan) {
                botonPlan.addEventListener('click', async function(e) {
                    e.preventDefault();
                    
                    if (!alfaredSystemIntegrated.currentUser) {
                        mostrarMensaje('Debe iniciar sesión para seleccionar un plan', 'error');
                        // Mostrar formulario de login
                        document.querySelector('.login-form').classList.add('active');
                        return;
                    }
                    
                    const precios = [250, 650, 1250];
                    const nombres = ['Plan Básico', 'Plan Premium', 'Plan Ultimate'];
                    const monto = precios[index];
                    const nombrePlan = nombres[index];
                    
                    if (confirm(`¿Confirma el pago de $${monto} para el ${nombrePlan}?`)) {
                        await procesarPagoSeguroBackend(monto, 'tarjeta_credito');
                    }
                });
            }
        });
    }
}

async function procesarPagoSeguroBackend(monto, metodoPago) {
    try {
        mostrarMensaje('Procesando pago...', 'info');
        
        const resultado = await alfaredSystemIntegrated.procesarPagoBackend(monto, metodoPago);
        mostrarMensaje(`Pago procesado exitosamente. ID: ${resultado.transactionId}`, 'success');
        
        // Actualizar dashboard si está visible
        actualizarDashboardSiVisible();
        
    } catch (error) {
        mostrarMensaje(`Error en el pago: ${error.message}`, 'error');
    }
}

function mostrarOpcionesUsuarioBackend(usuario) {
    // Crear panel de opciones según el tipo de usuario
    let opciones = '';
    
    switch (usuario.tipo) {
        case 'cliente':
            opciones = `
                <button onclick="consultarFacturasBackend()">Ver Facturas</button>
                <button onclick="consultarHistorialPagosBackend()">Historial de Pagos</button>
                <button onclick="mostrarDashboardBackend()">Mi Dashboard</button>
                <button onclick="consultarPlanes()">Ver Planes</button>
            `;
            break;
        case 'tecnico':
            opciones = `
                <button onclick="verOrdenesTrabajo()">Ver Órdenes de Trabajo</button>
                <button onclick="mostrarFormularioActualizarOrden()">Actualizar Orden</button>
                <button onclick="mostrarDashboardBackend()">Mi Dashboard</button>
            `;
            break;
        case 'contador':
            opciones = `
                <button onclick="mostrarFormularioCrearFactura()">Generar Factura</button>
                <button onclick="verTodasLasFacturas()">Ver Todas las Facturas</button>
                <button onclick="mostrarDashboardBackend()">Mi Dashboard</button>
            `;
            break;
        case 'administrador':
            opciones = `
                <button onclick="verTodosLosUsuarios()">Ver Usuarios</button>
                <button onclick="mostrarFormularioCrearUsuario()">Crear Usuario</button>
                <button onclick="mostrarDashboardBackend()">Dashboard General</button>
                <button onclick="verReportesCompletos()">Ver Reportes</button>
            `;
            break;
    }
    
    opciones += `
        <button onclick="cerrarSesion()" style="background-color: #f44336;">Cerrar Sesión</button>
    `;
    
    // Mostrar opciones en un panel mejorado
    mostrarPanelOpcionesBackend(usuario.nombre, usuario.tipo, opciones);
}

function mostrarPanelOpcionesBackend(nombreUsuario, tipoUsuario, opciones) {
    // Remover panel existente si existe
    const panelExistente = document.querySelector('.user-options-panel');
    if (panelExistente) {
        panelExistente.remove();
    }

    const panel = document.createElement('div');
    panel.className = 'user-options-panel';
    panel.innerHTML = `
        <div class="panel-content">
            <div class="panel-header">
                <h3>Bienvenido ${nombreUsuario}</h3>
                <p class="user-type">Tipo de usuario: ${tipoUsuario.charAt(0).toUpperCase() + tipoUsuario.slice(1)}</p>
            </div>
            <div class="options">
                ${opciones}
            </div>
            <button onclick="cerrarPanelOpciones()" class="close-btn">×</button>
        </div>
    `;
    
    // Agregar estilos CSS
    panel.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-color: rgba(0, 0, 0, 0.8);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 10000;
    `;
    
    const panelContent = panel.querySelector('.panel-content');
    panelContent.style.cssText = `
        background: white;
        padding: 30px;
        border-radius: 10px;
        max-width: 500px;
        width: 90%;
        position: relative;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
    `;
    
    const options = panel.querySelector('.options');
    options.style.cssText = `
        display: grid;
        gap: 10px;
        margin: 20px 0;
    `;
    
    const buttons = panel.querySelectorAll('button:not(.close-btn)');
    buttons.forEach(btn => {
        btn.style.cssText = `
            padding: 12px 20px;
            border: none;
            border-radius: 5px;
            background-color: #007bff;
            color: white;
            cursor: pointer;
            font-size: 14px;
            transition: background-color 0.3s;
        `;
        
        btn.addEventListener('mouseenter', () => {
            if (!btn.style.backgroundColor.includes('f44336')) {
                btn.style.backgroundColor = '#0056b3';
            }
        });
        
        btn.addEventListener('mouseleave', () => {
            if (!btn.style.backgroundColor.includes('f44336')) {
                btn.style.backgroundColor = '#007bff';
            }
        });
    });
    
    const closeBtn = panel.querySelector('.close-btn');
    closeBtn.style.cssText = `
        position: absolute;
        top: 10px;
        right: 15px;
        background: none;
        border: none;
        font-size: 24px;
        cursor: pointer;
        color: #666;
    `;
    
    document.body.appendChild(panel);
}

// Funciones auxiliares para las opciones de usuario con backend
async function consultarFacturasBackend() {
    try {
        mostrarMensaje('Consultando facturas...', 'info');
        const facturas = await alfaredSystemIntegrated.obtenerFacturasBackend();
        
        let mensaje = `Tienes ${facturas.length} facturas:\n`;
        facturas.forEach(f => {
            mensaje += `- Factura #${f.id}: $${f.monto} (${f.estado})\n`;
        });
        
        alert(mensaje);
        mostrarMensaje('Facturas consultadas exitosamente', 'success');
    } catch (error) {
        mostrarMensaje(`Error: ${error.message}`, 'error');
    }
}

async function consultarHistorialPagosBackend() {
    try {
        mostrarMensaje('Consultando historial...', 'info');
        const historial = await AlfaredAPI.obtenerHistorialPagos(alfaredSystemIntegrated.currentUser.id);
        
        let mensaje = `Historial de pagos (${historial.length} registros):\n`;
        historial.forEach(p => {
            mensaje += `- ${p.transactionId}: $${p.monto} (${p.fecha})\n`;
        });
        
        alert(mensaje);
        mostrarMensaje('Historial consultado exitosamente', 'success');
    } catch (error) {
        mostrarMensaje(`Error: ${error.message}`, 'error');
    }
}

async function mostrarDashboardBackend() {
    try {
        mostrarMensaje('Cargando dashboard...', 'info');
        const dashboard = await alfaredSystemIntegrated.obtenerDashboardBackend();
        
        // Crear ventana de dashboard
        mostrarVentanaDashboard(dashboard);
        
    } catch (error) {
        mostrarMensaje(`Error: ${error.message}`, 'error');
    }
}

function mostrarVentanaDashboard(dashboard) {
    const ventana = document.createElement('div');
    ventana.className = 'dashboard-window';
    
    let contenido = `
        <div class="dashboard-content">
            <h2>Dashboard - ${dashboard.usuario.nombre}</h2>
            <div class="dashboard-stats">
    `;
    
    // Contenido específico según el tipo de usuario
    switch (dashboard.usuario.tipo) {
        case 'cliente':
            contenido += `
                <div class="stat-card">
                    <h3>Plan Actual</h3>
                    <p>${dashboard.plan_actual}</p>
                </div>
                <div class="stat-card">
                    <h3>Facturas Pendientes</h3>
                    <p>${dashboard.facturas_pendientes}</p>
                </div>
                <div class="stat-card">
                    <h3>Total Facturas</h3>
                    <p>${dashboard.total_facturas}</p>
                </div>
            `;
            break;
        case 'tecnico':
            contenido += `
                <div class="stat-card">
                    <h3>Órdenes Pendientes</h3>
                    <p>${dashboard.ordenes_pendientes}</p>
                </div>
                <div class="stat-card">
                    <h3>En Proceso</h3>
                    <p>${dashboard.ordenes_en_proceso}</p>
                </div>
                <div class="stat-card">
                    <h3>Completadas</h3>
                    <p>${dashboard.ordenes_completadas}</p>
                </div>
            `;
            break;
        case 'contador':
            contenido += `
                <div class="stat-card">
                    <h3>Total Facturas</h3>
                    <p>${dashboard.total_facturas}</p>
                </div>
                <div class="stat-card">
                    <h3>Facturas Pendientes</h3>
                    <p>${dashboard.facturas_pendientes}</p>
                </div>
                <div class="stat-card">
                    <h3>Ingresos del Mes</h3>
                    <p>$${dashboard.ingresos_mes}</p>
                </div>
            `;
            break;
        case 'administrador':
            contenido += `
                <div class="stat-card">
                    <h3>Total Usuarios</h3>
                    <p>${dashboard.total_usuarios}</p>
                </div>
                <div class="stat-card">
                    <h3>Total Clientes</h3>
                    <p>${dashboard.total_clientes}</p>
                </div>
                <div class="stat-card">
                    <h3>Ingresos Totales</h3>
                    <p>$${dashboard.ingresos_totales}</p>
                </div>
            `;
            break;
    }
    
    contenido += `
            </div>
            <button onclick="cerrarDashboard()" class="close-dashboard">Cerrar</button>
        </div>
    `;
    
    ventana.innerHTML = contenido;
    
    // Estilos para el dashboard
    ventana.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-color: rgba(0, 0, 0, 0.8);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 10001;
    `;
    
    const dashboardContent = ventana.querySelector('.dashboard-content');
    dashboardContent.style.cssText = `
        background: white;
        padding: 30px;
        border-radius: 10px;
        max-width: 800px;
        width: 90%;
        max-height: 80%;
        overflow-y: auto;
    `;
    
    const statsContainer = ventana.querySelector('.dashboard-stats');
    statsContainer.style.cssText = `
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 20px;
        margin: 20px 0;
    `;
    
    const statCards = ventana.querySelectorAll('.stat-card');
    statCards.forEach(card => {
        card.style.cssText = `
            background: #f8f9fa;
            padding: 20px;
            border-radius: 8px;
            text-align: center;
            border-left: 4px solid #007bff;
        `;
    });
    
    document.body.appendChild(ventana);
}

function cerrarDashboard() {
    const dashboard = document.querySelector('.dashboard-window');
    if (dashboard) {
        dashboard.remove();
    }
}

function actualizarDashboardSiVisible() {
    const dashboard = document.querySelector('.dashboard-window');
    if (dashboard && alfaredSystemIntegrated.currentUser) {
        cerrarDashboard();
        setTimeout(() => {
            mostrarDashboardBackend();
        }, 500);
    }
}

function cerrarSesion() {
    if (confirm('¿Está seguro que desea cerrar sesión?')) {
        alfaredSystemIntegrated.clearCurrentUser();
        cerrarPanelOpciones();
        mostrarMensaje('Sesión cerrada exitosamente', 'success');
    }
}

// Función mejorada para mostrar mensajes
function mostrarMensaje(mensaje, tipo) {
    // Remover mensaje anterior si existe
    const mensajeAnterior = document.querySelector('.message');
    if (mensajeAnterior) {
        mensajeAnterior.remove();
    }

    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${tipo}`;
    messageDiv.textContent = mensaje;
    
    let backgroundColor;
    switch (tipo) {
        case 'success':
            backgroundColor = '#4CAF50';
            break;
        case 'error':
            backgroundColor = '#f44336';
            break;
        case 'info':
            backgroundColor = '#2196F3';
            break;
        default:
            backgroundColor = '#666';
    }
    
    messageDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 5px;
        color: white;
        z-index: 10002;
        background-color: ${backgroundColor};
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
        font-weight: 500;
        max-width: 300px;
    `;
    
    document.body.appendChild(messageDiv);
    
    // Auto-remover después de 3 segundos (excepto para info que se remueve en 2)
    const timeout = tipo === 'info' ? 2000 : 3000;
    setTimeout(() => {
        if (messageDiv.parentNode) {
            messageDiv.remove();
        }
    }, timeout);
}

// Funciones adicionales para otros tipos de usuario
function mostrarFormularioCrearUsuario() {
    // Implementar formulario para crear usuarios (Factory Method)
    alert('Funcionalidad de crear usuario - implementar formulario');
}

function mostrarFormularioCrearFactura() {
    // Implementar formulario para crear facturas
    alert('Funcionalidad de crear factura - implementar formulario');
}

function mostrarFormularioActualizarOrden() {
    // Implementar formulario para actualizar órdenes (Observer Pattern)
    alert('Funcionalidad de actualizar orden - implementar formulario');
}

// Configurar eventos para planes
function configurarEventosPlanes() {
    // Ya implementado en configurarEventosPagosBackend
}

console.log('Backend integration loaded successfully');

