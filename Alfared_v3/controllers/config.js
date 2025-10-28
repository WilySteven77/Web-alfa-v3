/**
 * @file config.js
 * @description Funciones de utilidad para interactuar con la API del backend de AlfaRed.
 */

// Usa el mismo host desde el que se sirve el frontend (ngrok o localhost)
const API_URL = (typeof window !== 'undefined' && window.location && window.location.origin)
  ? `${window.location.origin}/api/alfared`
  : 'http://localhost:3000/api/alfared';

/**
 * Obtiene el token de autenticación guardado en localStorage.
 * @returns {string|null} El token JWT o null si no existe.
 */
const getToken = () => {
    return localStorage.getItem('alfared_token');
};

/**
 * Realiza una petición a la API con manejo de autenticación.
 * @param {string} endpoint El endpoint de la API al que se llamará (ej. '/auth/login').
 * @param {object} options Opciones para la función fetch (method, headers, body).
 * @returns {Promise<object>} La respuesta de la API en formato JSON.
 */
const apiFetch = async (endpoint, options = {}) => {
    const token = getToken();
    const defaultHeaders = {
        'Content-Type': 'application/json',
    };

    if (token) {
        defaultHeaders['Authorization'] = `Bearer ${token}`;
    }

    const config = {
        ...options,
        headers: {
            ...defaultHeaders,
            ...options.headers,
        },
    };

    try {
        const response = await fetch(`${API_URL}${endpoint}`, config);
        const data = await response.json();

        if (!response.ok) {
            console.error('Error en la respuesta de la API:', data);
        }

        return data;

    } catch (error) {
        console.error('Error de conexión con la API:', error);
        return { success: false, error: 'No se pudo conectar con el servidor.', code: 'NETWORK_ERROR' };
    }
};

// =======================================================
//                FUNCIONES DE AUTENTICACIÓN
// =======================================================

/**
 * Inicia sesión de un usuario.
 * @param {string} email 
 * @param {string} contrasena 
 * @returns {Promise<object>} La respuesta de la API.
 */
const login = async (email, contrasena) => {
    const response = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, contrasena }),
    });

    if (response.success && response.data.token) {
        localStorage.setItem('alfared_token', response.data.token);
    }

    return response;
};

/**
 * Cierra la sesión del usuario eliminando el token.
 */
const logout = () => {
    localStorage.removeItem('alfared_token');
    console.log('Sesión cerrada.');
    // Aquí podrías redirigir al usuario a la página de login
    // window.location.href = '/views/login.html';
};

/**
 * Registra un nuevo usuario.
 * @param {object} userData Objeto con { nombre, apellido, email, contrasena, rol_id }
 * @returns {Promise<object>} La respuesta de la API.
 */
const register = async (userData) => {
    return await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify(userData),
    });
};

// =======================================================
//                FUNCIONES DE LA APLICACIÓN
// =======================================================

/**
 * Obtiene las facturas de un cliente.
 * @param {number} clienteId El ID del cliente.
 * @returns {Promise<object>} La respuesta de la API.
 */
const getFacturasByCliente = async (clienteId) => {
    return await apiFetch(`/facturas/${clienteId}`);
};

/**
 * Obtiene el historial de pagos de un usuario.
 * @param {number} usuarioId El ID del usuario.
 * @returns {Promise<object>} La respuesta de la API.
 */
const getPagosByUsuario = async (usuarioId) => {
    return await apiFetch(`/pagos/${usuarioId}`);
};

/**
 * Crea una nueva PQRS.
 * @param {string} tipo El tipo de PQRS (PETICION, QUEJA, etc.).
 * @param {string} descripcion La descripción detallada.
 * @returns {Promise<object>} La respuesta de la API.
 */
const createPqrs = async (tipo, descripcion) => {
    return await apiFetch('/pqrs', {
        method: 'POST',
        body: JSON.stringify({ tipo, descripcion }),
    });
};

/**
 * Obtiene los datos del dashboard para un usuario.
 * @param {number} usuarioId El ID del usuario.
 * @returns {Promise<object>} La respuesta de la API.
 */
const getDashboardData = async (usuarioId) => {
    return await apiFetch(`/dashboard/${usuarioId}`);
};


// Ejemplo de cómo decodificar el token para obtener datos del usuario en el frontend
const getUserDataFromToken = () => {
    const token = getToken();
    if (!token) return null;
    try {
        // El token se divide en 3 partes: header, payload, signature
        const payloadBase64 = token.split('.')[1];
        const decodedPayload = atob(payloadBase64);
        return JSON.parse(decodedPayload);
    } catch (error) {
        console.error('Error al decodificar el token:', error);
        return null;
    }
};
