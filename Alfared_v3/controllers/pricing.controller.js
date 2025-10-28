// Controlador de planes y pagos

function configurarEventosPagos() {
    const planesContainer = document.querySelector('#pricing .box-container');
    if (!planesContainer) return;
    const planes = planesContainer.querySelectorAll('.box');
    planes.forEach((plan, index) => {
        const botonPlan = plan.querySelector('.btn');
        if (!botonPlan) return;
        botonPlan.addEventListener('click', function(e) {
            e.preventDefault();
            const currentUser = JSON.parse(sessionStorage.getItem('currentUser') || '{}');
            if (!currentUser.id) { mostrarMensaje('Debe iniciar sesión para seleccionar un plan', 'error'); return; }
            const precios = [250, 650, 1250];
            const monto = precios[index] || precios[0];
            procesarPagoSeguro(currentUser.id, monto, 'tarjeta_credito');
        });
    });
}

function procesarPagoSeguro(usuarioId, monto, metodoPago) {
    try {
        const resultado = alfaredSystem.procesarPago(usuarioId, monto, metodoPago);
        mostrarMensaje(`Pago procesado exitosamente. ID: ${resultado.transactionId}`, 'success');
    } catch (error) {
        mostrarMensaje(`Error en el pago: ${error.message}`, 'error');
    }
}

document.addEventListener('DOMContentLoaded', configurarEventosPagos);


