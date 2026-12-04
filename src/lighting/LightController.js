import * as THREE from 'three';

export class LightController {
    constructor(scene) {
        this.scene = scene;
        this.lights = {};
        // faróis dos karts: um SpotLight por kart, preso ao próprio kart
        this.lights.kartHeadlight = [];
        this.headlightsOn = true;
        
        this.initLights();
        this.setupKeyboardShortcuts();
    }

    initLights() {
        // luz ambiente: evita que as áreas de sombra fiquem totalmente pretas
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.3);
        this.scene.add(ambientLight);
        this.lights.ambient = ambientLight;

        // sol: luz direcional com sombras
        const sunLight = new THREE.DirectionalLight(0xfff5e6, 1.2); // tom levemente quente
        sunLight.position.set(50, 100, 50);
        sunLight.castShadow = true;
        
        // mapa de sombra
        sunLight.shadow.mapSize.width = 4096;
        sunLight.shadow.mapSize.height = 4096;
        sunLight.shadow.camera.near = 0.5;
        sunLight.shadow.camera.far = 300;
        sunLight.shadow.normalBias = 0.03;
        sunLight.shadow.bias = -0.00005;
        
        this.scene.add(sunLight);
        this.scene.add(sunLight.target);
        this.lights.sun = sunLight;

        // holofote azul sobre a linha de largada
        // a intensidade compensa a queda da luz com o quadrado da distância
        const trackSpotlight = new THREE.SpotLight(0x00aaff, 250, 60);
        trackSpotlight.position.set(0, 20, 0);
        trackSpotlight.angle = Math.PI / 5;
        trackSpotlight.penumbra = 0.5;
        trackSpotlight.castShadow = true;
        trackSpotlight.shadow.mapSize.set(1024, 1024);
        trackSpotlight.shadow.camera.near = 0.5;
        trackSpotlight.shadow.camera.far = 60;
        trackSpotlight.shadow.normalBias = 0.02;

        this.scene.add(trackSpotlight);
        this.scene.add(trackSpotlight.target);
        this.lights.trackSpot = trackSpotlight;
    }

    // adapta a área de sombras e o holofote à pista carregada
    setTrack(track) {
        const bounds = new THREE.Box3().setFromPoints(track.path.getSpacedPoints(300));
        bounds.expandByScalar(track.trackWidth / 2 + 5);
        bounds.max.y += 30; // inclui pilotos, pórtico e paisagem próxima
        const sphere = bounds.getBoundingSphere(new THREE.Sphere());
        const sun = this.lights.sun;
        sun.target.position.copy(sphere.center);
        sun.position.copy(sphere.center).add(new THREE.Vector3(100, 140, 80));

        // a esfera cabe no volume de sombra em qualquer direção da luz
        const camera = sun.shadow.camera;
        camera.left = camera.bottom = -sphere.radius;
        camera.right = camera.top = sphere.radius;
        camera.far = sun.position.distanceTo(sphere.center) + sphere.radius + 30;
        camera.updateProjectionMatrix();
        sun.shadow.needsUpdate = true;

        // ilumina o grid sem depender das coordenadas de uma pista específica
        const point = track.path.getPointAt(0);
        const tangent = track.path.getTangentAt(0).normalize();
        const spot = this.lights.trackSpot;
        spot.target.position.copy(point).addScaledVector(tangent, -6);
        spot.position.copy(spot.target.position);
        spot.position.y += 16;
        spot.shadow.needsUpdate = true;
    }

    setupKeyboardShortcuts() {
        window.addEventListener('keydown', (event) => {
            if (event.repeat) return;
            // L: luz ambiente
            if (event.key === 'L' || event.key === 'l') {
                this.lights.ambient.visible = !this.lights.ambient.visible;
                console.log('Luz Ambiente:', this.lights.ambient.visible ? 'ON' : 'OFF');
            }
            // K: sol
            if (event.key === 'K' || event.key === 'k') {
                this.lights.sun.visible = !this.lights.sun.visible;
                console.log('Luz Direcional:', this.lights.sun.visible ? 'ON' : 'OFF');
            }
            // G: faróis dos karts
            if (event.key === 'G' || event.key === 'g') {
                this.setHeadlights(!this.headlightsOn);
                console.log('Faróis:', this.headlightsOn ? 'ON' : 'OFF');
            }
            // 0: holofote
            if (event.key === '0') {
                this.lights.trackSpot.visible = !this.lights.trackSpot.visible;
                console.log('Spotlight:', this.lights.trackSpot.visible ? 'ON' : 'OFF');
            }
        });
    }    

    // liga ou desliga uma luz, para isolar a contribuição de cada fonte
    toggleLight(lightName, enabled) {
        if (lightName === 'kartHeadlight') {
            this.setHeadlights(enabled);
        } else if (this.lights[lightName]) {
            this.lights[lightName].visible = enabled;
        }
    }

    setIntensity(lightName, intensity) {
        if (this.lights[lightName]) {
            this.lights[lightName].intensity = intensity;
        }
    }

    // Faróis: um SpotLight branco-amarelado no bico do kart, apontado para a
    // frente (+Z local), e duas lanternas emissivas. Como tudo é filho do
    // kart, os faróis acompanham posição e rotação sem update a cada frame.
    // Sem sombra, para não pesar com quatro karts na pista.
    addKartHeadlights(racer) {
        const kart = racer.kart ?? racer;
        const y = (kart.wheelRadius ?? 0.32) + 0.08;

        const headlight = new THREE.SpotLight(0xfff2cc, 40, 28, Math.PI / 6, 0.45, 2);
        headlight.position.set(0, y, 0.98);
        headlight.target.position.set(0, 0, 10); // um pouco para baixo, ilumina o asfalto
        headlight.castShadow = false;
        kart.add(headlight);
        kart.add(headlight.target);

        const lampMaterial = new THREE.MeshStandardMaterial({
            color: 0xffffff, emissive: 0xfff2cc, emissiveIntensity: 2,
        });
        const lampGeometry = new THREE.CircleGeometry(0.07, 16);
        const lamps = [-0.3, 0.3].map((x) => {
            const lamp = new THREE.Mesh(lampGeometry, lampMaterial);
            lamp.position.set(x, y, 0.96); // logo à frente do bico (z 0.86 + 0.09)
            kart.add(lamp);
            return lamp;
        });

        headlight.userData.lamps = lamps;
        headlight.userData.lampMaterial = lampMaterial;
        this._applyHeadlight(headlight);
        this.lights.kartHeadlight.push(headlight);
        return headlight;
    }

    setHeadlights(enabled) {
        this.headlightsOn = enabled;
        this.lights.kartHeadlight.forEach((light) => this._applyHeadlight(light));
    }

    // a lâmpada apagada continua visível, só sem brilho
    _applyHeadlight(light) {
        light.visible = this.headlightsOn;
        light.userData.lampMaterial.emissiveIntensity = this.headlightsOn ? 2 : 0;
        light.userData.lampMaterial.color.set(this.headlightsOn ? 0xffffff : 0x999999);
    }
}
