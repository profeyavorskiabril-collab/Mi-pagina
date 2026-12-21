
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

// Escapar los datos del pedido para mostrarlos como texto en el HTML
const escapar = valor => String(valor ?? "").replace(
    /[&<>"']/g,
    caracter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[caracter]
);

const moneda = valor =>
    "$" + Number(valor).toLocaleString("es-AR");

const productosHTML = pedido.productos.map(item => `
    <tr>
        <td style="padding:14px 0; border-bottom:1px solid #e5e7eb;">
            <strong>${escapar(item.titulo)}</strong>

            ${Number(item.descuento) > 0 ? `
                <div style="color:#777; font-size:13px; text-decoration:line-through;">
                    ${moneda(item.precio_original)}
                </div>
                <div style="color:#397a20; font-size:13px;">
                    🏷️ ${escapar(item.descuento)}% OFF
                </div>
            ` : ""}
        </td>

        <td style="padding:14px 0; text-align:right; border-bottom:1px solid #e5e7eb;">
            <strong>${moneda(item.precio_final)}</strong>
        </td>
    </tr>
`).join("");
const mensajeContacto =
    `¡Hola! 👋 Somos Zen & Zen Coleccionismo. ` +
    `Recibimos tu pedido #${pedido.id || "Pendiente"}. ` +
    `Nos comunicamos para coordinar el pago y la entrega. ` +
    `¡Gracias por elegirnos! 👑`;

const preferencia = String(pedido.preferencia_contacto || "")
    .trim().toLowerCase();

let enlaceContacto = "";
let textoBoton = "";

if (preferencia.includes("whatsapp")) {
    const telefono = String(pedido.telefono || "").replace(/\D/g, "");

    if (/^\d{10,15}$/.test(telefono)) {
        enlaceContacto = `https://wa.me/${telefono}?text=${encodeURIComponent(mensajeContacto)}`;
        textoBoton = "Contactar por WhatsApp";
    }
} else if (preferencia.includes("email") || preferencia.includes("correo")) {
    const asunto = `Tu pedido #${pedido.id || "Pendiente"} - Zen & Zen`;

    enlaceContacto =
        `mailto:${encodeURIComponent(pedido.cliente_email)}` +
        `?subject=${encodeURIComponent(asunto)}` +
        `&body=${encodeURIComponent(mensajeContacto)}`;

    textoBoton = "Contactar por email";
}

const botonContactoHTML = enlaceContacto ? `
    <table role="presentation" cellspacing="0" cellpadding="0"
        style="margin:18px 0;">
        <tr>
            <td style="background:#17251d; border-radius:8px; text-align:center;">
                <a href="${escapar(enlaceContacto)}"
                    style="display:inline-block; padding:14px 22px;
                    color:#b8f56a; font-family:Arial,sans-serif;
                    font-size:15px; font-weight:bold; text-decoration:none;">
                    ${textoBoton}
                </a>
            </td>
        </tr>
    </table>
` : "";
const htmlPedido = `
<!DOCTYPE html>
<html lang="es">
<body style="margin:0; padding:20px 8px; background:#f1f4f1; font-family:Arial,sans-serif; color:#253329;">

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
        style="max-width:600px; margin:auto; background:#ffffff; border:1px solid #dce4dc; border-radius:14px;">

        <tr>
            <td style="background:#17251d; padding:28px 20px; text-align:center; border-radius:14px 14px 0 0;">
                <div style="font-size:30px; font-weight:bold; color:#b8f56a;">
                    👑 ZEN &amp; ZEN
                </div>
                <div style="font-size:14px; color:#d6e8d0; margin-top:5px;">
                    Coleccionismo
                </div>
            </td>
        </tr>

        <tr>
            <td style="padding:24px;">

                <h1 style="font-size:24px; margin:0 0 8px; color:#17251d;">
                    📦 ¡Nuevo pedido!
                </h1>

                <p style="margin:0 0 20px; color:#666;">
                    Pedido #${escapar(pedido.id || "Pendiente")}
                    · Pendiente
                </p>

                <h2 style="font-size:17px; border-bottom:2px solid #b8f56a; padding-bottom:8px;">
                    👤 Datos del cliente
                </h2>

                <p style="line-height:1.7; font-size:14px;">
                    <strong>Nombre:</strong> ${escapar(pedido.nombre || "No informado")}<br>
                    <strong>Email:</strong> ${escapar(pedido.cliente_email)}<br>
                    <strong>Teléfono:</strong> ${escapar(pedido.telefono || "No informado")}<br>
                    <strong>Contacto preferido:</strong> ${escapar(pedido.preferencia_contacto || "No informado")}
                </p>
${botonContactoHTML}
                <h2 style="font-size:17px; border-bottom:2px solid #b8f56a; padding-bottom:8px;">
                    🚚 Entrega y pago
                </h2>

                <p style="line-height:1.7; font-size:14px;">
                    <strong>Entrega:</strong> ${escapar(pedido.entrega || "No informado")}<br>
                    <strong>Dirección:</strong> ${escapar(pedido.direccion || "No corresponde")}<br>
                    <strong>Código postal:</strong> ${escapar(pedido.cp || "No corresponde")}<br>
                    <strong>Pago:</strong> ${escapar(pedido.pago || "A coordinar")}
                </p>

                <h2 style="font-size:17px; border-bottom:2px solid #b8f56a; padding-bottom:8px;">
                    🛍️ Productos solicitados
                </h2>

                <table width="100%" cellspacing="0" cellpadding="0"
                    style="font-size:14px;">
                    ${productosHTML}
                </table>

                <table width="100%" cellspacing="0" cellpadding="8"
                    style="margin-top:20px; font-size:14px;">
                    <tr>
                        <td>Subtotal</td>
                        <td style="text-align:right;">${escapar(pedido.subtotal)}</td>
                    </tr>
                    <tr>
                        <td>Envío</td>
                        <td style="text-align:right;">${escapar(pedido.envio)}</td>
                    </tr>
                    <tr style="background:#17251d; color:#b8f56a; font-size:20px;">
                        <td><strong>TOTAL</strong></td>
                        <td style="text-align:right;"><strong>${escapar(pedido.total)}</strong></td>
                    </tr>
                </table>

            </td>
        </tr>

        <tr>
            <td style="padding:14px; text-align:center; background:#e8efe8; color:#526453; font-size:12px;">
                Zen &amp; Zen Coleccionismo · Gestión de pedidos
            </td>
        </tr>

    </table>
</body>
</html>
`;

await transporter.sendMail({
    from: `"Zen & Zen Coleccionismo" <${GMAIL_USER}>`,
    to: EMAIL_DESTINO,
    subject: `Nuevo pedido Zen & Zen ${pedido.id ? "#" + pedido.id : ""}`,
    text: contenido,
    html: htmlPedido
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
