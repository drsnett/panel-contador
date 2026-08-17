document.addEventListener('DOMContentLoaded', async () => {
    const wikiContent = document.getElementById('wikiContent');

    try {
        const res = await fetch('/api/wiki/prd');
        
        // Verificamos si Nginx/Node nos lanzó un error HTML en vez del endpoint programado.
        const contentType = res.headers.get("content-type");
        if (contentType && contentType.indexOf("text/html") !== -1) {
            wikiContent.innerHTML = `
                <div style="background: rgba(239, 68, 68, 0.1); border: 1px solid #ef4444; border-radius: 8px; padding: 20px;">
                    <h2 style="color: #ef4444; margin-top:0;">⚠️ Servidor No Actualizado</h2>
                    <p style="color: #cbd5e1;">Detectamos que el servidor está respondiendo con una página web de error (HTML 404) en lugar de retornar la API del Wiki.<br><br><b>Diagnóstico:</b> Esto suele pasar porque subiste los archivos gráficos, pero en producción no has reiniciado el proceso de NodeJS (el archivo <code>server.js</code> antiguo sigue en RAM). Reinicia el backend.</p>
                </div>
            `;
            return;
        }

        const data = await res.json();
        
        if (data.status === 'ok') {
            wikiContent.innerHTML = marked.parse(data.data);
        } else {
            wikiContent.innerHTML = `<p style="color:#ef4444">Error: ${data.message}</p>`;
        }
    } catch (e) {
        wikiContent.innerHTML = `<p style="color:#ef4444">Error de conexión: ${e.message}</p>`;
    }
});
