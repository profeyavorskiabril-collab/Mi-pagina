
export default async function handler(req, res) {
    // Solo aceptamos solicitudes POST
    if (req.method !== "POST") {
        return res.status(405).json({
            error: "Método no permitido"
        });
    }

    try {
        const { codigoPostal, modalidad, peso, dimensiones } = req.body || {};

        if (!codigoPostal || !modalidad || !peso || !dimensiones) {
            return res.status(400).json({
                error: "Faltan datos para cotizar el envío."
            });
        }

        // Próximo paso: conectar con la API oficial
        // de Correo Argentino usando credenciales privadas
        // configuradas en las variables de entorno de Vercel.

        return res.status(501).json({
            error: "La conexión con Correo Argentino todavía no está configurada."
        });

    } catch (error) {
        console.error("Error al cotizar envío:", error);

        return res.status(500).json({
            error: "No se pudo calcular el envío."
        });
    }
}
