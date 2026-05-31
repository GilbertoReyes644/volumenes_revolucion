import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ---- CONFIGURACIÓN DE LA ESCENA ----
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x11141a);

// Cámara
const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 1000);
camera.position.set(5, 5, 8);

// Renderizador
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.setPixelRatio(window.devicePixelRatio);
container.appendChild(renderer.domElement);

// Controles de órbita
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;

// ---- ILUMINACIÓN ----
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const dirLight1 = new THREE.DirectionalLight(0x38bdf8, 0.8);
dirLight1.position.set(5, 10, 7);
scene.add(dirLight1);

const dirLight2 = new THREE.DirectionalLight(0x4f46e5, 0.5);
dirLight2.position.set(-5, -5, -5);
scene.add(dirLight2);

// ---- EJES Y REJILLA ----
// Rojo: X, Verde: Y, Azul: Z
const axesHelper = new THREE.AxesHelper(8);
scene.add(axesHelper);

const gridHelper = new THREE.GridHelper(20, 40, 0x444444, 0x222222);
gridHelper.position.y = -0.01;
scene.add(gridHelper);

// ---- VARIABLES GLOBALES PARA LA MALLA ----
let volumeMesh = null;
let wireframeMesh = null;

// ---- FUNCIÓN PRINCIPAL DE GRAFICACIÓN Y CÁLCULO ----
function generarVolumen() {
    // 1. Obtener los valores de la UI
    const funcionTexto = document.getElementById('func-input').value;
    const a = parseFloat(document.getElementById('limit-a').value);
    const b = parseFloat(document.getElementById('limit-b').value);
    const eje = document.getElementById('axis-select').value;

    // Validar límites básicos
    if (isNaN(a) || isNaN(b) || a >= b) {
        alert("Asegúrate de que el límite 'a' sea menor que 'b'.");
        return;
    }

    // 2. Compilar la expresión con Math.js
    let funcionCompilada;
    try {
        funcionCompilada = math.compile(funcionTexto);
    } catch (error) {
        alert("Error al leer la función. Revisa la sintaxis (Ej: x^2, sqrt(x)).");
        return;
    }

    // 3. Generar puntos 2D y calcular volumen (Suma de Riemann por discos)
    const points = [];
    const segmentosCurva = 120; 
    let sumaVolumen = 0; 
    const dx = (b - a) / segmentosCurva;

    for (let i = 0; i <= segmentosCurva; i++) {
        const x = a + (i / segmentosCurva) * (b - a);
        let y = 0;

        try {
            y = funcionCompilada.evaluate({ x: x });
        } catch (error) {
            alert("Error al evaluar la función en el rango seleccionado.");
            return;
        }

        // Control de errores numéricos complejos o indeterminaciones
        if (isNaN(y) || typeof y !== 'number') y = 0;

        // Guardamos los puntos mapeados para LatheGeometry (Gira sobre Y local)
        points.push(new THREE.Vector2(y, x));

        // Fórmula del disco: V = PI * [f(x)]^2 * dx
        if (i < segmentosCurva) {
            sumaVolumen += Math.PI * Math.pow(y, 2) * dx;
        }
    }

    // Actualizar valor numérico plano en la UI
    document.getElementById('vol-val').innerText = sumaVolumen.toFixed(2);

    // 4. Inyectar Desglose de Pasos Matemáticos mediante MathJax
    const pasosContainer = document.getElementById('pasos-calculo');
    let formulaTeorica = eje === 'x' ? `V = \\pi \\int_{a}^{b} [f(x)]^2 \\, dx` : `V = \\pi \\int_{a}^{b} [x]^2 \\, dy`;

    pasosContainer.innerHTML = `
        <p><strong>1. Fórmula base:</strong></p>
        <p>$$\\small ${formulaTeorica}$$</p>
        
        <p><strong>2. Sustitución de valores:</strong></p>
        <p>$$\\small V \\approx \\pi \\int_{${a}}^{${b}} (${funcionTexto})^2 \\, dx$$</p>
        
        <p><strong>3. Cálculo Numérico:</strong></p>
        <p>Aproximando por <em>${segmentosCurva}</em> discos cilíndricos con espesor $\\Delta x = ${dx.toFixed(4)}$:</p>
        <p>$$\\small V \\approx ${sumaVolumen.toFixed(4)} \\text{ u}^3$$</p>
    `;

    // Forzar re-renderizado visual de MathJax para las ecuaciones nuevas
    if (window.MathJax && window.MathJax.typeset) {
        window.MathJax.typeset();
    }

    // 5. Manejo de memoria limpia en la escena de Three.js
    if (volumeMesh) {
        scene.remove(volumeMesh);
        volumeMesh.geometry.dispose();
    }
    if (wireframeMesh) {
        scene.remove(wireframeMesh);
        wireframeMesh.geometry.dispose();
    }

    // 6. Configurar y reorientar el nuevo sólido geométrico 3D
    const latheGeometry = new THREE.LatheGeometry(points, 64);

    const latheMaterial = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
        roughness: 0.2,
        metalness: 0.1
    });

    volumeMesh = new THREE.Mesh(latheGeometry, latheMaterial);

    const wireframeMaterial = new THREE.MeshBasicMaterial({ 
        color: 0xffffff, 
        wireframe: true, 
        transparent: true, 
        opacity: 0.1 
    });
    wireframeMesh = new THREE.Mesh(latheGeometry, wireframeMaterial);

    // Ajustes de rotación final para coincidir con los ejes de la UI
    if (eje === 'x') {
        volumeMesh.rotation.z = -Math.PI / 2;
        wireframeMesh.rotation.z = -Math.PI / 2;
    } else if (eje === 'y') {
        volumeMesh.rotation.set(0, 0, 0);
        wireframeMesh.rotation.set(0, 0, 0);
    }

    scene.add(volumeMesh);
    scene.add(wireframeMesh);
}

// ---- EVENTOS E INICIALIZACIÓN ----
document.getElementById('btn-calcular').addEventListener('click', generarVolumen);

// Ejecutar por defecto al cargar la página
generarVolumen();

// Animación continua
function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}

// Redimensionamiento de ventana adaptable
window.addEventListener('resize', () => {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
});

animate();