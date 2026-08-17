document.addEventListener('DOMContentLoaded', () => {
    // Referencias DOM
    const txtConsumoTotal = document.getElementById('txtConsumoTotal');
    const txtCostoEstimado = document.getElementById('txtCostoEstimado');
    const txtRangoCiclo = document.getElementById('txtRangoCiclo');
    
    const formLectura = document.getElementById('formLectura');
    const inputFecha = document.getElementById('inputFecha');
    const inputLectura = document.getElementById('inputLectura');
    const msgLectura = document.getElementById('msgLectura');
    
    const tableLecturasBody = document.querySelector('#tableLecturas tbody');
    
    // Configs
    const formConfig = document.getElementById('formConfig');
    const inputDiaCorte = document.getElementById('inputDiaCorte');
    const escalasContainer = document.getElementById('escalasContainer');
    const btnAddEscala = document.getElementById('btnAddEscala');
    const msgConfig = document.getElementById('msgConfig');
    
    const modalConfig = document.getElementById('modalConfig');
    const btnOpenConfig = document.getElementById('btnOpenConfig');
    const btnCloseConfig = document.getElementById('btnCloseConfig');

    // Filtros
    const btnFilterCiclo = document.getElementById('btnFilterCiclo');
    const btnFilterMes = document.getElementById('btnFilterMes');
    const btnApplyFilter = document.getElementById('btnApplyFilter');
    const filterInicio = document.getElementById('filterInicio');
    const filterFin = document.getElementById('filterFin');

    // Edición
    const modalEdit = document.getElementById('modalEdit');
    const btnCloseEdit = document.getElementById('btnCloseEdit');
    const formEdit = document.getElementById('formEdit');
    const editId = document.getElementById('editId');
    const editFechaStr = document.getElementById('editFechaStr');
    const editLectura = document.getElementById('editLectura');
    const msgEdit = document.getElementById('msgEdit');

    const hoy = new Date();
    inputFecha.value = `${hoy.getFullYear()}-${String(hoy.getMonth()+1).padStart(2,'0')}-${String(hoy.getDate()).padStart(2,'0')}`;

    let consumoChart;
    let globalConfig = null;
    let globalLecturas = [];
    let currentStart = null;
    let currentEnd = null;

    // Inicializar
    initData();

    async function initData() {
        await loadConfig();
        await refreshAllData();
    }

    async function loadConfig() {
        try {
            const res = await fetch('/api/configuracion', { cache: 'no-store' });
            const { data } = await res.json();
            globalConfig = data;
        } catch(e) { console.error(e); }
    }

    // --- EVENT LISTENERS ---

    formLectura.addEventListener('submit', async (e) => {
        e.preventDefault();
        msgLectura.textContent = 'Guardando...';
        msgLectura.className = 'msg';
        try {
            const res = await fetch('/api/lectura', {
                method: 'POST',
                cache: 'no-store',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ fecha: inputFecha.value, lectura: inputLectura.value })
            });
            const data = await res.json();
            if (data.status === 'ok') {
                msgLectura.textContent = 'Guardado';
                msgLectura.classList.add('success');
                inputLectura.value = '';
                refreshAllData();
            } else throw new Error(data.message || data.error);
        } catch (err) {
            msgLectura.textContent = err.message;
            msgLectura.classList.add('error');
        }
        setTimeout(() => { msgLectura.textContent = ''; }, 3000);
    });

    // Modales Config
    btnOpenConfig.addEventListener('click', () => {
        if(globalConfig) {
            inputDiaCorte.value = globalConfig.dia_corte;
            renderEscalas(globalConfig.escalas);
        }
        modalConfig.classList.add('show');
    });

    btnCloseConfig.addEventListener('click', () => modalConfig.classList.remove('show'));

    formConfig.addEventListener('submit', async (e) => {
        e.preventDefault();
        msgConfig.textContent = 'Guardando...';
        msgConfig.className = 'msg';
        try {
            const filas = escalasContainer.querySelectorAll('.escala-row');
            const escalasParsed = [];
            filas.forEach(fila => {
                const inputs = fila.querySelectorAll('input');
                const minVal = parseInt(inputs[0].value, 10);
                const maxVal = inputs[1].value === '' ? null : parseInt(inputs[1].value, 10);
                const precioVal = parseFloat(inputs[2].value);
                if (!isNaN(minVal) && !isNaN(precioVal)) escalasParsed.push({ min: minVal, max: maxVal, precio: precioVal });
            });
            
            const res = await fetch('/api/configuracion', {
                method: 'PUT',
                cache: 'no-store',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ dia_corte: parseInt(inputDiaCorte.value, 10), escalas: escalasParsed })
            });
            const data = await res.json();
            if (data.status === 'ok') {
                msgConfig.textContent = 'Actualizado';
                msgConfig.classList.add('success');
                await loadConfig();
                refreshAllData();
                setTimeout(() => { modalConfig.classList.remove('show'); msgConfig.textContent = ''; }, 1500);
            } else throw new Error(data.message || data.error);
        } catch (err) {
            msgConfig.textContent = err.message;
            msgConfig.classList.add('error');
        }
    });

    // Escalas UI Logic
    function renderEscalas(escalas) {
        escalasContainer.innerHTML = '';
        if (!escalas || escalas.length === 0) addEscalaRow(0, '', 0);
        else escalas.forEach(e => addEscalaRow(e.min, e.max === null ? '' : e.max, e.precio));
    }
    function addEscalaRow(min, max, precio) {
        const div = document.createElement('div');
        div.className = 'escala-row';
        div.innerHTML = `
            <input type="number" placeholder="Min" value="${min !== undefined ? min : ''}" required>
            <input type="number" placeholder="Max" value="${max !== undefined ? max : ''}">
            <input type="number" step="0.01" placeholder="Precio" value="${precio !== undefined ? precio : ''}" required>
            <button type="button" class="btn-remove-escala">&times;</button>
        `;
        div.querySelector('.btn-remove-escala').addEventListener('click', () => div.remove());
        escalasContainer.appendChild(div);
    }
    btnAddEscala.addEventListener('click', () => addEscalaRow('', '', ''));

    // Reset buttons
    document.getElementById('btnResetContador').addEventListener('click', async () => {
        if (!confirm('¿Eliminar TODAS las lecturas del contador? Esta acción no se puede deshacer.')) return;
        if (!confirm('¿Estás seguro? Se perderán todos los registros de lecturas.')) return;
        try {
            const res = await fetch('/api/reset/lecturas', { method: 'DELETE', cache: 'no-store' });
            const data = await res.json();
            if (data.status === 'ok') {
                msgConfig.textContent = 'Lecturas eliminadas';
                msgConfig.classList.add('success');
                refreshAllData();
                setTimeout(() => { msgConfig.textContent = ''; }, 3000);
            } else throw new Error(data.message || data.error);
        } catch (err) {
            msgConfig.textContent = err.message;
            msgConfig.classList.add('error');
        }
    });

    document.getElementById('btnResetTodo').addEventListener('click', async () => {
        if (!confirm('⚠️ ¿Restablecer TODO? Se eliminarán todas las lecturas y la configuración volverá a valores por defecto.')) return;
        if (!confirm('ÚLTIMA ADVERTENCIA: Esta acción es irreversible. ¿Continuar?')) return;
        try {
            const res = await fetch('/api/reset/todo', { method: 'DELETE', cache: 'no-store' });
            const data = await res.json();
            if (data.status === 'ok') {
                msgConfig.textContent = 'Todo restablecido';
                msgConfig.classList.add('success');
                await loadConfig();
                if (globalConfig) {
                    inputDiaCorte.value = globalConfig.dia_corte;
                    renderEscalas(globalConfig.escalas);
                }
                refreshAllData();
                setTimeout(() => { msgConfig.textContent = ''; }, 3000);
            } else throw new Error(data.message || data.error);
        } catch (err) {
            msgConfig.textContent = err.message;
            msgConfig.classList.add('error');
        }
    });

    // Filtros
    btnFilterCiclo.addEventListener('click', () => { currentStart = null; currentEnd = null; refreshAllData(); });
    btnFilterMes.addEventListener('click', () => {
        const td = new Date();
        currentStart = `${td.getFullYear()}-${String(td.getMonth()+1).padStart(2,'0')}-01`;
        currentEnd = `${td.getFullYear()}-${String(td.getMonth()+1).padStart(2,'0')}-31`; // JS handles overflow date logic mostly but str needs care, 31 is fine for string comparators if <=
        filterInicio.value = currentStart;
        filterFin.value = `${td.getFullYear()}-${String(td.getMonth()+1).padStart(2,'0')}-${new Date(td.getFullYear(), td.getMonth()+1, 0).getDate()}`;
        refreshAllData();
    });
    btnApplyFilter.addEventListener('click', () => {
        if(filterInicio.value && filterFin.value) {
            currentStart = filterInicio.value;
            currentEnd = filterFin.value;
            refreshAllData();
        }
    });

    // --- Modal Edición ---
    btnCloseEdit.addEventListener('click', () => modalEdit.classList.remove('show'));
    formEdit.addEventListener('submit', async (e) => {
        e.preventDefault();
        msgEdit.textContent = 'Guardando...'; msgEdit.className = 'msg';
        try {
            const id = editId.value;
            const res = await fetch(`/api/lectura/${id}`, {
                method: 'PUT',
                cache: 'no-store',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ lectura: editLectura.value })
            });
            const data = await res.json();
            if(data.status === 'ok') {
                msgEdit.textContent = 'Guardado'; msgEdit.classList.add('success');
                refreshAllData();
                setTimeout(() => { modalEdit.classList.remove('show'); msgEdit.textContent = ''; }, 1000);
            } else throw new Error(data.message);
        } catch(err) {
            msgEdit.textContent = err.message; msgEdit.classList.add('error');
        }
    });

    window.openEditLectura = (id, fecha, lectura) => {
        editId.value = id;
        editFechaStr.textContent = fecha;
        editLectura.value = lectura;
        modalEdit.classList.add('show');
    };

    window.deleteLectura = async (id) => {
        if(!confirm('¿Seguro de eliminar este registro? Los consumos se recalcularán.')) return;
        try {
            const res = await fetch(`/api/lectura/${id}`, { method: 'DELETE', cache: 'no-store' });
            const data = await res.json();
            if(data.status === 'ok') refreshAllData();
            else alert(data.error || data.message);
        } catch(err) { alert(err.message); }
    };

    // --- FUNCIONES PRINCIPALES ---
    async function refreshAllData() {
        // Build query
        let q = '';
        if (currentStart && currentEnd) {
            q = `?inicio=${currentStart}&fin=${currentEnd}`;
        }
        
        try {
            const resR = await fetch('/api/resumen-ciclo' + q, { cache: 'no-store' });
            const jsonR = await resR.json();
            if (jsonR.status === 'ok') {
                const f = jsonR.data;
                txtConsumoTotal.textContent = Number(f.consumo_total).toFixed(1);
                txtCostoEstimado.textContent = f.costo_estimado;
                txtRangoCiclo.textContent = `${f.fecha_inicio} al ${f.fecha_fin}`;

                // Set UI range based on what API decided (if we sent nothing, API chose cycle dates)
                filterInicio.value = f.fecha_inicio;
                filterFin.value = f.fecha_fin;

                // Fetch lecturas
                const resL = await fetch('/api/lecturas', { cache: 'no-store' });
                const jsonL = await resL.json();
                if(jsonL.status === 'ok') {
                    globalLecturas = jsonL.data;
                    updateTable(globalLecturas);
                    updateChart(globalLecturas, f.fecha_inicio, f.fecha_fin);
                }
            }
        } catch (err) { console.error('Error fetching data:', err); }
    }

    function updateTable(lecturas) {
        tableLecturasBody.innerHTML = '';
        const ultimas = [...lecturas].reverse().slice(0, 15);
        ultimas.forEach(l => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${l.fecha}</td>
                <td>${Number(l.lectura).toFixed(2)}</td>
                <td>${Number(l.consumo).toFixed(2)}</td>
                <td>
                    <button class="btn-action edit" onclick="window.openEditLectura(${l.id}, '${l.fecha}', ${l.lectura})">✏️</button>
                    <button class="btn-action delete" onclick="window.deleteLectura(${l.id})">🗑️</button>
                </td>
            `;
            tableLecturasBody.appendChild(tr);
        });
    }

    function updateChart(lecturas, fInicioStr, fFinStr) {
        // ... (resto sin cambios, no necesito cambiar start/end ya que solo quiero anexar al final)
        const labels = Array.from({length: 31}, (_, i) => i + 1); // Días 1 a 31
        const dataMesActual = Array(31).fill(null);
        const dataMesPrevio = Array(31).fill(null);

        const fechaBaseInicio = new Date(fInicioStr + "T00:00:00");
        const ctx = document.getElementById('consumoChart').getContext('2d');

        const dFin = new Date(fFinStr + "T00:00:00");
        const targetMes = dFin.getMonth();
        const targetAnio = dFin.getFullYear();
        
        let prevMes = targetMes - 1;
        let prevAnio = targetAnio;
        if(prevMes < 0) { prevMes = 11; prevAnio--; }

        lecturas.forEach(l => {
            const d = new Date(l.fecha + "T00:00:00");
            const diaV = d.getDate();
            if (d.getMonth() === targetMes && d.getFullYear() === targetAnio) {
                dataMesActual[diaV - 1] = l.consumo;
            } else if (d.getMonth() === prevMes && d.getFullYear() === prevAnio) {
                dataMesPrevio[diaV - 1] = l.consumo;
            }
        });

        if (consumoChart) {
            consumoChart.destroy();
        }

        let gradientActual = ctx.createLinearGradient(0, 0, 0, 400);
        gradientActual.addColorStop(0, 'rgba(59, 130, 246, 0.5)');
        gradientActual.addColorStop(1, 'rgba(59, 130, 246, 0)');

        let gradientPrevio = ctx.createLinearGradient(0, 0, 0, 400);
        gradientPrevio.addColorStop(0, 'rgba(148, 163, 184, 0.2)');
        gradientPrevio.addColorStop(1, 'rgba(148, 163, 184, 0)');

        consumoChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Mes Analizado',
                        data: dataMesActual,
                        fill: true,
                        backgroundColor: gradientActual,
                        borderColor: '#3b82f6',
                        borderWidth: 2,
                        tension: 0.4,
                        pointBackgroundColor: '#3b82f6',
                        pointBorderColor: '#fff',
                        pointRadius: 4,
                        spanGaps: true
                    },
                    {
                        label: 'Mes Anterior (Mismo Día)',
                        data: dataMesPrevio,
                        fill: true,
                        backgroundColor: gradientPrevio,
                        borderColor: '#94a3b8',
                        borderWidth: 2,
                        borderDash: [5, 5],
                        tension: 0.4,
                        pointRadius: 0,
                        spanGaps: true
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: 'index',
                    intersect: false,
                },
                plugins: {
                    legend: { labels: { color: '#94a3b8' } },
                    tooltip: {
                        backgroundColor: 'rgba(15, 23, 42, 0.9)',
                        titleColor: '#fff',
                        bodyColor: '#cbd5e1',
                        borderColor: 'rgba(255,255,255,0.1)',
                        borderWidth: 1
                    }
                },
                scales: {
                    x: {
                        ticks: { color: '#94a3b8' },
                        grid: { color: 'rgba(255, 255, 255, 0.05)' },
                        title: { display: true, text: 'Día del Mes', color: '#64748b' }
                    },
                    y: {
                        ticks: { color: '#94a3b8' },
                        grid: { color: 'rgba(255, 255, 255, 0.05)' },
                        beginAtZero: true
                    }
                }
            }
        });
    }

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
            registrations.forEach((r) => r.unregister());
        });
        caches.keys().then((names) => {
            names.forEach((name) => caches.delete(name));
        });
    }

    window.addEventListener('click', (e) => {
        if (e.target === document.getElementById('modalConfig')) document.getElementById('modalConfig').style.display = 'none';
        if (e.target === document.getElementById('modalEdit')) document.getElementById('modalEdit').style.display = 'none';
    });
});
