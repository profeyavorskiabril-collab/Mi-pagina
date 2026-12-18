
export default async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({
            error: "Método no permitido"
        });
    }

    const API_KEY = process.env.RESEND_API_KEY;
    const EMAIL_DESTINO = process.env.PEDIDOS_EMAIL;
    const EMAIL_REMITENTE =
        process.env.RESEND_FROM_EMAIL || "Zen & Zen <onboarding@resend.dev>";

    if (!API_KEY || !EMAIL_DESTINO) {
        return res.status(500).json({
            error: "Falta configurar el envío de correo en Vercel."
        });
    }

    const { pedido } = req.body || {};

    if (
        !pedido ||
        !pedido.cliente_email ||
        !Array.isArray(pedido.productos) ||
        pedido.productos.length === 0
    ) {
        return res.status(400).json({
            error: "Los datos del pedido están incompletos."
        });
    }

    try {
        const productosTexto = pedido.productos.map(item =>
            `- ${item.titulo}: $${Number(item.precio_final).toLocaleString("es-AR")}`
        ).join("\n");

        const contenido = `
NUEVO PEDIDO - ZEN & ZEN

Número de pedido: ${pedido.id || "Pendiente"}

DATOS DEL CLIENTE
Nombre: ${pedido.nombre || "No informado"}
Email: ${pedido.cliente_email}
Teléfono: ${pedido.telefono || "No informado"}
Preferencia de contacto: ${pedido.preferencia_contacto || "No informada"}

ENTREGA
Método: ${pedido.entrega || "No informado"}
Dirección: ${pedido.direccion || "No corresponde"}
Código postal: ${pedido.cp || "No corresponde"}

PAGO
${pedido.pago || "A coordinar"}

PRODUCTOS
${productosTexto}

Subtotal: ${pedido.subtotal || "No informado"}
Envío: ${pedido.envio || "No informado"}
TOTAL: ${pedido.total || "No informado"}
        `;

        const respuesta = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${API_KEY}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                from: EMAIL_REMITENTE,
                to: [EMAIL_DESTINO],
                subject: `Nuevo pedido Zen & Zen ${pedido.id ? "#" + pedido.id : ""}`,
                text: contenido
            })
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            console.error("Error de Resend:", resultado);

            return res.status(502).json({
                error: "No se pudo enviar el correo del pedido."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Pedido enviado por correo."
        });

    } catch (error) {
        console.error("Error enviando pedido:", error);

        return res.status(500).json({
            error: "Error interno al enviar el pedido."
        });
    }
}
