// Controlador de la página de pagos (flujo conectado al backend)
// Requiere: controllers/config.js (apiFetch, getFacturasByCliente)

document.addEventListener('DOMContentLoaded', () => {
    const invoiceSearchForm = document.getElementById('invoiceSearchForm');
    const invoiceResult = document.getElementById('invoiceResult');

    // Buscar facturas por id_usuario y mostrar pendientes
    invoiceSearchForm && invoiceSearchForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const clienteId = parseInt(document.getElementById('searchCustomerId').value, 10);
        invoiceResult.innerHTML = '';

        const res = await getFacturasByCliente(clienteId);
        if (!res) {
            invoiceResult.innerHTML = '<p>Error consultando facturas.</p>';
            return;
        }
        if (res.success === false && (res.code === 'NO_TOKEN' || res.code === 'INVALID_TOKEN' || res.code === 'ACCESS_DENIED')) {
            invoiceResult.innerHTML = '<p>Debe iniciar sesión y consultar con su propio ID de usuario.</p>';
            return;
        }

        const facturas = Array.isArray(res.data) ? res.data : res;
        if (!facturas.length) {
            invoiceResult.innerHTML = '<p>No hay facturas pendientes.</p>';
            return;
        }

        // Render listado y mostrar botón "Pagar online" por factura
        const list = document.createElement('div');
        list.style.marginTop = '1rem';
        facturas.forEach((f) => {
            const item = document.createElement('div');
            item.style.cssText = 'padding:0.8rem 1rem; border: var(--border); background:#fff; margin-bottom:.6rem; display:flex; gap:1rem; align-items:center; justify-content:space-between;';
            const idFactura = f.id_factura || f.id;
            const montoFactura = Number(f.monto);
            const estado = (f.estado || '').toString().toUpperCase();
            const isPaid = estado === 'PAGADA';
            item.innerHTML = `
                <div>
                  <strong>Factura #${idFactura}</strong>
                  <div style="font-size:1.3rem; color:var(--light-color);">Vence: ${f.fecha_vencimiento || ''} • Estado: ${estado}</div>
                </div>
                <div style="display:flex; gap:.5rem; align-items:center;">
                  <span style="font-weight:600;">$${montoFactura.toLocaleString('es-CO')}</span>
                  ${isPaid ? '<span style="padding:.4rem .8rem; background:#4CAF50; color:#fff; border-radius:4px; font-size:1.2rem;">Pagada</span>' : `<button class="btn btn-pagar" data-id="${idFactura}" data-monto="${montoFactura}">Pagar online</button>`}
                </div>
            `;
            list.appendChild(item);
        });
        invoiceResult.appendChild(list);

        // Pago directo desde el listado
        list.querySelectorAll('.btn-pagar').forEach(btn => {
            btn.addEventListener('click', async () => {
                const factura_id = parseInt(btn.getAttribute('data-id'), 10);
                try {
                    const resp = await apiFetch('/pagos/mercadopago/preferencia', {
                        method: 'POST',
                        body: JSON.stringify({ factura_id })
                    });
                    if (resp && resp.success && resp.data && resp.data.init_point) {
                        window.location.href = resp.data.init_point;
                    } else {
                        mostrarMensaje(resp?.error || 'No se pudo iniciar el pago', 'error');
                    }
                } catch (e) {
                    mostrarMensaje('Error iniciando pago', 'error');
                }
            });
        });
    });

    // Si venimos del retorno de Mercado Pago, mostrar estado y refrescar si tenemos un ID ya consultado
    try {
        const params = new URLSearchParams(window.location.search);
        if (params.has('paid')) {
            const ok = params.get('paid') === '1';
            mostrarMensaje(ok ? 'Pago aprobado' : 'Pago no aprobado', ok ? 'success' : 'error');
            // Intento refrescar el resultado si aún está en pantalla
            const lastIdInput = document.getElementById('searchCustomerId');
            const idVal = lastIdInput && lastIdInput.value ? parseInt(lastIdInput.value, 10) : null;
            if (idVal) {
                setTimeout(() => invoiceSearchForm.dispatchEvent(new Event('submit')), 300);
            }
            // Limpia el query string
            window.history.replaceState({}, document.title, window.location.pathname);
        }
    } catch (_) {}
});


