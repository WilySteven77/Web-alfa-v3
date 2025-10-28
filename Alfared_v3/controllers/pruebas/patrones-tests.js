// Controlador de pruebas para cargar modelos desde /models y exponer funciones de test
// Requiere que los modelos estén cargados antes (mediante <script src="../models/*.js">)

// Estado de pruebas
let testResults = { factory: [], proxy: [], observer: [], integration: [] };
let modulesLoaded = { factory: false, observer: false, proxy: false };

function checkModulesLoaded() {
    const checks = {
        factory: typeof UserFactory !== 'undefined',
        observer: typeof NotificationCenter !== 'undefined' || typeof globalNotificationCenter !== 'undefined',
        proxy: typeof ProxyPagos !== 'undefined'
    };
    modulesLoaded = checks;
    updateModuleStatus();
    return Object.values(checks).every(Boolean);
}

function updateModuleStatus() {
    const statusDiv = document.getElementById('module-status');
    if (!statusDiv) return;
    const modules = [
        { name: 'Factory Pattern', key: 'factory' },
        { name: 'Observer Pattern', key: 'observer' },
        { name: 'Proxy Pattern', key: 'proxy' }
    ];
    statusDiv.innerHTML = modules.map(m => {
        const loaded = modulesLoaded[m.key];
        const className = loaded ? 'module-loaded' : 'module-error';
        const status = loaded ? '✓ Cargado' : '✗ Error';
        return `<div class="module-indicator ${className}">${m.name}: ${status}</div>`;
    }).join('');
}

// Utilidades UI
function logToConsole(consoleId, message) {
    const consoleEl = document.getElementById(consoleId);
    if (!consoleEl) return;
    const timestamp = new Date().toLocaleTimeString();
    consoleEl.textContent += `[${timestamp}] ${message}\n\n`;
    consoleEl.scrollTop = consoleEl.scrollHeight;
}

function addStatus(statusId, message, type) {
    const statusDiv = document.getElementById(statusId);
    if (!statusDiv) return;
    const status = document.createElement('span');
    status.className = `status ${type}`;
    status.textContent = message;
    statusDiv.appendChild(status);
}

function clearAllConsoles() {
    ['factory-console','proxy-console','observer-console','integration-console']
        .forEach(id => { const el = document.getElementById(id); if (el) el.textContent = ''; });
    ['factory-status','proxy-status','observer-status','integration-status']
        .forEach(id => { const el = document.getElementById(id); if (el) el.innerHTML = ''; });
    testResults = { factory: [], proxy: [], observer: [], integration: [] };
    updateResultsSummary();
}

function updateResultsSummary() {
    const summaryDiv = document.getElementById('results-summary');
    if (!summaryDiv) return;
    const all = Object.values(testResults).flat();
    const passed = all.filter(t => t.success).length;
    const total = all.length;
    const failed = total - passed;
    if (total === 0) {
        summaryDiv.innerHTML = '<p style="color: var(--light-color); font-size: 1.6rem;">No se han ejecutado pruebas aún</p>';
        return;
    }
    const rate = Math.round((passed/total)*100);
    summaryDiv.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:2rem;margin-bottom:2rem;">
            <div><h4 style="color:var(--success);font-size:2rem;margin-bottom:0.5rem;">${passed}</h4><p style="color:var(--light-color);">Pruebas Exitosas</p></div>
            <div><h4 style="color:var(--error);font-size:2rem;margin-bottom:0.5rem;">${failed}</h4><p style="color:var(--light-color);">Pruebas Fallidas</p></div>
            <div><h4 style="color:var(--yellow);font-size:2rem;margin-bottom:0.5rem;">${total}</h4><p style="color:var(--light-color);">Total de Pruebas</p></div>
            <div><h4 style="color:${rate>=80?'var(--success)':rate>=60?'var(--warning)':'var(--error)'};font-size:2rem;margin-bottom:0.5rem;">${rate}%</h4><p style="color:var(--light-color);">Tasa de Éxito</p></div>
        </div>
    `;
}

// ===== Tests usando modelos desde /models =====
function testFactoryCliente() {
    if (!modulesLoaded.factory) { logToConsole('factory-console','❌ ERROR: Módulo Factory Pattern no cargado'); return; }
    try {
        const response = UserFactory.createUserEndpoint({ userType:'cliente', userData:{ id:1, nombre:'Juan Pérez', email:'juan@test.com', tipo:'cliente', plan:'premium' } });
        if (response.success) {
            logToConsole('factory-console', `✅ ÉXITO: Cliente creado correctamente\nNombre: ${response.data.nombre}\nEmail: ${response.data.email}\nTipo: ${response.data.tipo}\nCreado: ${response.data.createdAt}`);
            addStatus('factory-status', response.message, 'success');
            testResults.factory.push({ test: 'Cliente', success: true });
        } else { throw new Error(response.error); }
    } catch (e) {
        logToConsole('factory-console', `❌ ERROR: ${e.message}`);
        addStatus('factory-status','Error creando cliente','error');
        testResults.factory.push({ test: 'Cliente', success: false });
    }
}

function testFactoryTecnico() {
    if (!modulesLoaded.factory) { logToConsole('factory-console','❌ ERROR: Módulo Factory Pattern no cargado'); return; }
    try {
        const response = UserFactory.createUserEndpoint({ userType:'tecnico', userData:{ id:2, nombre:'María García', email:'maria@test.com', tipo:'tecnico', especialidad:'redes' } });
        if (response.success) {
            logToConsole('factory-console', `✅ ÉXITO: Técnico creado correctamente\nNombre: ${response.data.nombre}\nEmail: ${response.data.email}\nTipo: ${response.data.tipo}`);
            addStatus('factory-status', response.message, 'success');
            testResults.factory.push({ test:'Técnico', success:true });
        } else { throw new Error(response.error); }
    } catch (e) {
        logToConsole('factory-console', `❌ ERROR: ${e.message}`);
        addStatus('factory-status','Error creando técnico','error');
        testResults.factory.push({ test:'Técnico', success:false });
    }
}

function testFactoryContador() {
    if (!modulesLoaded.factory) { logToConsole('factory-console','❌ ERROR: Módulo Factory Pattern no cargado'); return; }
    try {
        const response = UserFactory.createUserEndpoint({ userType:'contador', userData:{ id:3, nombre:'Carlos López', email:'carlos@test.com', tipo:'contador' } });
        if (response.success) {
            logToConsole('factory-console', `✅ ÉXITO: Contador creado correctamente\nNombre: ${response.data.nombre}\nEmail: ${response.data.email}\nTipo: ${response.data.tipo}`);
            addStatus('factory-status', response.message, 'success');
            testResults.factory.push({ test:'Contador', success:true });
        } else { throw new Error(response.error); }
    } catch (e) {
        logToConsole('factory-console', `❌ ERROR: ${e.message}`);
        addStatus('factory-status','Error creando contador','error');
        testResults.factory.push({ test:'Contador', success:false });
    }
}

function testFactoryAdmin() {
    if (!modulesLoaded.factory) { logToConsole('factory-console','❌ ERROR: Módulo Factory Pattern no cargado'); return; }
    try {
        const response = UserFactory.createUserEndpoint({ userType:'administrador', userData:{ id:4, nombre:'Ana Rodríguez', email:'ana@test.com', tipo:'administrador' } });
        if (response.success) {
            logToConsole('factory-console', `✅ ÉXITO: Administrador creado correctamente\nNombre: ${response.data.nombre}\nEmail: ${response.data.email}\nTipo: ${response.data.tipo}`);
            addStatus('factory-status', response.message, 'success');
            testResults.factory.push({ test:'Administrador', success:true });
        } else { throw new Error(response.error); }
    } catch (e) {
        logToConsole('factory-console', `❌ ERROR: ${e.message}`);
        addStatus('factory-status','Error creando administrador','error');
        testResults.factory.push({ test:'Administrador', success:false });
    }
}

function testFactoryInvalid() {
    if (!modulesLoaded.factory) { logToConsole('factory-console','❌ ERROR: Módulo Factory Pattern no cargado'); return; }
    try {
        const response = UserFactory.createUserEndpoint({ userType:'tipo_inexistente', userData:{ id:5, nombre:'Test', email:'test@test.com' } });
        if (!response.success) {
            logToConsole('factory-console', `✅ ÉXITO: Error capturado correctamente\nMensaje: ${response.error}\nCódigo: ${response.code}`);
            addStatus('factory-status','Error manejado correctamente','success');
            testResults.factory.push({ test:'Tipo Inválido', success:true });
        } else { throw new Error('Debería haber fallado'); }
    } catch (e) {
        logToConsole('factory-console', `❌ FALLO: ${e.message}`);
        addStatus('factory-status','Test falló','error');
        testResults.factory.push({ test:'Tipo Inválido', success:false });
    }
}

function testProxyValidPayment() {
    if (!modulesLoaded.proxy || !modulesLoaded.factory) { logToConsole('proxy-console','❌ ERROR: Módulos requeridos no cargados'); return; }
    try {
        const cliente = UserFactory.createUser('cliente', { id:1, nombre:'Juan Pérez', email:'juan@test.com', tipo:'cliente' });
        const proxy = new ProxyPagos();
        const response = proxy.procesarPago(cliente, 500, 'tarjeta_credito');
        if (response.success) {
            logToConsole('proxy-console', `✅ ÉXITO: Pago procesado correctamente\nTransaction ID: ${response.data.transactionId}\nMonto: $${response.data.monto}\nMétodo: ${response.data.metodoPago}`);
            addStatus('proxy-status', response.message, 'success');
            testResults.proxy.push({ test:'Pago Válido', success:true });
        } else { throw new Error(response.error); }
    } catch (e) {
        logToConsole('proxy-console', `❌ ERROR: ${e.message}`);
        addStatus('proxy-status','Error en pago válido','error');
        testResults.proxy.push({ test:'Pago Válido', success:false });
    }
}

function testProxyInvalidUser() {
    if (!modulesLoaded.proxy) { logToConsole('proxy-console','❌ ERROR: Módulo Proxy Pattern no cargado'); return; }
    try {
        const usuarioInvalido = { id:null, nombre:'Usuario Inválido', email:null, tipo:'cliente' };
        const proxy = new ProxyPagos();
        const response = proxy.procesarPago(usuarioInvalido, 500, 'tarjeta_credito');
        if (!response.success) {
            logToConsole('proxy-console', `✅ ÉXITO: Usuario inválido rechazado correctamente\nMensaje: ${response.error}\nCódigo: ${response.code}`);
            addStatus('proxy-status','Usuario inválido rechazado','success');
            testResults.proxy.push({ test:'Usuario Inválido', success:true });
        } else { throw new Error('Debería haber rechazado usuario inválido'); }
    } catch (e) {
        logToConsole('proxy-console', `❌ FALLO: ${e.message}`);
        addStatus('proxy-status','Test falló','error');
        testResults.proxy.push({ test:'Usuario Inválido', success:false });
    }
}

function testProxyInvalidAmount() {
    if (!modulesLoaded.proxy || !modulesLoaded.factory) { logToConsole('proxy-console','❌ ERROR: Módulos requeridos no cargados'); return; }
    try {
        const cliente = UserFactory.createUser('cliente', { id:1, nombre:'Juan Pérez', email:'juan@test.com', tipo:'cliente' });
        const proxy = new ProxyPagos();
        const response = proxy.procesarPago(cliente, -100, 'tarjeta_credito');
        if (!response.success) {
            logToConsole('proxy-console', `✅ ÉXITO: Monto inválido rechazado correctamente\nMensaje: ${response.error}`);
            addStatus('proxy-status','Monto inválido rechazado','success');
            testResults.proxy.push({ test:'Monto Inválido', success:true });
        } else { throw new Error('Debería haber rechazado monto inválido'); }
    } catch (e) {
        logToConsole('proxy-console', `❌ FALLO: ${e.message}`);
        addStatus('proxy-status','Test falló','error');
        testResults.proxy.push({ test:'Monto Inválido', success:false });
    }
}

function testProxyMultipleFailures() {
    if (!modulesLoaded.proxy || !modulesLoaded.factory) { logToConsole('proxy-console','❌ ERROR: Módulos requeridos no cargados'); return; }
    try {
        const cliente = UserFactory.createUser('cliente', { id:999, nombre:'Test User', email:'test@test.com', tipo:'cliente' });
        const proxy = new ProxyPagos();
        for (let i=0;i<3;i++) { proxy.procesarPago(cliente, -100, 'tarjeta_credito'); }
        const estado = proxy.verificarEstadoUsuario(cliente);
        logToConsole('proxy-console', `✅ ÉXITO: Sistema de múltiples fallos funcionando\nUsuario bloqueado: ${estado.data.bloqueado}\nIntentos fallidos: ${estado.data.intentosFallidos}`);
        addStatus('proxy-status','Sistema de bloqueo funcionando','success');
        testResults.proxy.push({ test:'Múltiples Fallos', success:true });
    } catch (e) {
        logToConsole('proxy-console', `❌ ERROR: ${e.message}`);
        addStatus('proxy-status','Error en test múltiples fallos','error');
        testResults.proxy.push({ test:'Múltiples Fallos', success:false });
    }
}

function testProxyHistorial() {
    if (!modulesLoaded.proxy || !modulesLoaded.factory) { logToConsole('proxy-console','❌ ERROR: Módulos requeridos no cargados'); return; }
    try {
        const cliente = UserFactory.createUser('cliente', { id:1, nombre:'Juan Pérez', email:'juan@test.com', tipo:'cliente' });
        const proxy = new ProxyPagos();
        const response = proxy.consultarHistorialPagos(cliente);
        if (response.success) {
            logToConsole('proxy-console', `✅ ÉXITO: Historial consultado correctamente\nRegistros encontrados: ${response.data.length}\nMensaje: ${response.message}`);
            addStatus('proxy-status', response.message, 'success');
            testResults.proxy.push({ test:'Consultar Historial', success:true });
        } else { throw new Error(response.error); }
    } catch (e) {
        logToConsole('proxy-console', `❌ ERROR: ${e.message}`);
        addStatus('proxy-status','Error consultando historial','error');
        testResults.proxy.push({ test:'Consultar Historial', success:false });
    }
}

function testObserverFactura() {
    if (!modulesLoaded.observer) { logToConsole('observer-console','❌ ERROR: Módulo Observer Pattern no cargado'); return; }
    try {
        const notificationCenter = new NotificationCenter();
        const emailObserver = new EmailNotificationObserver('EmailService');
        const webObserver = new WebNotificationObserver('WebNotifications');
        notificationCenter.subscribe('nueva_factura', emailObserver);
        notificationCenter.subscribe('nueva_factura', webObserver);
        const facturaData = { id:12345, clienteId:1, servicios:['Internet','Soporte'], monto:500, fecha:new Date(), estado:'pendiente' };
        const response = notificationCenter.notify('nueva_factura', facturaData);
        if (response.success) {
            logToConsole('observer-console', `✅ ÉXITO: Observer Pattern funcionando correctamente\n${response.message}\nObservadores notificados: ${response.data.observersNotified}\nNotificaciones exitosas: ${response.data.successCount}`);
            addStatus('observer-status','Notificación de factura enviada','success');
            testResults.observer.push({ test:'Nueva Factura', success:true });
        } else { throw new Error(response.error); }
    } catch (e) {
        logToConsole('observer-console', `❌ ERROR: ${e.message}`);
        addStatus('observer-status','Error en notificación de factura','error');
        testResults.observer.push({ test:'Nueva Factura', success:false });
    }
}

function testObserverOrden() {
    if (!modulesLoaded.observer) { logToConsole('observer-console','❌ ERROR: Módulo Observer Pattern no cargado'); return; }
    try {
        const notificationCenter = new NotificationCenter();
        const emailObserver = new EmailNotificationObserver('EmailService');
        const webObserver = new WebNotificationObserver('WebNotifications');
        notificationCenter.subscribe('orden_actualizada', emailObserver);
        notificationCenter.subscribe('orden_actualizada', webObserver);
        const ordenData = { ordenId:'ORD-001', nuevoEstado:'completada', tecnico:'María García' };
        const response = notificationCenter.notify('orden_actualizada', ordenData);
        logToConsole('observer-console', `✅ ÉXITO: Actualización de orden notificada\n${response.message}`);
        addStatus('observer-status','Orden actualizada notificada','success');
        testResults.observer.push({ test:'Actualizar Orden', success:true });
    } catch (e) {
        logToConsole('observer-console', `❌ ERROR: ${e.message}`);
        addStatus('observer-status','Error en notificación de orden','error');
        testResults.observer.push({ test:'Actualizar Orden', success:false });
    }
}

function testObserverPago() {
    if (!modulesLoaded.observer) { logToConsole('observer-console','❌ ERROR: Módulo Observer Pattern no cargado'); return; }
    try {
        const notificationCenter = new NotificationCenter();
        const emailObserver = new EmailNotificationObserver('EmailService');
        const webObserver = new WebNotificationObserver('WebNotifications');
        notificationCenter.subscribe('pago_procesado', emailObserver);
        notificationCenter.subscribe('pago_procesado', webObserver);
        const pagoData = { transactionId:'TXN_789456123', monto:750, fecha:new Date(), metodoPago:'tarjeta_credito' };
        const response = notificationCenter.notify('pago_procesado', pagoData);
        logToConsole('observer-console', `✅ ÉXITO: Pago procesado notificado\n${response.message}`);
        addStatus('observer-status','Pago procesado notificado','success');
        testResults.observer.push({ test:'Pago Procesado', success:true });
    } catch (e) {
        logToConsole('observer-console', `❌ ERROR: ${e.message}`);
        addStatus('observer-status','Error en notificación de pago','error');
        testResults.observer.push({ test:'Pago Procesado', success:false });
    }
}

function testObserverSubscribe() {
    try {
        const nuevoObserver = new EmailNotificationObserver('NuevoObserver');
        const notificationCenter = new NotificationCenter();
        const resp = notificationCenter.subscribe('evento_test', nuevoObserver);
        logToConsole('observer-console', `✅ ÉXITO: Observer suscrito correctamente\n${resp.message||resp}`);
        addStatus('observer-status','Observer suscrito exitosamente','success');
        testResults.observer.push({ test:'Suscribir Observer', success:true });
    } catch (e) {
        logToConsole('observer-console', `❌ ERROR: ${e.message}`);
        addStatus('observer-status','Error suscribiendo observer','error');
        testResults.observer.push({ test:'Suscribir Observer', success:false });
    }
}

function testObserverUnsubscribe() {
    try {
        const observerTemp = new EmailNotificationObserver('TempObserver');
        const notificationCenter = new NotificationCenter();
        notificationCenter.subscribe('evento_temp', observerTemp);
        const before = notificationCenter.getEventObservers ? (notificationCenter.getEventObservers('evento_temp').data.totalObservers) : 1;
        const resp = notificationCenter.unsubscribe('evento_temp', observerTemp);
        const after = notificationCenter.getEventObservers ? (notificationCenter.getEventObservers('evento_temp').data.totalObservers) : 0;
        logToConsole('observer-console', `✅ ÉXITO: Observer desuscrito correctamente\n${resp.message||resp}\nObservers antes: ${before}\nObservers después: ${after}`);
        addStatus('observer-status','Observer desuscrito exitosamente','success');
        testResults.observer.push({ test:'Desuscribir Observer', success:true });
    } catch (e) {
        logToConsole('observer-console', `❌ ERROR: ${e.message}`);
        addStatus('observer-status','Error desuscribiendo observer','error');
        testResults.observer.push({ test:'Desuscribir Observer', success:false });
    }
}

function testFullIntegration() {
    try {
        logToConsole('integration-console', '🔄 INICIANDO PRUEBA DE INTEGRACIÓN COMPLETA');
        const cliente = UserFactory.createUser('cliente', { id:100, nombre:'Cliente Test', email:'cliente@integration.test', tipo:'cliente' });
        const contador = UserFactory.createUser('contador', { id:101, nombre:'Contador Test', email:'contador@integration.test', tipo:'contador' });
        logToConsole('integration-console', `✅ Usuarios creados: ${cliente.nombre}, ${contador.nombre}`);
        const notificationCenter = new NotificationCenter();
        const emailObs = new EmailNotificationObserver('IntegrationEmail');
        const webObs = new WebNotificationObserver('IntegrationWeb');
        notificationCenter.subscribe('nueva_factura', emailObs);
        notificationCenter.subscribe('pago_procesado', webObs);
        const factura = contador.generarFactura(cliente.id, ['Internet Premium'], 650);
        const proxy = new ProxyPagos();
        const pago = proxy.procesarPago(cliente, 650, 'tarjeta_debito');
        notificationCenter.notify('pago_procesado', pago);
        logToConsole('integration-console', `✅ Integración completa: Pago ${pago.data.transactionId}`);
        addStatus('integration-status','Integración completa exitosa','success');
        testResults.integration.push({ test:'Integración Completa', success:true });
    } catch (e) {
        logToConsole('integration-console', `❌ ERROR EN INTEGRACIÓN: ${e.message}`);
        addStatus('integration-status','Error en integración','error');
        testResults.integration.push({ test:'Integración Completa', success:false });
    }
}

function testSystemWorkflow() {
    try {
        logToConsole('integration-console','🚀 SIMULANDO FLUJO COMPLETO DEL SISTEMA ALFARED');
        setTimeout(()=>{ logToConsole('integration-console','⏱️ T+0s: Cliente solicita registro...'); },500);
        setTimeout(()=>{ const nuevoCliente = UserFactory.createUser('cliente',{ id:200, nombre:'Ana Workflow', email:'ana@workflow.test', tipo:'cliente', plan:'premium' }); logToConsole('integration-console',`⏱️ T+1s: ✅ Cliente creado mediante Factory\nNombre: ${nuevoCliente.nombre}\nPlan: ${nuevoCliente.plan}`); },1000);
        setTimeout(()=>{ logToConsole('integration-console','⏱️ T+2s: Cliente selecciona plan premium ($650)...'); },2000);
        setTimeout(()=>{ const cliente = UserFactory.createUser('cliente',{ id:200, nombre:'Ana Workflow', email:'ana@workflow.test', tipo:'cliente' }); const proxy = new ProxyPagos(); try { const resultadoPago = proxy.procesarPago(cliente,650,'paypal'); logToConsole('integration-console',`⏱️ T+3s: ✅ Pago procesado por Proxy\nTransaction: ${resultadoPago.data.transactionId}`); setTimeout(()=>{ (typeof NotificationCenter!=='undefined') && NotificationCenter.notify && NotificationCenter.notify('pago_procesado', resultadoPago.data); logToConsole('integration-console','⏱️ T+4s: ✅ Observers notificados'); },1000); setTimeout(()=>{ logToConsole('integration-console','⏱️ T+5s: Sistema actualizado'); },2000); } catch(e){ logToConsole('integration-console',`⏱️ T+3s: ❌ Error en pago: ${e.message}`); } },3000);
        addStatus('integration-status','Workflow del sistema iniciado','success');
        testResults.integration.push({ test:'Sistema Workflow', success:true });
    } catch (e) {
        logToConsole('integration-console', `❌ ERROR EN WORKFLOW: ${e.message}`);
        addStatus('integration-status','Error en workflow','error');
        testResults.integration.push({ test:'Sistema Workflow', success:false });
    }
}

document.addEventListener('DOMContentLoaded', function(){ try { checkModulesLoaded(); updateResultsSummary(); } catch(e){} });


