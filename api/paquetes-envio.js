
import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
    if (!['GET', 'POST', 'PUT', 'DELETE'].includes(req.method)) {
        return res.status(405).json({
            error: 'Método no permitido.'
        });
    }

    try {
        const supabaseUrl = process.env.SUPABASE_URL;
        const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

        if (!supabaseUrl || !serviceKey) {
            return res.status(500).json({
                error: 'Falta configurar la conexión con Supabase.'
            });
        }

        const supabase = createClient(supabaseUrl, serviceKey);

        if (req.method === 'GET') {
            const { data, error } = await supabase
                .from('paquetes_envio')
                .select('*')
                .order('id', { ascending: true });

            if (error) throw error;

            return res.status(200).json({ paquetes: data });
        }

        return res.status(501).json({
            error: 'Esta operación todavía no está habilitada.'
        });

    } catch (error) {
        console.error('Error en paquetes de envío:', error);

        return res.status(500).json({
            error: 'No se pudieron consultar los paquetes.'
        });
    }
}
