// Controlador de PQRS (simulación local)

function initPQRS() {
    const pqrsForm = document.getElementById('pqrsForm');
    const pqrsClear = document.getElementById('pqrsClear');
    const pqrsResult = document.getElementById('pqrsResult');

    if (pqrsForm) {
        pqrsForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            const payload = {
                tipo: document.getElementById('pqrsType').value,
                descripcion: document.getElementById('pqrsMessage').value.trim(),
                solicitante_id: parseInt(document.getElementById('pqrsUserId').value, 10)
            };
            try {
                const res = await apiFetch('/pqrs', {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });
                if (res && res.success) {
                    mostrarMensaje('PQRS enviada correctamente. Te contactaremos pronto.', 'success');
                    pqrsResult.textContent = `Radicado: ${res.data.id_pqrs || ''}`;
                    pqrsForm.reset();
                } else {
                    mostrarMensaje(res?.error || 'No se pudo registrar la PQRS.', 'error');
                }
            } catch (err) {
                mostrarMensaje('Error de red al registrar la PQRS.', 'error');
            }
        });
    }

    if (pqrsClear) {
        pqrsClear.addEventListener('click', function() {
            pqrsForm.reset();
            pqrsResult.textContent = '';
        });
    }
}

document.addEventListener('DOMContentLoaded', initPQRS);


