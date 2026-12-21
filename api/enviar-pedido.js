
import nodemailer from "nodemailer";

export default async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({
            error: "Método no permitido"
        });
    }

    const GMAIL_USER = process.env.GMAIL_USER;
    const GMAIL_APP_PASSWORD = process.env.GMAIL_APP_PASSWORD;
    const EMAIL_DESTINO = process.env.PEDIDOS_EMAIL;

    if (!GMAIL_USER || !GMAIL_APP_PASSWORD || !EMAIL_DESTINO) {
        return res.status(500).json({
            error: "Falta configurar Gmail en Vercel."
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
        const transporter = nodemailer.createTransport({
            service: "gmail",
            auth: {
                user: GMAIL_USER,
                pass: GMAIL_APP_PASSWORD.replace(/\s/g, "")
            }
        });

const productosTexto = pedido.productos.map(item => {
    const precioFinal = Number(item.precio_final).toLocaleString("es-AR");

    if (Number(item.descuento) > 0) {
        const precioOriginal = Number(item.precio_original).toLocaleString("es-AR");

        return `- ${item.titulo}
  Precio original: $${precioOriginal}
  Descuento: ${item.descuento}% OFF
  Precio final: $${precioFinal}`;
    }

    return `- ${item.titulo}: $${precioFinal}`;
}).join("\n\n");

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

        await transporter.sendMail({
            from: `"Zen & Zen Coleccionismo" <${GMAIL_USER}>`,
            to: EMAIL_DESTINO,
            subject: `Nuevo pedido Zen & Zen ${pedido.id ? "#" + pedido.id : ""}`,
            text: contenido
        });

        return res.status(200).json({
            success: true,
            message: "Pedido enviado por correo."
        });

    } catch (error) {
        console.error("Error enviando pedido:", error);

        return res.status(500).json({
            error: "No se pudo enviar el correo del pedido."
        });
    }
}
