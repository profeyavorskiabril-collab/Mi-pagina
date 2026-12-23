// ==========================================
// 1. CONFIGURACIÓN GLOBALES Y SUPABASE
// ==========================================
const SUPABASE_URL = "https://xyfrahshzeeftlnleazd.supabase.co"; 
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh5ZnJhaHNoemVlZnRsbmxlYXpkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTEyNDA0MDAsImV4cCI6MjEwNjgxNjQwMH0.ihFCqFpASz9hV7knqMt_87OR59KGJqkH4AoQB88Y8JM"; 

let productos = [];
let usuariosRegistrados = JSON.parse(localStorage.getItem('zen_usuarios')) || [];
let usuarioActivo = JSON.parse(localStorage.getItem('zen_sesion')) || null;
let carrito = JSON.parse(localStorage.getItem('zen_carrito')) || [];

let tipoAuthActual = 'login';
let indiceSlideActual = 0;
let categoriaActual = 'Todos';
let subcategoriaActual = 'Todos';

// Inicialización del cliente de base de datos (UNA SOLA DECLARACIÓN)
// CORREGIDO: No usamos "let" ni "const". Asignamos el cliente directo al objeto global existente.
if (window.supabase && window.supabase.createClient) {
    window.supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
}
function renderizarTienda() {
    // Al principio o al final de tu lógica que dibuja los productos en #products-grid:
    const spinnerTienda = document.getElementById('tienda-cargando');
    if (spinnerTienda) {
        spinnerTienda.style.display = 'none'; // Se apaga cuando los productos ya están listos
    }
    
    // ... Tu forEach actual de productos ...
}

// ==========================================================
// ARRANQUE AUTOMÁTICO DE LA TIENDA (ÚNICO ARRANQUE MAESTRO)
// ==========================================================
document.addEventListener("DOMContentLoaded", async () => {
    console.log("🚀 Iniciando arranque maestro de Zen & Zen de forma segura...");

    // 1. Inicializar Supabase si hace falta
    if (window.supabase && window.supabase.createClient && typeof window.supabase.from !== 'function') {
        window.supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    }
    
    // 2. Enlazamos los formularios primero para asegurar que los botones respondan siempre
    const formPerfil = document.getElementById('perfil-form');
    if (formPerfil) formPerfil.addEventListener('submit', guardarDatosPerfil);

    const formAdmin = document.getElementById('product-form');
    if (formAdmin) formAdmin.addEventListener('submit', agregarProductoAdmin);

    // 🌟 AGREGADO AQUÍ ADENTRO DEL PASO 2: Enlazamos de forma segura el formulario de login
    const formAuth = document.getElementById('auth-form');
    if (formAuth) formAuth.addEventListener('submit', procesarIdentificacionUsuario);

    // 3. BLINDAJE INTERNO: Activamos el buscador de forma segura dentro del flujo principal
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        console.log("🔍 Buscador detectado y activado correctamente.");
        searchInput.addEventListener('input', (e) => {
            const texto = e.target.value.toLowerCase();
            document.querySelectorAll('.product-card').forEach(tarjeta => {
                const tituloEl = tarjeta.querySelector('.product-title');
                if (tituloEl) {
                    const titulo = tituloEl.textContent.toLowerCase();
                    tarjeta.style.display = titulo.includes(texto) ? "flex" : "none";
                }
            });
        });
    }

    // 4. Sincronizamos los favoritos del usuario desde la nube
    if (typeof sincronizarFavoritosAlIngresar === 'function') {
        await sincronizarFavoritosAlIngresar();
    }

    // 5. Cargamos los datos asincrónicos de los productos desde la nube
    try {
        await traerProductosDesdeNube();
    } catch (e) {
        console.warn("No se pudieron cargar los productos en el arranque:", e.message);
    }
    
    // 6. Aplicamos la interfaz de usuario activa si inició sesión
    if (usuarioActivo) {
        try {
            aplicarInterfazUsuario();
        } catch (e) {
            console.warn("No se pudo aplicar la interfaz de usuario:", e.message);
        }
    }

    // 7. Renderizamos el carrito si tenía artículos guardados
    if (carrito.length > 0 && typeof actualizarCarritoVisual === 'function') {
        actualizarCarritoVisual();
    }
});

// ==========================================
// CERRAR MENÚ AL HACER CLIC EN CUALQUIER PARTE
// ==========================================
document.addEventListener('click', function(evento) {
    const menu = document.querySelector('.nav-menu');
    const botonMenu = document.querySelector('.menu-hamburger'); // <--- REEMPLAZA CON LA CLASE DE TU BOTÓN DE HAMBURGUESA

    // Si el menú no existe en la página o no está activo, no hacemos nada
    if (!menu || !menu.classList.contains('active')) return;

    // Verificamos si el clic fue FUERA del menú y FUERA del botón que lo abre
    if (!menu.contains(evento.target) && (!botonMenu || !botonMenu.contains(evento.target))) {
        menu.classList.remove('active');
    }
});
// ==========================================================
// SENSOR DEL BOTÓN "ATRÁS" DEL CELULAR (CONECTADO A TU FUNCIÓN)
// ==========================================================
window.addEventListener('popstate', function(evento) {
    // Si el historial del teléfono tiene guardada una sección previa
    if (evento.state && evento.state.seccion) {
        
        // Activamos el escudo para que no se duplique el historial al volver atrás
        window.evitarPushState = true;
        
        // Llamamos a tu función para renderizar la pantalla anterior
        mostrarSeccion(evento.state.seccion);
        
        // Apagamos el escudo para futuros clics normales
        window.evitarPushState = false;
        
    } else {
        // Si vuelve al inicio del historial de la web, lo mandamos a la portada de la tienda
        window.evitarPushState = true;
        mostrarSeccion('inicio');
        window.evitarPushState = false;
    }
});

// Guardamos el estado inicial apenas el cliente entra a tu tienda por primera vez
// ==========================================
// 1. CONTROL DE SECCIONES Y DETECTOR MAESTRO
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    // 🧠 REVISIÓN DE SEGURIDAD PRIMERO: Si viene del mail de recuperación, congelamos las rutas
    const hash = window.location.hash;
    if (hash && hash.includes("type=recovery") && hash.includes("access_token=")) {
        console.log("🔑 Retorno seguro detectado. Congelando secciones para cambiar contraseña.");
        window.evitarPushState = true;
        
        // Ejecutamos el detector para levantar el modal flotante inmediatamente

        return; // Detenemos el inicio común para que no tape el modal
    }

    // Si es una entrada común sin token, registramos el inicio normalmente
    const seccionInicial = window.location.hash ? window.location.hash.substring(1) : 'inicio';
    history.replaceState({ seccion: seccionInicial }, "", "#" + seccionInicial);
});

// ==========================================
// 2. CONEXIÓN Y CARGA DEL CATÁLOGO
// ==========================================
async function traerProductosDesdeNube() {
    try {
        if (!supabase) throw new Error("Servidor no inicializado");
        const { data, error } = await supabase.from('productos').select('*') .order('id', { ascending: false });
        if (error) throw error;
        productos = data || [];
    } catch (err) {
        console.warn("Error de conexión, usando catálogo vacío:", err.message);
        productos = [];
    }
    renderizarProductos();
}
// ==========================================
// CÁLCULO DE DESCUENTOS
// ==========================================
function tieneDescuento(producto) {
    const porcentaje = Number(producto.descuento) || 0;
    const stock = Number(producto.stock);

    return stock > 0 && porcentaje > 0 && porcentaje <= 100;
}

function obtenerPrecioConDescuento(producto) {
    const precioOriginal = Number(producto.precio) || 0;

    if (!tieneDescuento(producto)) return precioOriginal;

    const porcentaje = Number(producto.descuento);
    return Math.round(precioOriginal * (1 - porcentaje / 100));
}
function renderizarProductos() {
    const grid = document.getElementById('products-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const filtrados = productos.filter(p => {
       //elimina el producto if (parseInt(p.stock) === -1) return false;
        const cumpleCat = (categoriaActual === 'Todos' || p.categoria === categoriaActual);
        const cumpleSub = (subcategoriaActual === 'Todos' || p.subcategoria.toLowerCase() === subcategoriaActual.toLowerCase());
        return cumpleCat && cumpleSub;
    });
    filtrados.sort((a, b) => {
        if (parseInt(a.stock) === -1) return 1;
        if (parseInt(b.stock) === -1) return -1;
        return 0;
    });
    const spinnerTienda = document.getElementById('tienda-cargando');

    if (filtrados.length === 0) {
        if (spinnerTienda) spinnerTienda.style.display = 'none';
        grid.innerHTML = '<p style="padding:40px; color:#aaa; grid-column:1/-1; text-align:center;">El catálogo está vacío o las piezas se encuentran reservadas.</p>';
        return;
    }
    const selectorOrden = document.getElementById('sort-select');
    const metodoOrden = selectorOrden ? selectorOrden.value : 'predeterminado';

    if (metodoOrden === 'precio-menor') {
        // Ordena de menor a mayor precio
        filtrados.sort((a, b) => parseFloat(a.precio || 0) - parseFloat(b.precio || 0));
    } else if (metodoOrden === 'precio-mayor') {
        // Ordena de mayor a menor precio
        filtrados.sort((a, b) => parseFloat(b.precio || 0) - parseFloat(a.precio || 0));
    } else if (metodoOrden === 'alfabetico-az') {
        // Ordena alfabéticamente de la A a la Z
        filtrados.sort((a, b) => (a.titulo || "").localeCompare(b.titulo || ""));
    }
    filtrados.forEach(p => {
        // ==========================================================
        // CORRECCIÓN DINÁMICA: Extraemos solo la primera foto para el catálogo
        // ==========================================================
        let imagenPortada = p.imagen;
        if (p.imagen && p.imagen.includes(',')) {
            imagenPortada = p.imagen.split(',')[0]; // Tomamos la primera URL limpia
        }

        const card = document.createElement('div');
        card.classList.add('product-card');
        card.onclick = () => abrirDetalleProducto(p.id);
                
        let cartelStock = '';

        if (parseInt(p.stock) === 0) {
            cartelStock = `<div class="reservado-badge">🔒 RESERVADO</div>`;
        } else if (parseInt(p.stock) === -1) {
            cartelStock = `<div class="agotado-badge">⊘ AGOTADO</div>`;
        }

let cartelDescuento = '';

if (tieneDescuento(p)) {
    cartelDescuento = `
        <div class="descuento-badge">
            <i class="fas fa-tag"></i>
            -${Number(p.descuento)}% OFF
        </div>
    `;
}

        // Lógica inteligente de verificación de favoritos
        let esFavorito = false;
        if (typeof usuarioActivo !== 'undefined' && usuarioActivo && usuarioActivo.favoritos) {
            esFavorito = usuarioActivo.favoritos.map(id => String(id).trim()).includes(String(p.id).trim());
        }

        // Usamos tu clase '.activo' si el producto ya está en favoritos
        const claseActivo = esFavorito ? 'activo' : '';

        // INYECTAMOS TU ESTRUCTURA PREMIUM UTILIZANDO 'imagenPortada'
        card.innerHTML += `
<div class="product-card-media-wrapper">
    ${cartelStock}
    ${cartelDescuento}
    <img src="${imagenPortada}" loading="lazy">
                
                <!-- Botón de Favorito con tu estilo .btn-favorito -->
                <button class="btn-favorito ${claseActivo}" 
                        onclick="event.stopPropagation(); toggleFavoritoDesdeGrid('${p.id}')" 
                        title="${esFavorito ? 'Quitar de favoritos' : 'Agregar a favoritos'}">
                    <svg class="icono-corazon" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
                    </svg>
                </button>
            </div>


<div class="product-info">
    <div class="product-tags-footer">
        <span class="tag-condition">${p.condicion}</span>
    </div>
    <h3 class="product-title">${p.titulo}</h3>



    ${tieneDescuento(p) ? `
        <div class="precio-con-descuento" style="display: block !important;">
            <span style="display: block !important; color: #999; font-size: 13px; text-decoration: line-through;">
                $${Number(p.precio).toLocaleString('es-AR')}
            </span>
            <p class="product-price">
                $${obtenerPrecioConDescuento(p).toLocaleString('es-AR')}
            </p>
        </div>
    ` : `
        <p class="product-price">
            $${Number(p.precio).toLocaleString('es-AR')}
        </p>
    `}

</div>`;
            
grid.appendChild(card);
});


    if (spinnerTienda) {
        spinnerTienda.style.display = 'none';
    }
}

// ==========================================================
// 🛡️ ESCUDO INTELIGENTE: PREVENIR SALTO AUTOMÁTICO A FAVORITOS
// ==========================================================
// Creamos una variable global en la memoria de la página para frenar el desvío
window.bloquearSaltoFavoritos = false;

async function toggleFavoritoDesdeGrid(productoId) {

    if (!usuarioActivo) {
        if (typeof abrirModalAuth === 'function') abrirModalAuth();
        return;
    }

    if (!Array.isArray(usuarioActivo.favoritos)) {
        usuarioActivo.favoritos = [];
    }

    const idBuscado = String(productoId).trim();

    const favoritosAnteriores = [...usuarioActivo.favoritos];

    const yaEsFavorito = usuarioActivo.favoritos.some(
        id => String(id).trim() === idBuscado
    );

    // Agregar o quitar el favorito
    if (yaEsFavorito) {
        usuarioActivo.favoritos = usuarioActivo.favoritos.filter(
            id => String(id).trim() !== idBuscado
        );
    } else {
        usuarioActivo.favoritos.push(idBuscado);
    }

    // Actualizar visualmente los corazones
    if (typeof renderizarProductos === 'function') {
        renderizarProductos();
    }

    try {

        // Guardar directamente en la tabla usuarios
        const { error } = await window.supabase
            .from('usuarios')
            .update({
                favoritos: usuarioActivo.favoritos
            })
            .eq('email', usuarioActivo.email);

        if (error) throw error;

        // Actualizar la sesión local únicamente si se guardó correctamente
        localStorage.setItem(
            'zen_sesion',
            JSON.stringify(usuarioActivo)
        );

        console.log("⭐ Favoritos guardados correctamente.");

    } catch (error) {

        // Revertir el cambio si Supabase falla
        usuarioActivo.favoritos = favoritosAnteriores;

        if (typeof renderizarProductos === 'function') {
            renderizarProductos();
        }

        console.error("Error guardando favoritos:", error);

        alert("No se pudieron guardar los favoritos. Intentá nuevamente.");
    }
}


function cambiarOrdenamiento() {
    renderizarProductos();
}


function filtrarCategoria(cat) {
    categoriaActual = cat; 
    subcategoriaActual = 'Todos';
    
    const t = document.getElementById('seccion-titulo');
    if (t) t.textContent = cat === 'Todos' ? 'Artículos en Exhibición' : `Catálogo: ${cat}`;
    
    mostrarSeccion('tienda');
    renderizarProductos();

    // 💡 CORRECCIÓN INTEGRADA:
    // Si la categoría es 'Figuras' y estamos en celular (pantalla chica), 
    // NO cerramos el menú para dejar que el submenú se abra en pantalla.
    if (cat === 'Figuras' && window.innerWidth <= 768) {
        // Buscamos el elemento contenedor de FIGURAS para ponerle la clase active y desplegarlo
        const botonFiguras = document.querySelector('.dropdown-toggle') || document.querySelector('.nav-menu a[href*="figuras"]');
        if (botonFiguras && botonFiguras.parentElement) {
            botonFiguras.parentElement.classList.toggle('active');
        }
    } else {
        // Para cualquier otra categoría común (o en computadora), cerramos el menú normalmente
        const menu = document.querySelector('.nav-menu');
        if (menu) menu.classList.remove('active');
    }
}

function filtrarSubcategoria(cat, subcat) {
    categoriaActual = cat; 
    subcategoriaActual = subcat;
    
    const t = document.getElementById('seccion-titulo');
    if (t) t.textContent = `${cat} ‣ ${subcat}`;
    
    mostrarSeccion('tienda');
    renderizarProductos();
    
    // Al hacer clic en la subcategoría final (Ej: Marvel, DC), ahí sí cerramos el menú por completo
    const menu = document.querySelector('.nav-menu');
    if (menu) menu.classList.remove('active');
}

function mostrarSeccion(seccion) {
    document.getElementById('view-inicio').classList.toggle('hidden', seccion !== 'inicio');
    document.getElementById('view-tienda').classList.toggle('hidden', seccion !== 'tienda');
    document.getElementById('view-vender').classList.toggle('hidden', seccion !== 'vender');
    document.getElementById('view-perfil').classList.toggle('hidden', seccion !== 'perfil');
    document.getElementById('view-carrito').classList.toggle('hidden', seccion !== 'carrito');
    document.getElementById('view-favoritos').classList.toggle('hidden', seccion !== 'favoritos');
    document.getElementById('view-detalle').classList.toggle('hidden', seccion !== 'detalle');
    document.getElementById('sobre-nosotros-section').classList.toggle('hidden', seccion !== 'nosotros');
    document.getElementById('view-exito-compra').classList.toggle('hidden', seccion !== 'exito-compra');
    document.getElementById('view-pedidos').classList.toggle('hidden', seccion !== 'pedidos');

    // 🎯 CONTROL INTEGRADO E INTELIGENTE PARA EL CARRITO
    const carritoSeccion = document.getElementById('view-carrito');
    const modoGuardado = localStorage.getItem("zen_theme");
    const esClaro = modoGuardado === "light";
if (seccion === 'carrito') {
    actualizarCarritoUI();

    // Verificamos precios, descuentos y stock al abrir el carrito
    sincronizarCarritoConNube().then(resultado => {
        if (!resultado.ok) {
            alert("No pudimos verificar los productos en este momento. Revisá tu conexión e intentá nuevamente.");
            return;
        }

        if (resultado.cambios) {
            let mensaje = "Actualizamos tu carrito porque hubo cambios.";

            if (resultado.eliminados && resultado.eliminados.length > 0) {
                mensaje += "\n\nProductos que ya no están disponibles:\n- " +
                    resultado.eliminados.join("\n- ");
            }

            mensaje += "\n\nRevisá los precios y el total antes de continuar.";
            alert(mensaje);
        }
    });
        
        // Sincronizamos las clases del contenedor según el tema activo sin romper el body
        if (carritoSeccion) {
            if (esClaro) {
                carritoSeccion.classList.add("modo-claro-carrito");
                carritoSeccion.classList.add("light-mode");
            } else {
                carritoSeccion.classList.remove("modo-claro-carrito");
                carritoSeccion.classList.remove("light-mode");
            }
        }
    } else {
        // Para el resto de las secciones comunes
        if (esClaro) {
            document.body.classList.add('light-mode');
        } else {
            document.body.classList.remove('light-mode');
        }
    }

    if (!window.evitarPushState) {
        history.pushState({ seccion: seccion }, "", "#" + seccion);
    }
        window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
}


// ==========================================================
// 🛡️ ESCUDO NATIVO: ANULADOR DE MODO CLARO DENTRO DEL CARRITO
// ==========================================================
function forzarCarritoSiempreOscuro() {
    const carritoSeccion = document.getElementById('view-carrito');
    if (!carritoSeccion) return;

    // 1. Le quitamos la clase light-mode a la sección completa para que use tu CSS oscuro original
    carritoSeccion.classList.remove('light-mode');
    
    // 2. Le prohibimos la entrada al modo claro a CUALQUIER elemento interno o tarjeta inyectada
    const todosLosSubelementos = carritoSeccion.querySelectorAll('*');
    todosLosSubelementos.forEach(elemento => {
        elemento.classList.remove('light-mode');
    });

    // 3. Forzamos los colores base de tu búnker nocturno por código directo
    carritoSeccion.style.setProperty('background', '#0b0e14', 'important');
    carritoSeccion.style.setProperty('background-color', '#0b0e14', 'important');
    carritoSeccion.style.setProperty('color', '#ffffff', 'important');

    console.log("🔒 Escudo Zen: Se anuló el modo claro dentro del carrito con éxito.");
}
//======================CARRUCEL====================

let intervaloCarrusel;

function iniciarCarrusel() {
    const carousel = document.getElementById('carousel');
    const indicadores = document.getElementById('carousel-indicadores');

    if (!carousel || !indicadores) return;

    const cantidad = carousel.children.length;

    // Crear indicadores
    indicadores.innerHTML = '';

    for (let i = 0; i < cantidad; i++) {
        const punto = document.createElement('button');
        punto.className = 'carousel-indicador';
        punto.type = 'button';
        punto.setAttribute('aria-label', `Ir a la imagen ${i + 1}`);
        punto.onclick = () => irASlide(i);
        indicadores.appendChild(punto);
    }

    actualizarCarrusel();

    clearInterval(intervaloCarrusel);
    intervaloCarrusel = setInterval(() => cambiarSlide(1), 6000);
}

function actualizarCarrusel() {
    const carousel = document.getElementById('carousel');
    const indicadores = document.querySelectorAll('.carousel-indicador');

    if (!carousel) return;

    const cantidad = carousel.children.length;
    if (cantidad === 0) return;

    carousel.style.width = `${cantidad * 100}%`;

    Array.from(carousel.children).forEach(imagen => {
        imagen.style.width = `${100 / cantidad}%`;
        imagen.style.flexShrink = '0';
    });

    carousel.style.transform =
        `translateX(-${indiceSlideActual * (100 / cantidad)}%)`;

    indicadores.forEach((punto, i) => {
        punto.classList.toggle('activo', i === indiceSlideActual);
    });
}

function cambiarSlide(dir) {
    const carousel = document.getElementById('carousel');
    if (!carousel) return;

    const cantidad = carousel.children.length;
    if (cantidad === 0) return;

    indiceSlideActual = (indiceSlideActual + dir + cantidad) % cantidad;

    actualizarCarrusel();
}

function irASlide(indice) {
    indiceSlideActual = indice;
    actualizarCarrusel();

    clearInterval(intervaloCarrusel);
    intervaloCarrusel = setInterval(() => cambiarSlide(1), 6000);
}

window.addEventListener('load', () => {
    iniciarCarrusel();
});

// ==========================================
// FUNCIONES DE CONTROL DE MODAL AUTH
// ==========================================
function abrirModalAuth() {
    if (usuarioActivo) mostrarSeccion('perfil');
    else document.getElementById('modal-auth').classList.add('open');
    const menu = document.querySelector('.nav-menu');
        if (menu) menu.classList.remove('active');
}
function cerrarModalAuth() { document.getElementById('modal-auth').classList.remove('open'); }

function cambiarAuthTab(tab) {
    tipoAuthActual = tab;
    document.getElementById('tab-login').classList.toggle('active', tab === 'login');
    document.getElementById('tab-register').classList.toggle('active', tab === 'register');
    document.getElementById('auth-title').textContent = tab === 'login' ? 'Identificación' : 'Registro de Coleccionista';
    document.getElementById('btn-auth-submit').textContent = tab === 'login' ? 'Entrar' : 'Registrarse';
// Agrega esto dentro de tu función cambiarAuthTab(tab):
const helperRow = document.getElementById('auth-forget-row');
if (helperRow) {
    helperRow.style.display = tab === 'login' ? 'flex' : 'none';
}

}
//USUARIO

async function procesarIdentificacionUsuario(e) {
    e.preventDefault();

    const email = document.getElementById('auth-email').value.trim().toLowerCase();
    const pass = document.getElementById('auth-pass').value;

    // INICIO DE SESIÓN CON SUPABASE AUTH
   
// INICIO DE SESIÓN CON SUPABASE AUTH
if (tipoAuthActual !== 'register') {
    try {

        // 1. Intentar ingresar normalmente.
        let ingreso = await window.supabase.auth.signInWithPassword({
            email: email,
            password: pass
        });

        // 2. Si no existe en Auth, intentar migrar la cuenta antigua.
        if (ingreso.error) {

            const respuestaMigracion = await fetch('/api/migrar-cuenta', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    email: email,
                    password: pass
                })
            });

           const textoMigracion = await respuestaMigracion.text();

let resultadoMigracion;

try {
    resultadoMigracion = JSON.parse(textoMigracion);
} catch (error) {
    console.error("RESPUESTA REAL DE MIGRACIÓN:", textoMigracion);
    throw new Error(
        "El servidor devolvió un error. Revisá la consola y los Logs de Vercel."
    );
}

            if (!respuestaMigracion.ok) {
                throw new Error(
                    resultadoMigracion.error ||
                    'No se pudo ingresar a la cuenta.'
                );
            }

            // 3. Volver a intentar el ingreso con la cuenta migrada.
            ingreso = await window.supabase.auth.signInWithPassword({
                email: email,
                password: pass
            });

            if (ingreso.error) throw ingreso.error;
        }

        // 4. Recuperar el perfil existente.
        const { data: perfil, error: perfilError } =
            await window.supabase
                .from('usuarios')
                .select('*')
                .eq('email', email)
                .maybeSingle();

        if (perfilError) throw perfilError;

        usuarioActivo = perfil || {
            email: email,
            rol: 'cliente',
            nombre: '',
            telefono: '',
            direccion: '',
            cp: '',
            favoritos: []
        };

        localStorage.removeItem('zen_sesion');
        localStorage.setItem(
            'zen_sesion',
            JSON.stringify(usuarioActivo)
        );

        aplicarInterfazUsuario();
        cerrarModalAuth();

        if (typeof sincronizarFavoritosAlIngresar === 'function') {
            sincronizarFavoritosAlIngresar();
        }

        alert('¡Ingreso exitoso! Bienvenido.');

    } catch (err) {
        console.error('Error de inicio de sesión:', err);
        alert(err.message || 'No se pudo iniciar sesión. Revisá tu correo y contraseña.');
    }

    return;
}

    

    // El registro lo adaptaremos al nuevo sistema de autenticación
   
    // REGISTRO DE NUEVO USUARIO
    try {
        const respuesta = await fetch('/api/registrar', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                email: email,
                password: pass
            })
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(resultado.error || 'No se pudo crear la cuenta.');
        }

        // Iniciar sesión automáticamente después del registro.
        const { data: authData, error: authError } =
            await window.supabase.auth.signInWithPassword({
                email: email,
                password: pass
            });

        if (authError) throw authError;

        // Recuperar el perfil recién creado.
        const { data: perfil, error: perfilError } =
            await window.supabase
                .from('usuarios')
                .select('*')
                .eq('email', email)
                .maybeSingle();

        if (perfilError) throw perfilError;

        usuarioActivo = perfil || {
            email: email,
            rol: 'cliente',
            nombre: '',
            telefono: '',
            direccion: '',
            cp: '',
            favoritos: []
        };

        localStorage.removeItem('zen_sesion');
        localStorage.setItem(
            'zen_sesion',
            JSON.stringify(usuarioActivo)
        );

        aplicarInterfazUsuario();
        cerrarModalAuth();

        if (typeof sincronizarFavoritosAlIngresar === 'function') {
            sincronizarFavoritosAlIngresar();
        }

        alert('¡Tu cuenta fue creada correctamente! Bienvenido.');

    } catch (err) {
        console.error('Error de registro:', err);
        alert(err.message || 'No se pudo completar el registro.');
    }

}

function aplicarInterfazUsuario() {
    if (!usuarioActivo) return;
    
    const btn = document.getElementById('user-status');
    if (btn) btn.textContent = `👤 Mi Perfil (${usuarioActivo.email.split('@')[0]})`;
    
    // CONTROL DE SEGURIDAD REAL: Evaluamos el rol devuelto por Supabase
    const navVender = document.getElementById('nav-vender');
    if (navVender) {
        if (usuarioActivo.rol === "admin") {
            navVender.classList.remove('hidden'); // Muestra la pestaña solo si su rol es admin
        } else {
            navVender.classList.add('hidden');    // Lo oculta para clientes generales
        }
    }
    
    cargarDatosPerfilEnFormulario();
    activarEdicionPerfil(false);
}

function cargarDatosPerfilEnFormulario() {
    if (!usuarioActivo) return;
    const nombrePerfil = (usuarioActivo.nombre || '').trim();
    const iniciales = nombrePerfil
        .split(/\s+/)
        .slice(0, 2)
        .map(parte => parte.charAt(0).toUpperCase())
        .join('');

    document.getElementById('perf-nombre-display').textContent =
        nombrePerfil || 'Mi cuenta';

    document.getElementById('perf-avatar').textContent =
        iniciales || 'Z';
    const emailContenedor = document.getElementById('perf-email-display');

    if (emailContenedor) {
        emailContenedor.textContent = usuarioActivo.email || 'No especificado';
    }

    if (document.getElementById('perf-nombre'))
        document.getElementById('perf-nombre').value = usuarioActivo.nombre || "";

    const campoTelefono = document.getElementById('perf-telefono');
    const selectorPais = document.getElementById('perf-pais');

    if (campoTelefono && selectorPais) {
        const guardado = (usuarioActivo.telefono || '').trim();
        let numero = guardado.replace(/\D/g, '');

        if (numero.startsWith('00')) {
            numero = numero.slice(2);
        }

        selectorPais.value = 'AR';

        // Si el teléfono tiene característica internacional,
        // buscamos el país correspondiente.
        if (guardado.startsWith('+') || guardado.startsWith('00')) {
            const pais = Object.keys(prefijosPerfil)
                .sort((a, b) => prefijosPerfil[b].length - prefijosPerfil[a].length)
                .find(p => numero.startsWith(prefijosPerfil[p]));

            if (pais) {
                selectorPais.value = pais;
                numero = numero.slice(prefijosPerfil[pais].length);

                if (pais === 'AR' && numero.length === 11 && numero.startsWith('9')) {
                    numero = numero.slice(1);
                }
            }
        }

    campoTelefono.value = numero;
    actualizarBanderaPerfil();
}

    // Dirección de envío
    document.getElementById('perf-calle').value =
        usuarioActivo.calle || usuarioActivo.direccion || '';

    document.getElementById('perf-numero').value =
        usuarioActivo.numero || '';

    document.getElementById('perf-piso-depto').value =
        usuarioActivo.piso_departamento || '';

    document.getElementById('perf-localidad').value =
        usuarioActivo.localidad || '';

    document.getElementById('perf-provincia').value =
        usuarioActivo.provincia || '';

    document.getElementById('perf-cp').value =
        usuarioActivo.cp || '';
}
const prefijosPerfil = {
    AR: '54',
    UY: '598',
    CL: '56',
    BR: '55',
    PY: '595',
    BO: '591',
    PE: '51',
    CO: '57',
    MX: '52',
    ES: '34',
    US: '1'
};

function prepararTelefonoPerfil() {
    const pais = document.getElementById('perf-pais').value;
    const prefijo = prefijosPerfil[pais];
    let numero = document.getElementById('perf-telefono')
        .value.replace(/\D/g, '');

    if (!numero) return '';

    // Quitar la característica si ya fue ingresada
    if (numero.startsWith('00' + prefijo)) {
        numero = numero.slice(2 + prefijo.length);
    } else if (numero.startsWith(prefijo) &&
               numero.length > 10) {
        numero = numero.slice(prefijo.length);
    }

    if (pais === 'AR') {
        // Quitar el 9 internacional si ya está incluido
        if (numero.length === 11 && numero.startsWith('9')) {
            numero = numero.slice(1);
        }

        if (numero.length !== 10) {
            throw new Error(
                'Ingresá el código de área y el celular argentino, sin 0 ni 15.'
            );
        }

        return '+549' + numero;
    }

    if (numero.length < 6 || prefijo.length + numero.length > 15) {
        throw new Error('Revisá el número de teléfono ingresado.');
    }

    return '+' + prefijo + numero;
}
async function guardarDatosPerfil(e) {
    e.preventDefault();

    if (!usuarioActivo) {
        alert("No hay una sesión activa.");
        return;
    }

    try {
        const calle = document.getElementById('perf-calle').value.trim();
        const numero = document.getElementById('perf-numero').value.trim();
        const piso = document.getElementById('perf-piso-depto').value.trim();
        const localidad = document.getElementById('perf-localidad').value.trim();
        const provincia = document.getElementById('perf-provincia').value.trim();
        const cp = document.getElementById('perf-cp').value.trim();
        const cpLimpio = cp.toUpperCase().replace(/\s/g, '');

        const formatoCPValido =
            /^\d{4}$/.test(cpLimpio) ||
            /^[A-Z]\d{4}[A-Z]{3}$/.test(cpLimpio);

        if (!formatoCPValido) {
            alert('Ingresá un código postal válido. Ejemplo: 1642 o B1642ABC.');
            document.getElementById('perf-cp').focus();
            return;
        }
        // Conservamos una dirección completa para el checkout actual.
        const direccionCompleta = [
            [calle, numero].filter(Boolean).join(' '),
            piso,
            localidad,
            provincia
        ].filter(Boolean).join(', ');

        const datos = {
            nombre: document.getElementById('perf-nombre').value.trim(),
            telefono: prepararTelefonoPerfil(),
            calle: calle,
            numero: numero,
            piso_departamento: piso,
            localidad: localidad,
            provincia: provincia,
            direccion: direccionCompleta,
            cp: cpLimpio
        };

        const { error } = await window.supabase
            .from('usuarios')
            .update(datos)
            .eq('email', usuarioActivo.email);

        if (error) throw error;

        Object.assign(usuarioActivo, datos);

        localStorage.setItem(
            'zen_sesion',
            JSON.stringify(usuarioActivo)
        );

        alert("¡Perfil guardado con éxito!");
        cargarDatosPerfilEnFormulario();
        activarEdicionPerfil(false);

    } catch (err) {
        alert("No se pudo guardar el perfil: " + err.message);
    }
}


function activarEdicionPerfil(editar) {
    const campos = [
        'perf-nombre',
        'perf-telefono',
        'perf-calle',
        'perf-numero',
        'perf-piso-depto',
        'perf-localidad',
        'perf-provincia',
        'perf-cp'
    ];
    campos.forEach(id => {
        const campo = document.getElementById(id);
        if (campo) campo.disabled = !editar;
    });

    // También habilitamos o bloqueamos el selector de país.
    const selectorPais = document.getElementById('perf-pais');
    const botonPais = document.getElementById('pais-actual');

    if (selectorPais) selectorPais.disabled = !editar;
    if (botonPais) botonPais.disabled = !editar;

    document.getElementById('btn-editar-perfil').hidden = editar;
    document.getElementById('btn-guardar-perfil').hidden = !editar;
    document.getElementById('btn-cancelar-perfil').hidden = !editar;
}

function cancelarEdicionPerfil() {
    cargarDatosPerfilEnFormulario();
    activarEdicionPerfil(false);
}

document.getElementById('btn-editar-perfil')
    ?.addEventListener('click', () => activarEdicionPerfil(true));

document.getElementById('btn-cancelar-perfil')
    ?.addEventListener('click', cancelarEdicionPerfil);
//AGREGAR BANDERA PERFIL
function actualizarBanderaPerfil() {
    const selector = document.getElementById('perf-pais');
    if (!selector) return;

    const pais = selector.value.toLowerCase();
    const opcion = selector.options[selector.selectedIndex];

    document.getElementById('bandera-actual').src =
        `https://flagcdn.com/w40/${pais}.png`;

    document.getElementById('codigo-actual').textContent =
        opcion.textContent.split(' ').pop();
}

function iniciarBanderasPerfil() {
    const selector = document.getElementById('perf-pais');
    const boton = document.getElementById('pais-actual');
    const lista = document.getElementById('lista-paises');

    if (!selector || !boton || !lista) return;

    for (const opcion of selector.options) {
        const item = document.createElement('button');
        item.type = 'button';

        const bandera = document.createElement('img');
        bandera.src = `https://flagcdn.com/w40/${opcion.value.toLowerCase()}.png`;
        bandera.alt = '';

        item.append(bandera, document.createTextNode(opcion.textContent));

        item.addEventListener('click', () => {
            selector.value = opcion.value;
            actualizarBanderaPerfil();
            lista.hidden = true;
            boton.setAttribute('aria-expanded', 'false');
            boton.focus();
        });

        lista.appendChild(item);
    }

    boton.addEventListener('click', () => {
        lista.hidden = !lista.hidden;
        boton.setAttribute('aria-expanded', String(!lista.hidden));
    });

    document.addEventListener('click', e => {
        if (!e.target.closest('.pais-selector')) {
            lista.hidden = true;
            boton.setAttribute('aria-expanded', 'false');
        }
    });

    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !lista.hidden) {
            lista.hidden = true;
            boton.setAttribute('aria-expanded', 'false');
            boton.focus();
        }
    });

    actualizarBanderaPerfil();
}

document.addEventListener('DOMContentLoaded', iniciarBanderasPerfil);
// ==========================================================
// ✉️ ENVIADOR DE CORREO DE RECUPERACIÓN ADAPTADO PARA VERCEL
// Variables globales de seguridad temporales en memoria
window.seguridadOTP_Generado = null;
window.usuarioOTP_IdActual = null;

// 1. FUNCIÓN MAESTRA: Verifica el usuario y despacha el correo seguro desde tu Gmail

async function manejarRecuperarContrasena() {
    const correo = document.getElementById('auth-email')
        .value.trim().toLowerCase();

    if (!correo) {
        alert("Ingresá tu correo electrónico.");
        return;
    }

    try {
        const respuesta = await fetch("/api/recuperar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: correo })
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(resultado.error);
        }

        const { error } = await window.supabase.auth.resetPasswordForEmail(
            correo,
            {
                redirectTo: window.location.origin + "/?recuperar=1"
            }
        );

        if (error) throw error;

        alert("¡Solicitud enviada! Revisá tu correo.");

    } catch (error) {
        console.error(error);
        alert("No se pudo enviar el correo: " + error.message);
    }
}

// 2. FUNCIÓN DE FILTRO: Valida si el código que escribió el cliente es el correcto
function procesarValidacionOTP(e) {
    e.preventDefault();
    const codigoIngresado = document.getElementById('otp-input').value.trim();

    if (codigoIngresado === window.seguridadOTP_Generado) {
        console.log("🔓 Validación exitosa. Identidad confirmada.");
        
        // Cerramos la casilla del código y recién ahora abrimos el formulario de contraseña
        document.getElementById('modal-verificar-otp').classList.remove('open');
        document.getElementById('modal-restablecer-password').classList.add('open');
    } else {
        alert("❌ Código incorrecto. Verifica el mensaje enviado a tu mail e intenta de nuevo.");
    }
}

// 3. FUNCIÓN DE IMPACTO: Guarda la nueva contraseña en tu tabla de Supabase
async function procesarNuevaPassword(e) {
    e.preventDefault();
    const nuevaPassword = document.getElementById('new-password-input').value;
    
    if (nuevaPassword.trim().length < 6) {
        alert("La contraseña debe tener al menos 6 caracteres por seguridad.");
        return;
    }

    try {
        // Impactamos la contraseña en tu tabla real usando el ID validado por el OTP
        const { error } = await window.supabase
            .from('usuarios')
            .update({ password: nuevaPassword })
            .eq('id', window.usuarioOTP_IdActual);

        if (error) throw error;

        alert("🔒 ¡Contraseña actualizada con éxito! Ya puedes iniciar sesión con tus datos nuevos.");
        
        // Limpiamos los tokens de la memoria por seguridad
        window.seguridadOTP_Generado = null;
        window.usuarioOTP_IdActual = null;
        
        document.getElementById('modal-restablecer-password').classList.remove('open');
        if (typeof mostrarSeccion === 'function') mostrarSeccion('inicio');
        
    } catch (err) {
        alert("Error al guardar en la base de datos: " + err.message);
    }
}

// ==========================================================================
// 🚀 MOTOR REAL DE ENVÍO DE CORREOS OTP VÍA RESEND (CÓDIGO DE AYER)
// ==========================================================================
async function enviarCorreoGmailOTP(destinatario, codigo) {
    try {
        console.log(`✈️ Conectando con Resend para enviar el código a ${destinatario}...`);

        // 🔥 PEGÁ ACÁ TU CLAVE DE RESEND (La que empieza con re_ que guardamos ayer)
        const RESEND_API_KEY = "re_BGSgE4GZ_APikkbhMWJ2y5kr5vobohpj2"; 

        // Llamamos directamente a la API oficial de Resend desde tu código
        const respuesta = await fetch("https://vercel.app", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${RESEND_API_KEY}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                from: "Zen & Zen <onboarding@resend.dev>", // Usamos el remitente gratuito de Resend
                to: destinatario,
                subject: "🔒 Código de verificación de Seguridad - Zen & Zen",
                html: `
                    <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 20px; border: 1px solid #cbd5e1; border-radius: 8px;">
                        <h2 style="color: #0b0617; text-align: center;">Verificación de Identidad</h2>
                        <p>Hola,</p>
                        <p>Recibimos una solicitud para restablecer la contraseña de tu cuenta en la tienda <strong>Zen & Zen</strong>.</p>
                        <p>Tu código de seguridad temporal de 6 dígitos es:</p>
                        <div style="background-color: #f1f5f9; padding: 15px; text-align: center; font-size: 1.8rem; font-weight: bold; letter-spacing: 4px; color: #00ced1; border-radius: 4px; margin: 20px 0;">
                            ${codigo}
                        </div>
                        <p>Ingresa este número en la pantalla de la tienda para poder escribir tu nueva contraseña de coleccionista.</p>
                        <p style="font-size: 0.8rem; color: #64748b; margin-top: 30px;">Si tú no solicitaste este cambio, puedes ignorar este mensaje de forma segura.</p>
                    </div>
                `
            })
        });

        if (respuesta.ok) {
            console.log("✅ Correo enviado con éxito a través del motor de Resend.");
            return true;
        } else {
            const errorDatos = await respuesta.json();
            throw new Error(errorDatos.message || "Error desconocido del servidor de Resend.");
        }

    } catch (error) {
        console.error("❌ Error crítico en el motor de Resend:", error);
        alert("No se pudo despachar el correo: " + error.message);
        return false;
    }
}





async function logout() {
    // Cerrar sesión en Supabase Auth
    const { error } = await window.supabase.auth.signOut();

    if (error) {
        console.error("Error cerrando sesión:", error);
    }

    usuarioActivo = null;

    localStorage.removeItem('zen_sesion');

    // Vaciar carrito
    carrito = [];
    localStorage.removeItem('zen_carrito');

    // Limpiar correo y contraseña del formulario
    const email = document.getElementById('auth-email');
    const password = document.getElementById('auth-pass');

    if (email) email.value = '';
    if (password) password.value = '';

    alert("Sesión cerrada correctamente.");
    mostrarSeccion('inicio');
}

// ==========================================
// 4. DETALLES, CARRITO Y PASARELA WHATSAPP
// ==========================================
// 4. DETALLES, CARRITO Y PASARELA WHATSAPP
function abrirDetalleProducto(id) {
    if (document.getElementById('view-favoritos')) {
        document.getElementById('view-favoritos').classList.add('hidden');
    }
    const p = productos.find(item => item.id === id);
    if (!p) return;

    // SEPARACIÓN DINÁMICA: Rompemos el texto de las imágenes por sus comas
    let fotosDisponibles = [];
    if (p.imagen) {
        fotosDisponibles = p.imagen.includes(',') ? p.imagen.split(',') : [p.imagen];
    }
    
    // Respaldo por si abrís un artículo viejo de tu base de datos anterior
    if (p.imagen_2 && !fotosDisponibles.includes(p.imagen_2)) fotosDisponibles.push(p.imagen_2);
    if (p.imagen_3 && !fotosDisponibles.includes(p.imagen_3)) fotosDisponibles.push(p.imagen_3);

    // 1. Inyectar la información en los elementos correspondientes
    document.getElementById('detail-img').src = fotosDisponibles[0] || ""; // La primera siempre es la principal
    document.getElementById('detail-title').textContent = p.titulo;
    document.getElementById('detail-category').textContent = p.subcategoria;
    document.getElementById('detail-condition').textContent = p.condicion;
    document.getElementById('detail-escala').textContent = `Escala ${p.escala || '1:64'}`;
    const precioDetalle = document.getElementById('detail-price');


if (tieneDescuento(p)) {
    precioDetalle.innerHTML = `
        <div class="detail-discount-label">
            <span class="detail-discount-badge">
                <i class="fas fa-tag"></i> -${Number(p.descuento)}% OFF
            </span>
        </div>

        <span class="detail-original-price">
            $${Number(p.precio).toLocaleString('es-AR')}
        </span>

        <span class="detail-final-price">
            $${obtenerPrecioConDescuento(p).toLocaleString('es-AR')}
        </span>
    `;
} else {
    precioDetalle.textContent = `$${Number(p.precio).toLocaleString('es-AR')}`;
}

   document.getElementById('detail-desc').innerText = p.descripcion || "Sin descripción adicional.";
    
    const stockSpan = document.getElementById('detail-stock');
    if (stockSpan) {
        stockSpan.textContent = parseInt(p.stock) === 0 ? "Pieza Reservada (Alguien la está gestionando)" : "¡Pieza única disponible!";
        stockSpan.style.color = parseInt(p.stock) === 0 ? "#ff9900" : "#00f0ff";
    }

    // 2. Renderizar la galería de miniaturas interactiva (INFINITAS FOTOS)
    const thumbContainer = document.getElementById('detail-thumbnails');
    if (thumbContainer) {
        thumbContainer.innerHTML = '';

        if (fotosDisponibles.length > 1) {
            fotosDisponibles.forEach((fotoUrl) => {
                if (fotoUrl.trim() !== "") {
                    const imgThumb = document.createElement('img');
                    imgThumb.src = fotoUrl.trim();
                    imgThumb.classList.add('thumb-item');
                    imgThumb.onclick = () => {
                        document.getElementById('detail-img').src = fotoUrl.trim();
                    };
                    thumbContainer.appendChild(imgThumb);
                }
            });
        }
    }
    // ==========================================================
    // CONTROL DE FAVORITOS ENLAZADO POR EMAIL A SUPABASE
    // ==========================================================
    const btnFav = document.getElementById('btn-detail-fav');
    if (btnFav) {
        if (!usuarioActivo) {
            btnFav.classList.remove('activo');
        } else {
            let listaFavs = usuarioActivo.favoritos || [];
            if (typeof listaFavs === 'string') {
                listaFavs = listaFavs ? listaFavs.split(',') : [];
            }
            if (listaFavs.includes(p.id) || listaFavs.includes(p.id.toString())) {
                btnFav.classList.add('activo');
            } else {
                btnFav.classList.remove('activo');
            }
        }

        btnFav.onclick = async () => {
            if (!usuarioActivo || !usuarioActivo.email) {
                alert("Debes iniciar sesión para guardar productos en tus favoritos 🔒");
                btnFav.classList.remove('activo');
                return;
            }

            let listaFavs = usuarioActivo.favoritos || [];
            if (typeof listaFavs === 'string') {
                listaFavs = listaFavs ? listaFavs.split(',') : [];
            }

            const seVuelveActivo = btnFav.classList.toggle('activo');
            const idProductoString = p.id.toString();

            if (seVuelveActivo) {
                if (!listaFavs.includes(idProductoString)) listaFavs.push(idProductoString);
            } else {
                listaFavs = listaFavs.filter(idFav => idFav !== idProductoString);
            }

            try {
                const { error } = await supabase
                    .from('usuarios') 
                    .update({ favoritos: listaFavs }) 
                    .eq('email', usuarioActivo.email); 

                if (error) throw error;

                usuarioActivo.favoritos = listaFavs;
                localStorage.setItem('zen_sesion', JSON.stringify(usuarioActivo));
                console.log("¡Éxito! Favorito guardado en Supabase para el correo:", usuarioActivo.email);

            } catch (error) {
                btnFav.classList.toggle('activo');
                console.error("Error al guardar en Supabase:", error.message);
                alert("Hubo un problema al guardar tus favoritos in la base de datos.");
            }
        };
    }

    // ==========================================================
    // NUEVO PASO 3 RECUPERADO: MANEJAR EL BOTÓN DE COMPRA
    // ==========================================================
    const btnCompra = document.getElementById('btn-detail-add');
    if (btnCompra) {
        if (parseInt(p.stock) <= 0) {
            btnCompra.textContent = "Artículo Reservado 🚫"; 
            btnCompra.disabled = true; 
            btnCompra.style.background = "#555";
        } else {
            btnCompra.textContent = "Añadir al carrito"; 
            btnCompra.disabled = false; 
            btnCompra.style.background = "var(--color-violeta)";
            
            btnCompra.onclick = () => agregarAlCarrito(p.id); 
        }
    }

    // ==========================================================
    // NUEVA INYECCIÓN: RENDERIZAR VIDEO DE FORMA SEGURA
    // ==========================================================
    renderizarVideoProducto(p); // Le pasamos 'p' que contiene toda la info de Supabase

    // 4. CAMBIO CLAVE: Cambiar de vista por completo como lo hace el carrito
    mostrarSeccion('detalle');
}



// Ya no necesitas abrir modales flotantes, esta función puede quedar vacía o borrarse
function cerrarModalDetail() { 
    mostrarSeccion('tienda'); 
}

function cerrarModalDetail() { document.getElementById('modal-detail').classList.remove('open'); }
function toggleCarrito() { mostrarSeccion('carrito'); }

function agregarAlCarrito(id) {
    const p = productos.find(item => item.id === id);
    if (!p) return;
    
    // Verificamos si ya está sumado a la orden
    if (carrito.some(item => item.id === id || item.id === id.toString())) { 
        alert("Esta pieza única ya está en tu orden de compra."); 
        return; 
    }
    
    // Guardamos el objeto completo del producto en el carrito
    carrito.push(p);
    
    // GUARDADO PERSISTENTE: Resguardamos el carrito en el navegador para que no se borre al recargar
    localStorage.setItem('zen_carrito', JSON.stringify(carrito));
    
    // Ejecutamos la actualización visual del carrito
    if (typeof actualizarCarritoUI === 'function') {
        actualizarCarritoUI();
    } else if (typeof actualizarCarritoVisual === 'function') {
        actualizarCarritoVisual();
    }
    
    calcularTotalPedido();

    // 🎯 CORRECCIÓN DIRECTA: Usamos 'p' que ya contiene toda la información del artículo
    if (p && typeof mostrarToastAviso === 'function') {
        // Lanzamos la notificación pasando el nombre de tu Funko o rareza
        mostrarToastAviso(p.titulo);
    }
}



// Asegurate de dejar la función de cierre vacía para que si se llama desde otra parte no rompa nada:
function cerrarModalDetail() { 
    // Queda vacía por seguridad para evitar errores de elementos nulos
}


// ==========================================================
// CONTROL INTERACTIVO DEL CARRITO DE COMPRAS
// ==========================================================

// ==========================================================
// SINCRONIZAR CARRITO CON LOS PRODUCTOS ACTUALES DE SUPABASE
// ==========================================================

async function sincronizarCarritoConNube() {
    if (!carrito.length) return { ok: true, cambios: false, eliminados: [] };

    try {
        const ids = carrito.map(item => item.id);

        const { data, error } = await window.supabase
            .from('productos')
            .select('*')
            .in('id', ids);

        if (error) throw error;

        const productosActuales = data || [];
        let huboCambios = false;
        let productosNoDisponibles = [];

        const carritoActualizado = carrito.map(itemAnterior => {
            const actual = productosActuales.find(
                p => String(p.id) === String(itemAnterior.id)
            );

            let motivo = "";

            if (!actual) {
                motivo = "eliminado";
            } else if (Number(actual.stock) === 0) {
                motivo = "reservado";
            } else if (Number(actual.stock) === -1) {
                motivo = "agotado";
            } else if (Number(actual.stock) < 0) {
                motivo = "agotado";
            }

            // Si no está disponible, lo conservamos en el carrito
            if (motivo) {
                if (itemAnterior._motivoNoDisponible !== motivo) {
                    huboCambios = true;
                }

                productosNoDisponibles.push(itemAnterior.titulo);

                return {
                    ...itemAnterior,
                    _noDisponible: true,
                    _motivoNoDisponible: motivo
                };
            }

            // Si vuelve a tener stock, recuperamos el producto normalmente
            const precioCambio =
                Number(itemAnterior.precio) !== Number(actual.precio);

            const descuentoCambio =
                Number(itemAnterior.descuento || 0) !== Number(actual.descuento || 0);

            if (
                precioCambio ||
                descuentoCambio ||
                itemAnterior._noDisponible
            ) {
                huboCambios = true;
            }

            const productoActualizado = { ...actual };
            delete productoActualizado._noDisponible;
            delete productoActualizado._motivoNoDisponible;

            return productoActualizado;
        });

        carrito.splice(0, carrito.length, ...carritoActualizado);

        localStorage.setItem('zen_carrito', JSON.stringify(carrito));

        actualizarCarritoUI();

        return {
            ok: true,
            cambios: huboCambios,
            eliminados: productosNoDisponibles
        };

    } catch (error) {
        console.error("Error al sincronizar el carrito:", error);
        return { ok: false, cambios: false, eliminados: [] };
    }
}


function quitarDelCarrito(index) { 
    carrito.splice(index, 1); 
    actualizarCarritoUI(); 
}

//FAVORITOS
function actualizarCarritoUI() {
    document.getElementById('cart-count').textContent = carrito.length;
    const container = document.getElementById('seccion-carrito-items');
    if (!container) return;
    container.innerHTML = '';
    let total = 0;

if (carrito.length === 0) {
    container.innerHTML = '<h3 style="text-align:center; padding:20px; color:#aaa;">Tu carrito de Zen & Zen está vacío</h3>';

    document.getElementById('resumen-total').textContent = '$0';

    localStorage.setItem('zen_carrito', JSON.stringify(carrito));

    calcularTotalPedido();

    return;
}

    // Recorremos el carrito inyectando la nueva estructura profesional, limpia y elástica
    carrito.forEach((item, index) => {
        if (!item._noDisponible) {
    total += obtenerPrecioConDescuento(item);
}

        const noDisponible = item._noDisponible === true;

        const mensajeDisponibilidad =
            item._motivoNoDisponible === 'reservado'
                ? '🔒 Este artículo está reservado y no se encuentra disponible para la compra.'
                : item._motivoNoDisponible === 'agotado'
                    ? '⊘ Este artículo se agotó y ya no está disponible.'
                    : 'Este artículo ya no se encuentra en nuestro catálogo.';

        // ==========================================================
        // CORRECCIÓN MULTI-FOTO: Extraemos solo la primera imagen para el carrito
        // ==========================================================
        let miniaturaPortada = item.imagen;
        if (item.imagen && item.imagen.includes(',')) {
            miniaturaPortada = item.imagen.split(',')[0]; // Tomamos la primera imagen limpia
        }

        container.innerHTML += `
            <div class="cart-custom-item-row">
                <!-- 1. Foto del Artículo (Corregida con la variable dinámica) -->
                <div class="cart-item-media">
                    <img src="${miniaturaPortada}" alt="${item.titulo}">
                </div>
                
                <!-- 2. Información del Artículo (Arreglado el montado de textos) -->
                <div class="cart-item-details">
                    <h4 class="cart-item-main-title">${item.titulo}</h4>
            ${noDisponible ? `
    <div style="
        margin-top:8px;
        padding:10px 12px;
        border:1px solid rgba(220,80,80,.35);
        background:rgba(220,80,80,.08);
        border-radius:8px;
        color:#e58b8b;
        font-size:12px;
        line-height:1.5;
    ">
        <strong>Artículo no disponible</strong><br>
        ${mensajeDisponibilidad}
        <button
            type="button"
            onclick="quitarDelCarrito(${index})"
            style="
                display:block;
                margin-top:9px;
                padding:7px 12px;
                border:1px solid rgba(220,80,80,.5);
                border-radius:6px;
                background:transparent;
                color:#e58b8b;
                cursor:pointer;
                font-size:12px;
            "
        >
            Quitar del carrito
        </button>
    </div>
` : ''}
                    ${tieneDescuento(item) ? `
    <div class="cart-discount-prices">
<span class="cart-discount-badge">
    <i class="fas fa-tag"></i> -${Number(item.descuento)}% OFF
</span>

        <span style="
            display: block;
            color: #999;
            font-size: 13px;
            text-decoration: line-through;
        ">
            $${Number(item.precio).toLocaleString('es-AR')}
        </span>

        <p class="cart-item-main-price">
            $${obtenerPrecioConDescuento(item).toLocaleString('es-AR')}
        </p>
    </div>
` : `
    <p class="cart-item-main-price">
        $${Number(item.precio).toLocaleString('es-AR')}
    </p>
`}
                </div>
                
                <!-- 3. Botón de Eliminar (Mantenemos tu tacho de Basura SVG nativo) -->
                <button type="button" class="cart-item-del-btn" onclick="quitarDelCarrito(${index})" title="Eliminar de la orden">
                    <svg class="icon-trash-vector" viewBox="0 0 24 24">
                        <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>
                    </svg>
                </button>
            </div>`;
    });

    // Formateamos también los subtotales del resumen final con puntos divisores
    document.getElementById('resumen-total').textContent = `$${total.toLocaleString('es-AR')}`;
    
    // Guardamos de forma persistente para que no se borre al recargar en GitHub Pages
    localStorage.setItem('zen_carrito', JSON.stringify(carrito));
    
    // Ejecutamos tu función de cálculos automáticos por Código Postal (CP)
    calcularTotalPedido();
}




// ==========================================================
// CÁLCULO AUTOMÁTICO SEGÚN EL CÓDIGO POSTAL (CP) DEL USUARIO
// ==========================================================
function calcularTotalPedido() {
    // 1. Calcular subtotal de los Funkos
let subtotal = 0;

carrito.forEach(producto => {
    if (producto._noDisponible) return;

    let precioFinal = obtenerPrecioConDescuento(producto);
    subtotal += precioFinal;
});
    const selector = document.getElementById('metodo-entrega-select');
    const infoTexto = document.getElementById('shipping-info-text');
    let costoEnvio = 0;
    let mensajeEnvio = "";

    if (selector && (selector.value === 'envio' || selector.value === 'moto')) {
        // 1. Validamos si el usuario inició sesión y tiene un código postal guardado
        if (!usuarioActivo || !usuarioActivo.cp) {
            if (infoTexto) infoTexto.style.display = "block";
            mensajeEnvio = "⚠️ Completa tu Código Postal en tu Perfil para calcular.";
            costoEnvio = 4500; // Costo base/promedio si no hay CP ingresado
        } else {
            // Convertimos el CP a número entero una sola vez para usarlo en ambos métodos
            const cp = parseInt(usuarioActivo.cp);

            // 2. Evaluamos si eligió ENVÍO (Correo Argentino)
            if (selector.value === 'envio') {
                if (infoTexto) infoTexto.style.display = "block";
                infoTexto.style.color= "grey";
                    mensajeEnvio = 'Podras elegir el envio a domicilio o sucursal una vez enviado el pedido';
            /*    if (cp >= 1000 && cp <= 1499) {
                    costoEnvio = 3200; // Capital Federal (CABA)
                    mensajeEnvio = `📍 Envío Local detectado (CABA - CP: ${cp}).`;
                } else if (cp >= 1600 && cp <= 1999) {
                    costoEnvio = 3900; // GBA / Provincia de Buenos Aires cercana
                    mensajeEnvio = `📍 Envío Regional detectado (Buenos Aires - CP: ${cp}).`;
                } else if ((cp >= 2000 && cp <= 3999) || (cp >= 5000 && cp <= 8999)) {
                    costoEnvio = 5800; // Provincias del Interior
                    mensajeEnvio = `📍 Envío Nacional Interior detectado (CP: ${cp}).`;
                } else if (cp >= 9000 && cp <= 9999) {
                    costoEnvio = 7200; // Patagonia / Zonas Extremas
                    mensajeEnvio = `📍 Envío Nacional Zona Extrema detectado (Patagonia - CP: ${cp}).`;
                } else {
                    costoEnvio = 5000; // Tarifa plana de respaldo
                    mensajeEnvio = `📍 Envío calculated para CP: ${cp}.`;
                }*/
            } 
            // 3. Evaluamos si eligió MOTO
            else if (selector.value === 'moto') {
                if (cp >= 1601 && cp <= 1675) {
                    costoEnvio = 2500; 
                    if (infoTexto) infoTexto.style.display = "none";
                } else {
                    costoEnvio = 5000; 
                    mensajeEnvio = ` ⚠️ No hay motomensajería en tu zona (CP: ${cp}).`;
                    if (infoTexto) infoTexto.style.display = "block"; 
                }
            }
        }
    } else {
        costoEnvio = 0;
        if (infoTexto) infoTexto.style.display = "none";
    }
   
    // 3. Monto final
    let totalFinal = subtotal + costoEnvio;

    // 4. Inyectar textos en el HTML con el formato regional de puntos (.toLocaleString)
    if (infoTexto) infoTexto.textContent = mensajeEnvio;
    
    if (document.getElementById('cart-subtotal')) {
        document.getElementById('cart-subtotal').textContent = `$${subtotal.toLocaleString('es-AR')}`;
    }
    
    if (document.getElementById('cart-shipping-cost')) {
        document.getElementById('cart-shipping-cost').textContent = costoEnvio === 0 ? "Gratis" : `$${costoEnvio.toLocaleString('es-AR')}`;
    }
    
    if (document.getElementById('cart-total-final')) {
        document.getElementById('cart-total-final').textContent = `$${totalFinal.toLocaleString('es-AR')}`;
    }
}

async function finalizarOrden() {
    if (!usuarioActivo) { alert("Iniciá sesión para continuar."); abrirModalAuth(); return; }
    if (carrito.length === 0) { alert("Tu carrito está vacío."); return; }

    // VERIFICACIÓN DE PRECIOS, DESCUENTOS Y STOCK ANTES DE COMPRAR
    const verificacion = await sincronizarCarritoConNube();

    if (!verificacion.ok) {
        alert("No pudimos verificar los productos con el servidor. Por seguridad, no podemos continuar con la compra. Intentá nuevamente.");
        return;
    }

    if (verificacion.cambios) {
        let mensaje = "Encontramos cambios en tu carrito y lo actualizamos.";

        if (verificacion.eliminados && verificacion.eliminados.length > 0) {
            mensaje += "\n\nProductos que ya no están disponibles:\n- " +
                verificacion.eliminados.join("\n- ");
        }

        mensaje += "\n\nRevisá nuevamente los precios y el total antes de confirmar tu compra.";
        alert(mensaje);
        return;
    }

    if (carrito.length === 0) {
        alert("Tu carrito quedó vacío porque los productos ya no están disponibles.");
        return;
    }
// BLOQUEAR COMPRA SI HAY PRODUCTOS NO DISPONIBLES
if (carrito.some(item => item._noDisponible)) {
    alert("Tu carrito tiene artículos reservados o agotados. Quitalos para poder continuar con la compra.");
    return;
}
    const selectorEntrega = document.getElementById('metodo-entrega-select');
    const valorEntrega = selectorEntrega ? selectorEntrega.value : "retiro_estacion";
    
    // Conseguimos el texto exacto del punto de encuentro elegido
    const puntoEncuentroElegido = selectorEntrega ? selectorEntrega.options[selectorEntrega.selectedIndex].text : "Punto a coordinar";

    // ==========================================================
    // VALIDACIÓN DE SEGURIDAD: SOLO SI ELIGE ENVÍO POR CORREO
    // ==========================================================
    if (valorEntrega === 'envio') {
        let camposFaltantes = [];
        
        if (!usuarioActivo.nombre || usuarioActivo.nombre.trim() === "") camposFaltantes.push("Nombre");
        if (!usuarioActivo.direccion || usuarioActivo.direccion.trim() === "") camposFaltantes.push("Dirección de entrega");
        if (!usuarioActivo.cp || usuarioActivo.cp.trim() === "") camposFaltantes.push("Código Postal");
        if (!usuarioActivo.telefono || usuarioActivo.telefono.trim() === "") camposFaltantes.push("Teléfono de contacto");

        if (camposFaltantes.length > 0) {
            alert(`⚠️ Para procesar el envío por Correo Argentino, necesitas completar los siguientes datos en tu perfil:\n\n• ${camposFaltantes.join('\n• ')}`);
            mostrarSeccion('perfil'); 
            return; 
        }
    }

    // ==========================================================
    // PROCESAMIENTO DE LA ORDEN
    // ==========================================================
    const metodoPago = document.getElementById('checkout-metodo-pago')?.value || "A coordinar";
   
    const infoTexto = document.getElementById('shipping-info-text')?.textContent || "";

    // Estructuramos el método de entrega de forma inteligente para el mensaje
    let metodoEntregaFinal = "";
    if (valorEntrega === 'envio') {
        metodoEntregaFinal = `🚚 Correo Argentino (${infoTexto.replace('📍 ', '')})`;
    } else {
        metodoEntregaFinal = `🤝 Punto de Encuentro: ${puntoEncuentroElegido.replace('🏃‍♂️ ', '')} *(A coordinar día y horario por privado)*`;
    }

    const subtotalTexto = document.getElementById('cart-subtotal')?.textContent || "\$0";
    const envioTexto = document.getElementById('cart-shipping-cost')?.textContent || "\$0";
    const totalFinalTexto = document.getElementById('cart-total-final')?.textContent || subtotalTexto;

    // ==========================================================
    // 🚀 INTERCEPTOR PREMIUM: CONFIRMACIÓN ESTÉTICA DE COMPRA
    // ==========================================================
    const modalConfirmar = document.getElementById('modal-confirmar-compra');
    const btnAceptar = document.getElementById('btn-aceptar-pedido');
    const btnCancelar = document.getElementById('btn-cancelar-pedido');

    if (modalConfirmar && btnAceptar && btnCancelar) {
        modalConfirmar.classList.remove('hidden');

        btnCancelar.onclick = () => {
            modalConfirmar.classList.add('hidden');
        };

btnAceptar.onclick = async () => {
    modalConfirmar.classList.add('hidden');

    // ÚLTIMA VERIFICACIÓN ANTES DE REGISTRAR EL PEDIDO
    const verificacionFinal = await sincronizarCarritoConNube();

    if (!verificacionFinal.ok) {
        alert("No pudimos verificar los productos con el servidor. Por seguridad, el pedido no fue enviado. Intentá nuevamente.");
        mostrarSeccion('carrito');
        return;
    }

    if (verificacionFinal.cambios || carrito.length === 0) {
        let mensaje = "Hubo cambios en tu carrito desde que comenzaste la compra.";

        if (verificacionFinal.eliminados && verificacionFinal.eliminados.length > 0) {
            mensaje += "\n\nProductos que ya no están disponibles:\n- " +
                verificacionFinal.eliminados.join("\n- ");
        }

        mensaje += "\n\nRevisá tu carrito y volvé a confirmar el pedido.";
        alert(mensaje);
        mostrarSeccion('carrito');
        return;
    }
// ÚLTIMA VERIFICACIÓN DE DISPONIBILIDAD
if (carrito.some(item => item._noDisponible)) {
    alert("Tu carrito todavía tiene artículos reservados o agotados. Quitalos antes de confirmar el pedido.");
    mostrarSeccion('carrito');
    return;
}
    if (typeof mostrarAlertaZen === 'function') {
       mostrarAlertaZen("¡Estamos procesando tu pedido!", "success");
    }


            let idPedidoGenerado = "S/N";
            let listaProductosSimplificada = [];
            try {
                // 1. Simplificamos el carrito para enviarlo limpio en formato JSON a tu tabla
listaProductosSimplificada = carrito.map(item => ({
    titulo: item.titulo,
    imagen: item.imagen || "",
    cantidad: Number(item.cantidad || item.quantity || 1),
    precio_original: Number(item.precio),
    descuento: tieneDescuento(item) ? Number(item.descuento) : 0,
    precio_final: obtenerPrecioConDescuento(item)
}));
                // Limpiamos los símbolos de moneda para enviar el total como número puro
                const totalNumerico = parseFloat(
                    totalFinalTexto
                        .replace(/[^\d,.-]/g, "")
                        .replace(/\./g, "")
                        .replace(",", ".")
                ) || 0;

                // 2. Preparamos el objeto estructurado para Supabase
                const nuevoPedido = {
                    cliente_email: usuarioActivo.email,
                    productos_comprados: listaProductosSimplificada,
                    total: totalNumerico,
                    estado: 'recibido'
                };

                // 3. RESPALDO AUTOMÁTICO EN LA NUBE: Registramos el pedido en Supabase
                const { data, error: dbError } = await window.supabase
                    .from('pedidos')
                    .insert([nuevoPedido])
                    .select();

                if (dbError) throw dbError;

                // Si Supabase procesó todo bien, extraemos el ID autoincremental de la fila
                if (data && data.length > 0) {
                    idPedidoGenerado = data[0].id;
                }

            } catch (err) {
                console.error("Error al guardar el pedido de respaldo en Supabase:", err.message);
                // No frenamos el flujo de WhatsApp del usuario, permitimos que continúe con ID "S/N"
            }


// 5. ENVÍO DEL PEDIDO POR EMAIL
const pedidoEmail = {
    id: idPedidoGenerado,
    cliente_email: usuarioActivo.email,
    nombre: usuarioActivo.nombre || "",
    telefono: usuarioActivo.telefono || "",
    preferencia_contacto: document.querySelector(
        'input[name="preferencia-contacto"]:checked'
    )?.value || "A coordinar",
    productos: listaProductosSimplificada,
    entrega: metodoEntregaFinal,
    direccion: valorEntrega === 'envio'
        ? usuarioActivo.direccion : "",
    cp: valorEntrega === 'envio'
        ? usuarioActivo.cp : "",
    pago: metodoPago,
    subtotal: subtotalTexto,
    envio: envioTexto,
    total: totalFinalTexto
};

const emailEnviado = await enviarPedidoPorEmail(pedidoEmail);

if (!emailEnviado) {
    console.error("No se pudo enviar el pedido por email.");
    alert("No pudimos enviar el pedido por correo. Tu carrito se conservará. El pedido puede estar registrado; contactanos antes de volver a confirmarlo.");
    return;
}
            // 5. Redirección oficial y limpieza absoluta del Carrito Local
          //  const linkFinal = "https://api.whatsapp.com/send?phone=" + miNumeroReal + "&text=" + encodeURIComponent(mensaje);

            //window.open(linkFinal, '_blank');
            carrito = []; 
            localStorage.removeItem('zen_carrito'); 
            if (typeof actualizarCarritoUI === 'function') actualizarCarritoUI(); 
            
            const cartCount = document.getElementById('cart-count');
            if (cartCount) cartCount.innerText = '0';

            mostrarSeccion('exito-compra');
        };
    }
}
async function enviarPedidoPorEmail(pedido) {
    try {
        const respuesta = await fetch('/api/enviar-pedido', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ pedido })
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(
                resultado.error || 'No se pudo enviar el email'
            );
        }

        console.log('Pedido enviado por email');
        return true;

    } catch (error) {
        console.error('Error al enviar el pedido por email:', error);
        return false;
    }
}
function renderizarVideoProducto(producto) {
    const videoContainer = document.getElementById('detail-video-container');
    const videoContent = document.getElementById('detail-video-content');
    
    // Si no existen los elementos en el HTML, frenamos para evitar errores en la consola
    if (!videoContent || !videoContainer) return;
    
    // Limpiamos cualquier reproductor o botón anterior
    videoContent.innerHTML = "";

    // Si el producto no tiene un video cargado en Supabase, ocultamos toda la sección
    if (!producto || !producto.video_url || producto.video_url.trim() === "") {
        videoContainer.style.setProperty("display", "none", "important");
        return;
    }

    const videoUrl = producto.video_url.trim();

    // FORZAMOS A MOSTRAR EL CONTENEDOR EN LA FICHA DE DETALLES
    videoContainer.style.setProperty("display", "block", "important");

    // Inyectamos el reproductor de video nativo de HTML5 usando concatenación limpia
    videoContent.innerHTML = 
        '<div class="video-native-wrapper" style="width: 100%; border-radius: 8px; overflow: hidden; background: #000; margin-top: 10px; box-shadow: 0 4px 15px rgba(0,0,0,0.5);">' +
            '<video controls style="width: 100%; max-height: 450px; display: block;" playsinline>' +
                '<source src="' + videoUrl + '" type="video/mp4">' +
                '<source src="' + videoUrl + '" type="video/webm">' +
                '<source src="' + videoUrl + '" type="video/ogg">' +
                'Tu navegador no soporta la reproducción de videos nativos.' +
            '</video>' +
        '</div>';
}



// ==========================================
// 5. PANEL DE ADMINISTRADOR
// ==========================================
// FUNCIÓN AUXILIAR: Sube un archivo al storage y devuelve su URL pública (o vacío si no hay archivo)
async function subirFotosAStorage(inputId) {
    const input = document.getElementById(inputId);
    if (!input || !input.files || input.files.length === 0) return []; // Devuelve un array vacío si no hay fotos

    const urlsPromesas = Array.from(input.files).map(async (archivo) => {
        const extension = archivo.name.split('.').pop();
        const nombreArchivo = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}.${extension}`;

        const { data, error } = await window.supabase
            .storage
            .from('imagenes-productos')
            .upload(nombreArchivo, archivo);

        if (error) throw new Error(`Error al subir imagen (${archivo.name}): ${error.message}`);

        const { data: urlData } = window.supabase
            .storage
            .from('imagenes-productos')
            .getPublicUrl(nombreArchivo);

        return urlData.publicUrl;
    });

    // Espera a que todas las imágenes se suban en paralelo
    return Promise.all(urlsPromesas);
}
// FUNCIÓN AUXILIAR UNIFICADA: Sube CUALQUIER archivo (imagen o video) al Storage de Supabase
async function subirArchivoAStorage(archivo) {
    if (!archivo) return "";

    const extension = archivo.name.split('.').pop();
    const nombreArchivo = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}.${extension}`;

    const { data, error } = await window.supabase
        .storage
        .from('imagenes-productos') 
        .upload(nombreArchivo, archivo);

    if (error) throw new Error(`Error al subir archivo (${archivo.name}): ${error.message}`);

    const { data: urlData } = window.supabase
        .storage
        .from('imagenes-productos')
        .getPublicUrl(nombreArchivo);

    return urlData.publicUrl;
}
// FUNCIÓN PRINCIPAL DEL ADMINISTRADOR (COMPLETAMENTE DINÁMICA)
async function agregarProductoAdmin(e) {
    e.preventDefault();
    if (!usuarioActivo || usuarioActivo.rol !== 'admin') {
        alert("Acceso denegado.");
        return;
    }
    if (!window.supabase || typeof window.supabase.from !== 'function') { 
        alert("Base de datos desconectada."); 
        return; 
    }

    try {
        // 1. Procesar y subir todas las imágenes seleccionadas
        const inputImagenes = document.getElementById('prod-images');
        let urlsSubidas = [];
        
        if (inputImagenes && inputImagenes.files && inputImagenes.files.length > 0) {
            const promesasFotos = Array.from(inputImagenes.files).map(foto => subirArchivoAStorage(foto));
            urlsSubidas = await Promise.all(promesasFotos);
        }

        if (urlsSubidas.length === 0) { 
            alert("Por favor, selecciona al menos la foto principal."); 
            return; 
        }

        // UNIFICACIÓN DINÁMICA: Juntamos todas las URLs en un solo texto separado por comas
        const cadenaImagenesDinamica = urlsSubidas.join(',');

        // 2. Procesar y subir el archivo de video
        const inputVideo = document.getElementById('prod-video');
        let urlVideoPublica = null;

        if (inputVideo && inputVideo.files && inputVideo.files.length > 0) {
            urlVideoPublica = await subirArchivoAStorage(inputVideo.files[0]);
        }

        // 3. Armar el objeto final para la base de datos
        const nuevo = {
            titulo: document.getElementById('prod-title').value,
            precio: parseFloat(document.getElementById('prod-price').value),
            categoria: document.getElementById('prod-category').value,
            subcategoria: document.getElementById('prod-subcategory').value,
            escala: document.getElementById('prod-escala').value,
            condicion: document.getElementById('prod-condition').value,
            stock: 1, 
            
            // GUARDADO INTELIGENTE: Guardamos el bloque completo en tu columna de siempre
            imagen: cadenaImagenesDinamica, 
            
            imagen_2: null, // Ya no las necesitamos, las dejamos en null
            imagen_3: null, 
            video_url: urlVideoPublica || null,  
            descripcion: document.getElementById('prod-desc').value
        };

        // 4. Insertar el artículo completo en la tabla 'productos'
        const { error: dbError } = await window.supabase.from('productos').insert([nuevo]);
        if (dbError) throw dbError;

        await traerProductosDesdeNube();
        document.getElementById('product-form').reset();
        mostrarSeccion('inicio');
        alert("¡Rareza publicada con éxito con su galería dinámica y video! 🎉");

    } catch (err) { 
        alert("Supabase rechazó la carga: " + err.message); 
    }
}

//FAVORITOS-------------------

//FAVORITOS-------------------

async function alternarFavorito(elementoBoton, idProducto) {

    if (!usuarioActivo || !usuarioActivo.email) {
        alert("Iniciá sesión para guardar favoritos.");
        return;
    }

    if (!usuarioActivo.favoritos) {
        usuarioActivo.favoritos = [];
    }

    const idString = String(idProducto).trim();
    const yaEsFavorito = usuarioActivo.favoritos.some(
        id => String(id).trim() === idString
    );

    const favoritosAnteriores = [...usuarioActivo.favoritos];

    if (yaEsFavorito) {
        usuarioActivo.favoritos = usuarioActivo.favoritos.filter(
            id => String(id).trim() !== idString
        );
    } else {
        usuarioActivo.favoritos.push(idString);
    }

    elementoBoton.classList.toggle(
        'activo',
        usuarioActivo.favoritos.some(id => String(id).trim() === idString)
    );

    try {
        const { error } = await window.supabase
            .from('usuarios')
            .update({ favoritos: usuarioActivo.favoritos })
            .eq('email', usuarioActivo.email);

        if (error) throw error;

        localStorage.setItem('zen_sesion', JSON.stringify(usuarioActivo));

        console.log("Favoritos guardados correctamente en Supabase.");

        if (
            document.getElementById('view-favoritos') &&
            !document.getElementById('view-favoritos').classList.contains('hidden')
        ) {
            mostrarFavoritos();
        }

    } catch (error) {
        usuarioActivo.favoritos = favoritosAnteriores;

        elementoBoton.classList.toggle(
            'activo',
            favoritosAnteriores.some(id => String(id).trim() === idString)
        );

        console.error("Error guardando favoritos:", error);
        alert("No se pudieron guardar los favoritos. Intentá nuevamente.");
    }
}


// ==========================================================
// DETECTOR AUTOMÁTICO DE INICIO DE SESIÓN PARA FAVORITOS
// ==========================================================
async function sincronizarFavoritosAlIngresar() {
    // 1. Verificamos si hay una sesión activa en tu variable global y si tiene email
    if (usuarioActivo && usuarioActivo.email) {
        try {
            // 2. Vamos directamente a Supabase a buscar la columna 'favoritos' de este correo
            const { data: usuarioBD, error } = await supabase
                .from('usuarios')
                .select('favoritos')
                .eq('email', usuarioActivo.email)
                .single();

            if (error) throw error;

            if (usuarioBD) {
                // 3. Si encontramos los favoritos en la nube, los inyectamos en tu sesión actual
                let favsBD = usuarioBD.favoritos || [];
                
                // Si por alguna razón vino como texto plano, lo convertimos a arreglo
                if (typeof favsBD === 'string') {
                    favsBD = favsBD ? favsBD.split(',') : [];
                }

                // Actualizamos tu variable global con los datos reales de la base de datos
                usuarioActivo.favoritos = favsBD;
                
                // Guardamos la actualización en el almacenamiento de tu navegador
                localStorage.setItem('zen_sesion', JSON.stringify(usuarioActivo));
                console.log("⭐ Favoritos sincronizados desde Supabase con éxito al iniciar sesión.");
            }
        } catch (err) {
            console.error("Error al sincronizar favoritos desde la nube:", err.message);
        }
    }
}

// Ejecutamos la sincronización de inmediato si el usuario ya tenía la sesión abierta al recargar la página


// Interceptamos cuando el usuario hace clic en el botón de 'Entrar' para actualizar sus favoritos un segundo después
const btnAuthSubmit = document.getElementById('btn-auth-submit');
if (btnAuthSubmit) {
    btnAuthSubmit.addEventListener('click', () => {
        // Le damos 1.5 segundos de tiempo a tu función nativa de Login para que guarde los datos en 'usuarioActivo'
        setTimeout(() => {
            sincronizarFavoritosAlIngresar();
        }, 1500);
    });
}
function mostrarFavoritos() {
        // Cierra el menú lateral automáticamente al hacer clic en una categoría
document.querySelector('.nav-menu').classList.remove('active');
    mostrarSeccion('favoritos'); 

    const grid = document.getElementById('favoritos-grid');
    const msgVacio = document.getElementById('fav-vacio');
    const contadorFav = document.getElementById('fav-count');
    const spinnerFav = document.getElementById('fav-cargando'); // 🌟 Capturamos spinner
    
    if (!grid) return;
    grid.innerHTML = ''; 
    
    // 🌟 1. Prendemos el spinner de favoritos antes de evaluar nada
    if (spinnerFav) spinnerFav.style.display = 'flex';
    if (msgVacio) msgVacio.style.display = 'none';

    // Le damos un mini respiro asíncrono simulado de 300ms para que la animación se luzca y limpie
    setTimeout(() => {
        
        // 🌟 2. Apagamos el spinner porque ya procesamos los datos
        if (spinnerFav) spinnerFav.style.display = 'none';

        if (!usuarioActivo || !usuarioActivo.favoritos || usuarioActivo.favoritos.length === 0) {
            if (msgVacio) msgVacio.style.display = 'block';
            if (contadorFav) contadorFav.innerText = '0 artículos';
            return;
        }

        const favoritosUsuario = usuarioActivo.favoritos.map(id => String(id).trim());
        const productosFavoritos = productos.filter(item => favoritosUsuario.includes(String(item.id).trim()));
        
        if (contadorFav) contadorFav.innerText = `${productosFavoritos.length} artículos`;

        if (productosFavoritos.length === 0) {
            if (msgVacio) msgVacio.style.display = 'block';
            return;
        }

                // Dibuja tus tarjetas
productosFavoritos.forEach(item => {
     const imagenPrincipal = String(item.imagen || '').split(',')[0].trim();
    console.log("IMAGEN EN FAVORITOS:", item.imagen);
            grid.innerHTML += `
                <div class="product-card" onclick="verDetalleProducto('${item.id}')">
                   <img src="${imagenPrincipal}" alt="${item.titulo}" onerror="this.src='placeholder.jpg'">
                    <div class="product-info">
                        <h3 class="product-title">${item.titulo}</h3>
                        <p class="product-price">$${Number(item.precio).toLocaleString('es-AR')}</p>
                        
                        <!-- Contenedor inferior exclusivo para el botón de remover -->
                        <div class="product-tags-footer" onclick="event.stopPropagation();">
                            <button class="btn-fav-remove-premium" onclick="eliminarDeFavoritos('${item.id}')" title="Quitar de favoritos">
                                💔 Eliminar
                            </button>
                        </div>
                    </div>
                </div>`;
        });

    }, 300); // 300 milisegundos de delay estético
    actualizarCarritoUI();
}

async function eliminarDeFavoritos(id) {
    console.log("Intentando eliminar ID de favoritos:", id);
    
    if (!usuarioActivo || !usuarioActivo.favoritos) {
        console.error("No hay un usuario activo o la lista no existe.");
        return;
    }
    
    const idString = String(id).trim();

    // 1. Lo quitamos del array local del usuario en el frontend
    usuarioActivo.favoritos = usuarioActivo.favoritos.filter(favId => String(favId).trim() !== idString);
    
    // 2. Guardamos la actualización en el LocalStorage del navegador para mantener la sesión al día
    localStorage.setItem('zen_sesion', JSON.stringify(usuarioActivo));

    // 3. Buscamos el botón de corazón correspondiente en la tienda para apagarlo visualmente también allá
    // Nota: Esto busca un botón que tenga la función alternarFavorito con el ID del producto
    const botonesTienda = document.querySelectorAll(`[onclick*="alternarFavorito"][onclick*="${idString}"]`);
    botonesTienda.forEach(btn => btn.classList.remove('activo'));

    // 4. Sincronizamos en tiempo real con Supabase para actualizar tu columna de favoritos
    if (usuarioActivo.email) {
        try {
            const { error } = await supabase
                .from('usuarios')
                .update({ favoritos: usuarioActivo.favoritos }) // Le mandamos el array nuevo sin el ID eliminado
                .eq('email', usuarioActivo.email);

            if (error) throw error;
            console.log("⭐ Eliminado con éxito de Supabase.");
        } catch (err) {
            console.error("Error al guardar la eliminación en la nube:", err.message);
        }
    }

    // 5. Refrescamos la pantalla de favoritos inmediatamente para que la tarjeta desaparezca de la vista
    mostrarFavoritos();
}
// ==========================================================      caja.style.setProperty('background-color', 'rgba(11, 14, 20, 0.85)', 'important');
document.addEventListener("DOMContentLoaded", () => {
    const themeBtn = document.getElementById("theme-toggle-btn");
    if (!themeBtn) return;

    // Función auxiliar para las cajas de despacho de la tienda
    const ajustarCajaDespachoDinamica = (isLight) => {
        const cajasNegras = document.querySelectorAll('[style*="background: rgba(11, 14, 20"], [style*="background-color: rgba(11, 14, 20"]');
        cajasNegras.forEach(caja => {
            if (caja.closest('#view-carrito')) return; // El nuevo carrito se maneja nativamente por CSS

            if (isLight) {
                caja.style.setProperty('background', '#f1f5f9', 'important');
                caja.style.setProperty('background-color', '#f1f5f9', 'important');
                caja.style.setProperty('color', '#1e293b', 'important');
                caja.style.setProperty('border', '1px solid #cbd5e1', 'important');
            } else {
                caja.style.setProperty('background', 'rgba(11, 14, 20, 0.85)', 'important');
                caja.style.setProperty('color', '#ffffff', 'important');
                caja.style.setProperty('border', 'none', 'important');
            }
        });
    };

// 🌙 MODO OSCURO POR DEFECTO
const modoGuardado = localStorage.getItem("zen_theme");

if (modoGuardado === null) {
    localStorage.setItem("zen_theme", "dark");
}

const esClaro = localStorage.getItem("zen_theme") === "light";

document.body.classList.toggle("light-mode", esClaro);
setTimeout(() => ajustarCajaDespachoDinamica(esClaro), 100);

   themeBtn.addEventListener("click", () => {
    const esModoClaro = document.body.classList.toggle("light-mode");
    const carritoSeccion = document.getElementById('view-carrito');
    
    if (esModoClaro) {
        localStorage.setItem("zen_theme", "light");
        ajustarCajaDespachoDinamica(true);
        console.log("☀️ Modo Claro Activado en la tienda");
        
        // 🎯 Activamos el entorno aislado exclusivo para el carrito
        if (carritoSeccion) {
            carritoSeccion.classList.add("modo-claro-carrito");
        }
    } else {
        localStorage.setItem("zen_theme", "dark");
        ajustarCajaDespachoDinamica(false);
        console.log("🌙 Modo Oscuro Activado");
        
        // 🌙 Volvemos al modo oscuro original quitando la clase
        if (carritoSeccion) {
            carritoSeccion.classList.remove("modo-claro-carrito");
        }
    }
});

    // Parche por si se redibuja la sección al interactuar con el ícono
    const btnCarrito = document.querySelector('.cart-icon') || document.getElementById('user-status');
    if (btnCarrito) {
        btnCarrito.addEventListener('click', () => {
            setTimeout(() => {
                const actualmenteClaro = document.body.classList.contains("light-mode");
                ajustarCajaDespachoDinamica(actualmenteClaro);
            }, 150);
        });
    }
});
function toggleProfileMenu(event) {
    event.stopPropagation();

    const menu = document.querySelector('.profile-dropdown');
    menu.classList.toggle('active');
}

document.addEventListener('click', function(event) {
    const profile = document.querySelector('.profile-desktop');

    if (profile && !profile.contains(event.target)) {
        profile.querySelector('.profile-dropdown').classList.remove('active');
    }
});

// Busca el botón en tu HTML y haz que navegue de forma nativa a tu nueva sección
function mostrarInfo(){
document.querySelector('.nav-menu').classList.remove('active');
        
        // Llamas a tu función del sistema (usa el nombre exacto de tu función, ej: cambiarSeccion o mostrarVista)
    mostrarSeccion('nosotros'); 


}// ==========================================================
// 🔔 SISTEMA DE NOTIFICACIONES PREMIUM (TOASTS) - ZEN & ZEN
// ==========================================================
function mostrarAlertaZen(mensaje, tipo = 'info') {
    // 1. Buscamos o creamos el contenedor maestro en la pantalla
    let contenedor = document.getElementById('zen-toast-container');
    if (!contenedor) {
        contenedor = document.createElement('div');
        contenedor.id = 'zen-toast-container';
        document.body.appendChild(contenedor);
    }

    // 2. Creamos la tarjeta de la notificación
    const toast = document.createElement('div');
    toast.className = `zen-toast-card zen-toast-${tipo}`;
    
    // Elegimos el emoji según el tipo de mensaje
    let emoji = '🔔';
    if (tipo === 'success' || mensaje.toLowerCase().includes('guardado') || mensaje.toLowerCase().includes('éxito')) emoji = '❤️';
    if (tipo === 'error' || mensaje.toLowerCase().includes('error') || mensaje.toLowerCase().includes('iniciá')) emoji = '⚠️';

    toast.innerHTML = `
        <span class="zen-toast-icon">${emoji}</span>
        <p class="zen-toast-text">${mensaje}</p>
    `;

    // 3. Lo metemos en la pantalla
    contenedor.appendChild(toast);

    // 4. Animación de salida y borrado automático a los 3.5 segundos
    setTimeout(() => {
        toast.classList.add('zen-toast-fadeout');
        setTimeout(() => toast.remove(), 400);
    }, 3500);
}
// ==========================================
// NOTIFICACIÓN FLOTANTE (TOAST) DE ÉXITO
// ==========================================
function mostrarToastAviso(tituloProducto) {
    // 1. Buscamos si ya existe un contenedor de toasts, si no, lo creamos
    let contenedorToast = document.getElementById('toast-container');
    if (!contenedorToast) {
        contenedorToast = document.createElement('div');
        contenedorToast.id = 'toast-container';
        document.body.appendChild(contenedorToast);
    }

    // 2. Creamos la estructura de la notificación individual
    const toast = document.createElement('div');
    toast.className = 'toast-notification success';

    // Inyectamos un diseño limpio con un icono de check sólido
    toast.innerHTML = 
        '<div class="toast-icon">✓</div>' +
        '<div class="toast-body">' +
            '<strong>¡Agregado al carrito!</strong>' +
            '<p>' + tituloProducto + '</p>' +
        '</div>';

    // 3. Añadimos el nuevo toast al contenedor flotante
    contenedorToast.appendChild(toast);

    // 4. Animación de salida y remoción automática a los 3 segundos
    setTimeout(() => {
        toast.classList.add('toast-fade-out');
        // Esperamos a que termine la animación CSS para borrar el elemento del DOM
        toast.addEventListener('animationend', () => {
            toast.remove();
        });
    }, 3000);
}

// 💥 TRUCO MAESTRO: Sobreescribimos el alert viejo del navegador
// Esto hace que todo tu código viejo pase a verse hermoso al instante sin cambiar nada más
window.alert = function(mensaje) {
    mostrarAlertaZen(mensaje, 'info');
};
// ==========================================================
// HISTORIAL DE PEDIDOS DINÁMICO DESDE SUPABASE
// ==========================================================

async function traerHistorialPedidos() {
    if (!usuarioActivo || !usuarioActivo.email) {
        alert("Debes iniciar sesión para ver tu historial de pedidos 🔒");
        mostrarSeccion('inicio');
        return;
    }

    const container = document.getElementById('contenedor-historial-pedidos');
    const spinner = document.getElementById('pedidos-cargando');
    if (!container) return;

    container.innerHTML = "";
    if (spinner) spinner.style.display = "block";

    const etapas = [
        { id: 'recibido', titulo: 'Pedido recibido', descripcion: 'Recibimos tu pedido correctamente.', icono: '📥' },
        { id: 'esperando_pago', titulo: 'Esperando pago', descripcion: 'Estamos esperando la confirmación de tu pago.', icono: '💳' },
        { id: 'pagado', titulo: 'Pago confirmado', descripcion: '¡Tu pago fue confirmado!', icono: '✓' },
        { id: 'preparando', titulo: 'Preparando tu pedido', descripcion: 'Estamos preparando tus productos.', icono: '📦' },
        { id: 'enviado', titulo: 'Pedido enviado', descripcion: '¡Tu pedido está en camino!', icono: '🚚' },
        { id: 'entregado', titulo: 'Pedido entregado', descripcion: '¡Esperamos que disfrutes tu compra!', icono: '🎉' }
    ];

    try {
        const { data: listaPedidos, error } = await window.supabase
            .from('pedidos')
            .select('*')
            .eq('cliente_email', usuarioActivo.email)
            .order('created_at', { ascending: false });

        if (error) throw error;

        if (spinner) spinner.style.display = "none";

        if (!listaPedidos || listaPedidos.length === 0) {
            container.innerHTML = '<p style="text-align:center; color:#aaa; padding:30px;">Aún no has realizado ningún pedido en la tienda.</p>';
            return;
        }
// Buscamos imágenes del catálogo para recuperar pedidos anteriores
const { data: catalogoImagenes } = await window.supabase
    .from('productos')
    .select('titulo, imagen, imagen_2, imagen_3');

const normalizarTitulo = texto =>
    String(texto || '').trim().toLowerCase();

const mapaImagenes = new Map();

(catalogoImagenes || []).forEach(producto => {
    mapaImagenes.set(
        normalizarTitulo(producto.titulo),
        producto.imagen || producto.imagen_2 || producto.imagen_3 || ""
    );
});
        listaPedidos.forEach((pedido, indicePedido) => {
    const numeroPedidoCliente = listaPedidos.length - indicePedido;
            const fecha = new Date(pedido.created_at).toLocaleDateString('es-AR', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });

            const productos = Array.isArray(pedido.productos_comprados)
                ? pedido.productos_comprados
                : JSON.parse(pedido.productos_comprados || "[]");

const listaNombresHtml = productos.map(p => {

    const imagenOriginal = p.imagen ||
        mapaImagenes.get(normalizarTitulo(p.titulo)) || "";

    const imagen = (Array.isArray(imagenOriginal)
        ? imagenOriginal[0]
        : String(imagenOriginal)
    ).split(',')[0].trim();

    const cantidad = Number(p.cantidad || 1);
    const precio = Number(
    p.precio_final ??
    p.precio ??
    p.precio_original ??
    0
);

    return `
        <li style="
            display:flex;
            align-items:center;
            gap:12px;
            padding:10px 0;
            border-bottom:1px solid #292a32;
            list-style:none;
        ">
            ${imagen ? `
                <img
                    src="${imagen}"
                    alt="${p.titulo}"
                    loading="lazy"
                    onerror="this.style.display='none'"
                    style="
                        width:62px;
                        height:62px;
                        object-fit:contain;
                        border-radius:9px;
                        background:#22232c;
                        padding:4px;
                        flex-shrink:0;
                    "
                >
            ` : `
                <div style="
                    width:62px;
                    height:62px;
                    border-radius:9px;
                    background:#22232c;
                    display:flex;
                    align-items:center;
                    justify-content:center;
                    font-size:23px;
                    flex-shrink:0;
                ">📦</div>
            `}

            <div style="flex:1; min-width:0;">
                <div style="
                    color:#eee;
                    font-size:0.9rem;
                    font-weight:600;
                    line-height:1.4;
                ">${p.titulo}</div>

                <div style="
                    color:#999;
                    font-size:0.78rem;
                    margin-top:5px;
                ">Cantidad: ${cantidad}</div>
            </div>

            <div style="
                color:var(--color-oro, #ffd700);
                font-size:0.9rem;
                font-weight:600;
                white-space:nowrap;
            ">
                $${(precio * cantidad).toLocaleString('es-AR')}
            </div>
        </li>
    `;
}).join('');

            const estadoActual = String(pedido.estado || 'recibido').toLowerCase().trim();
            const indiceActual = etapas.findIndex(e => e.id === estadoActual);
            const cancelado = estadoActual === 'cancelado';

            let lineaTiempoHtml = '';

            if (cancelado) {
                lineaTiempoHtml = `
                    <div style="
                        padding:14px;
                        border-radius:10px;
                        background:rgba(255,65,65,0.08);
                        border:1px solid rgba(255,65,65,0.3);
                        color:#ff6565;
                        font-weight:600;
                    ">
                        ✕ Pedido cancelado
                        <p style="font-size:0.82rem; font-weight:normal; margin:6px 0 0;">
                            Este pedido fue cancelado. Si necesitás más información, contactanos.
                        </p>
                    </div>
                `;
            } else {
                lineaTiempoHtml = `
                    <div style="padding:12px 4px 5px;">
                        ${etapas.map((etapa, index) => {
                            const completada = indiceActual !== -1 && index < indiceActual;
                            const actual = index === indiceActual;
                            const color = completada ? '#35c98a' : actual ? '#d6b44a' : '#777';
                            const icono = completada ? '✓' : etapa.icono;
                            const estadoVisual = completada || actual;

                            return `
                                <div style="display:flex; gap:13px; min-height:66px;">
                                    <div style="
                                        display:flex;
                                        flex-direction:column;
                                        align-items:center;
                                        width:25px;
                                        flex-shrink:0;
                                    ">
                                        <div style="
                                            width:27px;
                                            height:27px;
                                            border-radius:50%;
                                            display:flex;
                                            align-items:center;
                                            justify-content:center;
                                            background:${estadoVisual ? color + '20' : 'rgba(130,130,130,0.10)'};
                                            border:1px solid ${color};
                                            color:${color};
                                            font-size:13px;
                                            font-weight:bold;
                                        ">${icono}</div>
                                        ${index < etapas.length - 1 ? `
                                            <div style="
                                                width:2px;
                                                flex:1;
                                                min-height:30px;
                                                background:${completada ? '#35c98a' : '#555'};
                                            "></div>
                                        ` : ''}
                                    </div>
                                    <div style="padding:2px 0 17px;">
                                        <div style="
                                            color:${estadoVisual ? color : '#888'};
                                            font-size:0.9rem;
                                            font-weight:${actual ? '700' : '600'};
                                        ">
                                            ${etapa.titulo}
                                            ${actual ? '<span style="font-size:0.7rem; margin-left:5px;">· ACTUAL</span>' : ''}
                                        </div>
                                        ${actual ? `
                                            <div style="font-size:0.78rem; color:#aaa; margin-top:4px;">
                                                ${etapa.descripcion}
                                            </div>
                                        ` : ''}
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                `;
            }
const esEntregado = estadoActual === 'entregado';

const cantidadProductos = productos.reduce(
    (total, p) => total + Number(p.cantidad || 1),
    0
);
            const tarjeta = document.createElement('div');
            tarjeta.className = 'pedido-historial-card';
            tarjeta.style.cssText = `
                background:#11121a;
                border:1px solid #292a32;
                padding:18px;
                border-radius:13px;
                display:flex;
                flex-direction:column;
                gap:13px;
                margin-bottom:16px;
            `;

            const tituloEstado = cancelado
                ? 'Cancelado'
                : indiceActual === -1
                    ? 'Estado pendiente de actualización'
                    : etapas[indiceActual].titulo;

            const colorEstado = cancelado
                ? '#ff6565'
                : indiceActual === -1
                    ? '#aaa'
                    : '#d6b44a';

  
tarjeta.innerHTML = `
    <!-- ENCABEZADO DEL PEDIDO -->
    <div style="
        display:flex;
        justify-content:space-between;
        align-items:center;
        flex-wrap:wrap;
        gap:10px;
        border-bottom:1px solid #292a32;
        padding-bottom:12px;
    ">
        <div>
            <div style="font-weight:700; color:#eee;">
                Pedido #${numeroPedidoCliente}
            </div>
            <div class="pedido-card-header" style="
                font-size:0.78rem;
                color:#888;
                margin-top:4px;
            ">${fecha}</div>
        </div>

        <span style="
            background:${colorEstado}18;
            color:${colorEstado};
            border:1px solid ${colorEstado}55;
            padding:6px 10px;
            border-radius:20px;
            font-size:0.75rem;
            font-weight:700;
        ">${tituloEstado}</span>
    </div>

    <!-- RESUMEN COMPACTO PARA PEDIDOS ENTREGADOS -->
    ${esEntregado ? `
        <div style="
            display:flex;
            align-items:center;
            justify-content:space-between;
            gap:12px;
            padding:5px 0;
        ">
            <div style="
                display:flex;
                align-items:center;
                gap:12px;
                min-width:0;
            ">
                <div style="
                    width:42px;
                    height:42px;
                    min-width:42px;
                    border-radius:50%;
                    background:rgba(53,201,138,0.12);
                    display:flex;
                    align-items:center;
                    justify-content:center;
                ">
                    <span style="color:#35c98a; font-size:22px;">✓</span>
                </div>

                <div>
                    <div style="
                        color:#35c98a;
                        font-weight:600;
                        font-size:0.88rem;
                    ">¡Compra completada!</div>

                    <div style="
                        color:#999;
                        font-size:0.78rem;
                        margin-top:4px;
                    ">${cantidadProductos} productos</div>
                </div>
            </div>

            <div style="
                color:#d6b44a;
                font-weight:bold;
                font-size:1.15rem;
                white-space:nowrap;
            ">
                $${Number(pedido.total).toLocaleString('es-AR')}
            </div>
        </div>

        <button class="btn-ver-detalles-pedido" style="
            background:transparent;
            border:1px solid #444;
            color:#aaa;
            padding:7px 12px;
            border-radius:7px;
            cursor:pointer;
            font-size:0.78rem;
            align-self:flex-start;
        ">Ver detalles ↓</button>
    ` : ''}

    <!-- DETALLES DEL PEDIDO -->
    <div class="pedido-detalles" style="
        display:${esEntregado ? 'none' : 'block'};
    ">

        <div>
            <div style="
                font-size:0.8rem;
                color:#aaa;
                font-weight:700;
                margin-bottom:9px;
            ">SEGUIMIENTO DE TU PEDIDO</div>

            ${lineaTiempoHtml}
        </div>

        <!-- PRODUCTOS -->
        <div style="
            border-top:1px solid #292a32;
            padding-top:12px;
        ">
            <div style="
                font-size:0.8rem;
                color:#aaa;
                font-weight:700;
                margin-bottom:8px;
            ">PRODUCTOS</div>

            <ul style="
                list-style:none;
                padding:0;
                margin:0;
            ">
                ${listaNombresHtml}
            </ul>
        </div>

        <!-- TOTAL -->
        <div style="
            display:flex;
            justify-content:space-between;
            align-items:center;
            border-top:1px solid #292a32;
            padding-top:12px;
        ">
            <span class="pedido-card-total-label" style="
                color:#aaa;
                font-size:0.9rem;
            ">Total del pedido</span>

            <span class="total-precio-oro" style="
                color:var(--color-oro, #ffd700) !important;
                font-size:1.2rem;
                font-weight:bold;
            ">
                $${Number(pedido.total).toLocaleString('es-AR')}
            </span>
        </div>

        <!-- WHATSAPP -->
        <button
            onclick="consultarPedidoWhatsApp('${pedido.id}')"
            style="
                background:transparent;
                color:#25D366;
                border:1px solid #25D366;
                padding:9px 13px;
                border-radius:7px;
                cursor:pointer;
                font-size:0.8rem;
                font-weight:600;
                width:fit-content;
                align-self:flex-end;
            ">
            Consultar por WhatsApp
        </button>

    </div>
`;

const btnDetalles = tarjeta.querySelector('.btn-ver-detalles-pedido');

if (btnDetalles) {
    btnDetalles.onclick = () => {
        const detalles = tarjeta.querySelector('.pedido-detalles');
        const estaAbierto = detalles.style.display === 'block';

        detalles.style.display = estaAbierto ? 'none' : 'block';
        btnDetalles.textContent = estaAbierto
            ? 'Ver detalles ↓'
            : 'Ocultar detalles ↑';
    };
}
            container.appendChild(tarjeta);
        });

    } catch (err) {
        if (spinner) spinner.style.display = "none";
        console.error("Error al traer historial:", err.message);
        container.innerHTML = '<p style="text-align:center; color:#ff4444;">No se pudo cargar el historial de pedidos.</p>';
    }
}


function consultarPedidoWhatsApp(idPedido) {
    const numero = "5491125417546";

    const mensaje = `Hola! Quisiera consultar por mi pedido #${idPedido} de Zen & Zen, gracias!`;

    const enlace = "https://wa.me/" + numero +
        "?text=" + encodeURIComponent(mensaje);

    window.open(enlace, "_blank");
}
// Función puente para el menú de navegación
function mostrarMisPedidos() {
    mostrarSeccion('pedidos'); // Prende la vista cambiándole las clases .hidden
    traerHistorialPedidos();   // Carga los datos de Supabase al instante
}

// ==========================================================================
// 🕹️ PROCESADOR INTEGRADO DE ZOOM LUPA Y LIGHTBOX NATIVO
// ==========================================================================

function ejecutarZoomLupa(e) {
    // Si estamos en celular, cancelamos la lupa
    if (window.innerWidth <= 768) return;

    const img = document.getElementById("detail-img");
    const lens = document.getElementById("detail-zoom-lens");

    if (!img || !lens || !img.src) return;

    lens.style.visibility = "visible";

    // Configuramos la imagen de fondo de la lupa con el mismo archivo de Supabase
    lens.style.backgroundImage = `url('${img.src}')`;
    
    // Nivel de zoom (3x aumentado)
    const factorZoom = 3;
    lens.style.backgroundSize = `${img.width * factorZoom}px ${img.height * factorZoom}px`;

    // Calculamos las coordenadas del mouse respecto a la imagen
    const rect = img.getBoundingClientRect();
    let x = e.clientX - rect.left;
    let y = e.clientY - rect.top;

    // Ajustamos los límites para que el lente no se salga de la foto
    let posX = x - (lens.offsetWidth / 2);
    let posY = y - (lens.offsetHeight / 2);

    if (posX < 0) posX = 0;
    if (posX > img.width - lens.offsetWidth) posX = img.width - lens.offsetWidth;
    if (posY < 0) posY = 0;
    if (posY > img.height - lens.offsetHeight) posY = img.height - lens.offsetHeight;

    // Movemos físicamente la cajita de la lupa
    lens.style.left = `${posX}px`;
    lens.style.top = `${posY}px`;

    // Desplazamos el fondo de la imagen de forma inversa para centrar el aumento
    const cx = (posX + (lens.offsetWidth / 2)) * factorZoom - (lens.offsetWidth / 2);
    const cy = (posY + (lens.offsetHeight / 2)) * factorZoom - (lens.offsetHeight / 2);
    lens.style.backgroundPosition = `-${cx}px -${cy}px`;
}

function ocultarZoomLupa() {
    const lens = document.getElementById("detail-zoom-lens");
    if (lens) lens.style.visibility = "hidden";
}

// --- CONTROL DE PANTALLA COMPLETA ---
function abrirLightboxColeccion() {
    const srcImg = document.getElementById("detail-img")?.src;
    const lightbox = document.getElementById("lightbox-enlargement");
    const lightboxImg = document.getElementById("lightbox-img");

    if (!srcImg || !lightbox || !lightboxImg) return;

    lightboxImg.src = srcImg;
    lightbox.style.display = "flex";
}

function cerrarLightboxColeccion() {
    const lightbox = document.getElementById("lightbox-enlargement");
    if (lightbox) lightbox.style.display = "none";
}

// Vinculamos de forma segura el evento de clic apenas se monte la vista detallada

document.addEventListener("DOMContentLoaded", () => {
    
    const imgPrincipal = document.getElementById("detail-img");

    if (imgPrincipal) {
        imgPrincipal.addEventListener("click", () => {
            abrirLightboxColeccion();
        });
    }
});


// Detectar cuando el usuario llega desde el enlace de recuperación
window.supabase.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY" && session) {
        document
            .getElementById("modal-restablecer-password")
            .classList.add("open");
    }
});


// Guardar la nueva contraseña en Supabase
async function procesarNuevaPassword(event) {
    event.preventDefault();

    const nueva = document.getElementById("new-password-input").value;
    const confirmar = document.getElementById("confirm-password-input").value;

    if (nueva.length < 8) {
        alert("La contraseña debe tener al menos 8 caracteres.");
        return;
    }

    if (nueva !== confirmar) {
        alert("Las contraseñas no coinciden.");
        return;
    }

    try {
        const { error } = await window.supabase.auth.updateUser({
            password: nueva
        });

        if (error) throw error;

        await window.supabase.auth.signOut();

        localStorage.removeItem("zen_sesion");

        document
            .getElementById("modal-restablecer-password")
            .classList.remove("open");

        document.getElementById("form-restablecer-password").reset();

        alert("¡Contraseña actualizada! Ya podés iniciar sesión.");

    } catch (error) {
        console.error("Error al cambiar contraseña:", error);
        alert("No se pudo actualizar la contraseña: " + error.message);
    }
}
